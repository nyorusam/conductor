// ─── Conductor: Agent Orchestrator ──────────────────────────────────────────
// Manages a pool of agent worker processes, distributes tasks, collects
// results, and saves generated code to the output directory.

import { fork } from 'child_process';
import { fileURLToPath } from 'url';
import { mkdirSync, writeFileSync } from 'fs';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKER_PATH = path.join(__dirname, 'agent-worker.js');
const OUTPUT_DIR = path.join(__dirname, '..', 'output');

export class Conductor {
  constructor(numAgents = 5) {
    this.numAgents = numAgents;
    this.agents = new Map();
    this.taskQueue = [];
    this.completedTasks = [];
    this.failedTasks = [];
    this.taskCounter = 0;
    this._pendingResolvers = new Map(); // taskId -> resolve fn
  }

  // ── Lifecycle ───────────────────────────────────────────────────────────

  async start() {
    mkdirSync(OUTPUT_DIR, { recursive: true });
    const promises = [];
    for (let i = 1; i <= this.numAgents; i++) {
      promises.push(this.spawnAgent(i));
    }
    await Promise.all(promises);
  }

  async shutdown() {
    for (const [, agent] of this.agents) {
      try {
        agent.worker.send({ type: 'shutdown' });
        agent.worker.disconnect();
      } catch { /* already dead */ }
    }
    this.agents.clear();
  }

  // ── Agent Management ────────────────────────────────────────────────────

  spawnAgent(id) {
    return new Promise((resolve, reject) => {
      const worker = fork(WORKER_PATH, [], {
        stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
      });

      const agent = {
        id,
        worker,
        status: 'starting',
        currentTask: null,
        tasksCompleted: 0,
        startedAt: Date.now(),
      };

      worker.on('message', (msg) => this._onWorkerMessage(agent, msg));
      worker.on('error', (err) => {
        agent.status = 'error';
        console.error(`  [Agent #${id}] Error: ${err.message}`);
      });
      worker.on('exit', (code) => {
        agent.status = 'dead';
        if (code && code !== 0) {
          console.error(`  [Agent #${id}] Exited with code ${code}`);
        }
      });

      this.agents.set(id, agent);
      worker.send({ type: 'init', agentId: id });

      // Wait for ready or timeout
      const timeout = setTimeout(() => {
        agent.status = 'idle';
        resolve(agent);
      }, 500);

      const onReady = (msg) => {
        if (msg.type === 'ready') {
          clearTimeout(timeout);
          agent.status = 'idle';
          worker.removeListener('message', onReady);
          resolve(agent);
        }
      };
      worker.on('message', onReady);
    });
  }

  // ── Task Submission ─────────────────────────────────────────────────────

  submitTask(prompt) {
    const task = {
      id: `task-${String(++this.taskCounter).padStart(3, '0')}`,
      prompt,
      status: 'queued',
      createdAt: Date.now(),
      agentId: null,
      result: null,
    };

    return new Promise((resolve) => {
      this._pendingResolvers.set(task.id, resolve);

      const agent = this._findIdleAgent();
      if (agent) {
        this._assignTask(agent, task);
      } else {
        this.taskQueue.push(task);
      }
    });
  }

  submitBatch(prompts) {
    return Promise.all(prompts.map(p => this.submitTask(p)));
  }

  // ── Internal ────────────────────────────────────────────────────────────

  _findIdleAgent() {
    for (const [, agent] of this.agents) {
      if (agent.status === 'idle') return agent;
    }
    return null;
  }

  _assignTask(agent, task) {
    agent.status = 'busy';
    agent.currentTask = task;
    task.status = 'processing';
    task.agentId = agent.id;
    task.startedAt = Date.now();
    agent.worker.send({ type: 'task', task: { id: task.id, prompt: task.prompt } });
  }

  _onWorkerMessage(agent, msg) {
    if (msg.type === 'result') {
      const task = agent.currentTask;
      if (task) {
        task.status = 'completed';
        task.result = msg.result;
        task.completedAt = Date.now();
        task.duration = msg.result.duration;
        this.completedTasks.push(task);
        this._saveOutput(task);

        const resolver = this._pendingResolvers.get(task.id);
        if (resolver) {
          resolver(task);
          this._pendingResolvers.delete(task.id);
        }
      }

      agent.status = 'idle';
      agent.currentTask = null;
      agent.tasksCompleted++;
      this._drainQueue();

    } else if (msg.type === 'error') {
      const task = agent.currentTask;
      if (task) {
        task.status = 'failed';
        task.error = msg.error;
        this.failedTasks.push(task);

        const resolver = this._pendingResolvers.get(task.id);
        if (resolver) {
          resolver(task);
          this._pendingResolvers.delete(task.id);
        }
      }
      agent.status = 'idle';
      agent.currentTask = null;
      this._drainQueue();
    }
  }

  _drainQueue() {
    while (this.taskQueue.length > 0) {
      const agent = this._findIdleAgent();
      if (!agent) break;
      const task = this.taskQueue.shift();
      this._assignTask(agent, task);
    }
  }

  _saveOutput(task) {
    if (!task.result?.files) return;
    const dir = path.join(OUTPUT_DIR, task.id);
    mkdirSync(dir, { recursive: true });
    for (const file of task.result.files) {
      writeFileSync(path.join(dir, file.name), file.content, 'utf-8');
    }
  }

  // ── Status ──────────────────────────────────────────────────────────────

  getStatus() {
    const agents = [];
    for (const [, a] of this.agents) {
      agents.push({
        id: a.id,
        status: a.status,
        currentTask: a.currentTask?.id || null,
        tasksCompleted: a.tasksCompleted,
        uptime: Math.floor((Date.now() - a.startedAt) / 1000),
      });
    }
    return {
      agents,
      queued: this.taskQueue.length,
      completed: this.completedTasks.length,
      failed: this.failedTasks.length,
    };
  }
}
