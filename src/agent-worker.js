// ─── Agent Worker (child process) ───────────────────────────────────────────
// Each agent runs as an isolated forked process. It receives tasks via IPC,
// generates code, and sends results back to the conductor.

import { generateCode } from './codegen.js';

let agentId = null;
let taskHistory = [];

// ─── IPC Message Handler ────────────────────────────────────────────────────

process.on('message', async (msg) => {
  switch (msg.type) {
    case 'init':
      agentId = msg.agentId;
      process.send({ type: 'ready', agentId });
      break;

    case 'task':
      await handleTask(msg.task);
      break;

    case 'ping':
      process.send({ type: 'pong', agentId, uptime: process.uptime() });
      break;

    case 'shutdown':
      process.exit(0);
      break;
  }
});

// ─── Task Processing ────────────────────────────────────────────────────────

async function handleTask(task) {
  const startTime = Date.now();

  try {
    // Simulate realistic agent "thinking" time (800ms - 3s)
    const thinkTime = 800 + Math.random() * 2200;
    await sleep(thinkTime);

    // Attach agent context
    task.agentId = agentId;

    // Generate code
    const result = generateCode(task);

    // Record in session history
    taskHistory.push({
      taskId: task.id,
      type: result.type,
      filesGenerated: result.files.length,
      completedAt: new Date().toISOString(),
    });

    process.send({
      type: 'result',
      agentId,
      taskId: task.id,
      result: {
        ...result,
        duration: Date.now() - startTime,
        sessionHistory: taskHistory.length,
      },
    });

  } catch (err) {
    process.send({
      type: 'error',
      agentId,
      taskId: task.id,
      error: err.message,
    });
  }
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// Graceful shutdown
process.on('SIGTERM', () => process.exit(0));
process.on('SIGINT', () => process.exit(0));
