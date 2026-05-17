#!/usr/bin/env node
// ─── Conductor CLI ──────────────────────────────────────────────────────────
// Interactive command-line interface for managing agentic code generation
// sessions. Supports single tasks, batch mode, and a full demo.

import readline from 'readline';
import { Conductor } from './src/conductor.js';
import { c, ICONS } from './src/colors.js';
import { detectTaskType } from './src/codegen.js';

const NUM_AGENTS = 5;

// ─── Banner ─────────────────────────────────────────────────────────────────

const BANNER = `
${c.cyan('╔══════════════════════════════════════════════════════════════╗')}
${c.cyan('║')}  ${c.bold(c.white('⚡ C O N D U C T O R'))}                                      ${c.cyan('║')}
${c.cyan('║')}  ${c.gray('Agentic Session Orchestrator for Code Generation')}           ${c.cyan('║')}
${c.cyan('║')}  ${c.gray(`v1.0.0  ·  ${NUM_AGENTS} Agent Sessions  ·  Windows Build`)}           ${c.cyan('║')}
${c.cyan('╚══════════════════════════════════════════════════════════════╝')}
`;

// ─── Demo Tasks ─────────────────────────────────────────────────────────────

const DEMO_TASKS = [
  'Create a user authentication REST API with JWT tokens and middleware',
  'Build a dashboard React component with search, grid/list toggle',
  'Design a product catalog database model with Mongoose schemas',
  'Write a file processing CLI tool with scan, batch, and stats commands',
  'Generate unit tests for a payment calculator module with edge cases',
];

// ─── Main ───────────────────────────────────────────────────────────────────

async function main() {
  console.clear();
  console.log(BANNER);

  // Handle --demo flag
  const isDemo = process.argv.includes('--demo');

  // Start conductor
  console.log(c.gray('  Initializing agent pool...\n'));
  const conductor = new Conductor(NUM_AGENTS);
  await conductor.start();

  // Show agent roster
  const status = conductor.getStatus();
  for (const agent of status.agents) {
    console.log(`  ${c.green(ICONS.done)} Agent ${c.bold('#' + agent.id)} ${c.green('online')} ${c.gray('pid:' + getAgentPid(conductor, agent.id))}`);
  }
  console.log();

  if (isDemo) {
    await runDemo(conductor);
    await conductor.shutdown();
    process.exit(0);
  }

  // Interactive mode
  console.log(c.white('  Ready! Type a prompt to generate code, or "help" for commands.\n'));

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: `${c.cyan('conductor')}${c.gray('>')} `,
  });

  rl.prompt();

  rl.on('line', async (line) => {
    const input = line.trim();
    if (!input) { rl.prompt(); return; }

    const [cmd, ...rest] = input.split(' ');
    const arg = rest.join(' ');

    switch (cmd.toLowerCase()) {
      case 'help':
        showHelp();
        break;

      case 'status':
        showStatus(conductor);
        break;

      case 'results':
        showResults(conductor);
        break;

      case 'demo':
        await runDemo(conductor);
        break;

      case 'batch':
        await handleBatch(conductor, rl);
        rl.prompt();
        return; // handleBatch prompts on its own

      case 'run':
        if (!arg) {
          console.log(c.yellow('  Usage: run <prompt>'));
        } else {
          await handleRun(conductor, arg);
        }
        break;

      case 'exit':
      case 'quit':
        console.log(c.gray('\n  Shutting down agents...'));
        await conductor.shutdown();
        console.log(c.green('  All agents terminated. Goodbye!\n'));
        process.exit(0);
        break;

      default:
        // Treat entire line as a code generation prompt
        await handleRun(conductor, input);
        break;
    }

    rl.prompt();
  });

  rl.on('close', async () => {
    await conductor.shutdown();
    process.exit(0);
  });
}

// ─── Command Handlers ───────────────────────────────────────────────────────

async function handleRun(conductor, prompt) {
  const type = detectTaskType(prompt);
  console.log(`\n  ${c.cyan(ICONS.spark)} Submitting ${c.bold(type)} task to agent pool...`);

  const spinner = startSpinner('  Processing');
  const task = await conductor.submitTask(prompt);
  stopSpinner(spinner);

  printTaskResult(task);
}

async function handleBatch(conductor, rl) {
  console.log(c.cyan('\n  ─── Batch Mode ───'));
  console.log(c.gray('  Enter prompts one per line. Type "go" to execute, "cancel" to abort.\n'));

  const prompts = [];

  return new Promise((resolve) => {
    const batchPrompt = () => {
      rl.question(c.gray(`  [${prompts.length + 1}] `) , (line) => {
        const input = line.trim();
        if (input.toLowerCase() === 'cancel') {
          console.log(c.yellow('  Batch cancelled.'));
          resolve();
          return;
        }
        if (input.toLowerCase() === 'go') {
          if (prompts.length === 0) {
            console.log(c.yellow('  No tasks to run.'));
            resolve();
            return;
          }
          executeBatch(conductor, prompts).then(resolve);
          return;
        }
        if (input) prompts.push(input);
        batchPrompt();
      });
    };
    batchPrompt();
  });
}

async function executeBatch(conductor, prompts) {
  console.log(`\n  ${c.cyan(ICONS.spark)} Dispatching ${c.bold(String(prompts.length))} tasks across ${NUM_AGENTS} agents...\n`);

  const startTime = Date.now();
  const spinner = startSpinner('  Batch processing');
  const tasks = await conductor.submitBatch(prompts);
  stopSpinner(spinner);

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(c.green(`\n  ${ICONS.done} Batch complete! ${tasks.length} tasks in ${elapsed}s\n`));

  for (const task of tasks) {
    printTaskResult(task, true);
  }
}

async function runDemo(conductor) {
  console.log(c.cyan('\n  ━━━ DEMO: Dispatching 5 tasks across all agents ━━━\n'));

  for (let i = 0; i < DEMO_TASKS.length; i++) {
    const type = detectTaskType(DEMO_TASKS[i]);
    console.log(`  ${c.gray(`[${i + 1}]`)} ${c.white(type.padEnd(10))} ${c.gray(DEMO_TASKS[i].slice(0, 55))}...`);
  }

  console.log();
  const startTime = Date.now();
  const spinner = startSpinner('  All agents working');
  const tasks = await conductor.submitBatch(DEMO_TASKS);
  stopSpinner(spinner);

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(c.green(`\n  ${ICONS.done} Demo complete! ${tasks.length} tasks finished in ${elapsed}s\n`));

  for (const task of tasks) {
    printTaskResult(task, true);
  }

  console.log(c.gray('  Generated files saved to: ./output/\n'));
}

// ─── Display Helpers ────────────────────────────────────────────────────────

function showHelp() {
  console.log(`
  ${c.bold(c.white('Commands:'))}

    ${c.cyan('<any prompt>')}      Generate code from a natural language prompt
    ${c.cyan('run <prompt>')}      Same as above (explicit)
    ${c.cyan('batch')}             Enter multiple prompts, then execute in parallel
    ${c.cyan('demo')}              Run 5 sample tasks across all agents
    ${c.cyan('status')}            Show agent pool status dashboard
    ${c.cyan('results')}           Show all completed task results
    ${c.cyan('help')}              Show this help message
    ${c.cyan('exit')}              Shutdown all agents and exit

  ${c.bold(c.white('Supported Code Types:'))}

    ${c.green('api')}         REST API endpoints (Express)
    ${c.green('component')}   React UI components with CSS
    ${c.green('model')}       Database models (Mongoose)
    ${c.green('test')}        Unit test suites (Vitest)
    ${c.green('script')}      CLI tools & scripts
    ${c.green('utility')}     Utility/helper modules
  `);
}

function showStatus(conductor) {
  const s = conductor.getStatus();
  console.log(`\n  ${c.bold(c.white('Agent Pool Status'))}`);
  console.log(c.gray('  ' + '─'.repeat(50)));

  for (const a of s.agents) {
    const icon = a.status === 'idle' ? c.green(ICONS.idle)
               : a.status === 'busy' ? c.yellow(ICONS.busy)
               : c.red(ICONS.fail);
    const statusText = a.status === 'idle' ? c.green('idle')
                     : a.status === 'busy' ? c.yellow(`busy → ${a.currentTask}`)
                     : c.red(a.status);
    console.log(`  ${icon} Agent ${c.bold('#' + a.id)}  ${statusText.padEnd(30)}  ${c.gray(`done: ${a.tasksCompleted}  up: ${a.uptime}s`)}`);
  }

  console.log(c.gray('  ' + '─'.repeat(50)));
  console.log(`  ${c.gray('Queue:')} ${s.queued}  ${c.green('Done:')} ${s.completed}  ${c.red('Failed:')} ${s.failed}\n`);
}

function showResults(conductor) {
  if (conductor.completedTasks.length === 0) {
    console.log(c.gray('\n  No completed tasks yet.\n'));
    return;
  }

  console.log(`\n  ${c.bold(c.white('Completed Tasks'))} (${conductor.completedTasks.length})`);
  console.log(c.gray('  ' + '─'.repeat(56)));

  for (const task of conductor.completedTasks) {
    printTaskResult(task, true);
  }
  console.log();
}

function printTaskResult(task, compact = false) {
  if (task.status === 'failed') {
    console.log(`  ${c.red(ICONS.fail)} ${c.bold(task.id)} ${c.red('FAILED')}: ${task.error}`);
    return;
  }

  const dur = task.duration ? `${(task.duration / 1000).toFixed(1)}s` : '?';
  const files = task.result?.files || [];
  const fileNames = files.map(f => f.name).join(', ');

  if (compact) {
    console.log(`  ${c.green(ICONS.done)} ${c.bold(task.id)} ${c.gray('agent#' + task.agentId)} ${c.cyan(task.result?.type || '?')} ${c.gray(dur)} ${c.gray('→')} ${c.white(fileNames)}`);
  } else {
    console.log(`\n  ${c.green(ICONS.done)} ${c.bold(c.green('Task Complete'))}`);
    console.log(`  ${c.gray('ID:')}    ${task.id}`);
    console.log(`  ${c.gray('Agent:')} #${task.agentId}`);
    console.log(`  ${c.gray('Type:')}  ${c.cyan(task.result?.type || 'unknown')}`);
    console.log(`  ${c.gray('Time:')}  ${dur}`);
    console.log(`  ${c.gray('Files:')} ${c.white(fileNames)}`);
    console.log(`  ${c.gray('Saved:')} ./output/${task.id}/`);
  }
}

function getAgentPid(conductor, id) {
  const agent = conductor.agents.get(id);
  return agent?.worker?.pid || '?';
}

// ─── Spinner ────────────────────────────────────────────────────────────────

function startSpinner(label) {
  const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  let i = 0;
  return setInterval(() => {
    process.stdout.write(`\r${c.cyan(frames[i++ % frames.length])} ${c.gray(label)}   `);
  }, 80);
}

function stopSpinner(interval) {
  clearInterval(interval);
  process.stdout.write('\r' + ' '.repeat(40) + '\r');
}

// ─── Run ────────────────────────────────────────────────────────────────────

main().catch((err) => {
  console.error(c.red(`\n  Fatal: ${err.message}\n`));
  process.exit(1);
});
