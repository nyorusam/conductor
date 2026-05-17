# ⚡ Conductor

**Agentic Session Orchestrator for CLI Code Generation — Windows Build**

Conductor spawns and manages **5 parallel agent sessions** (child processes) that generate production-quality code from natural language prompts. Zero external dependencies — pure Node.js.

---

## Quick Start

```powershell
cd conductor
node index.js
```

Or run the demo directly:

```powershell
node index.js --demo
```

---

## Commands

| Command | Description |
|---------|-------------|
| `<any prompt>` | Type a natural language prompt to generate code |
| `run <prompt>` | Explicit task submission |
| `batch` | Enter multiple prompts, then execute all in parallel |
| `demo` | Run 5 sample tasks across all agents simultaneously |
| `status` | Show agent pool dashboard (idle/busy/done counts) |
| `results` | List all completed tasks and their output files |
| `help` | Show command reference |
| `exit` | Shutdown all agents and exit |

---

## Supported Code Generation Types

The engine auto-detects the type from your prompt:

| Type | Keywords | Output |
|------|----------|--------|
| **API** | api, endpoint, rest, route, express | Express router with CRUD |
| **Component** | component, react, ui, widget, dashboard | React component + CSS module |
| **Model** | model, schema, database, mongo | Mongoose model with hooks |
| **Test** | test, spec, assert, jest | Vitest test suite |
| **Script** | script, cli, command, tool | Node.js CLI with arg parsing |
| **Utility** | _(default fallback)_ | Utility module with helpers |

---

## Architecture

```
┌─────────────────────────────────────────┐
│              index.js (CLI)             │
│         Interactive Command Loop        │
└──────────────┬──────────────────────────┘
               │
┌──────────────▼──────────────────────────┐
│         conductor.js (Orchestrator)     │
│   Task Queue · Distribution · Results   │
└──┬───────┬───────┬───────┬───────┬──────┘
   │       │       │       │       │
┌──▼──┐ ┌──▼──┐ ┌──▼──┐ ┌──▼──┐ ┌──▼──┐
│ A#1 │ │ A#2 │ │ A#3 │ │ A#4 │ │ A#5 │   ← forked child processes
└──┬──┘ └──┬──┘ └──┬──┘ └──┬──┘ └──┬──┘
   │       │       │       │       │
   └───────┴───────┴───┬───┴───────┘
                       │
              ┌────────▼────────┐
              │   codegen.js    │
              │ Template Engine │
              └────────┬────────┘
                       │
              ┌────────▼────────┐
              │  ./output/      │
              │  Generated Code │
              └─────────────────┘
```

---

## Output

Generated code is saved to `./output/task-XXX/` directories. Each task creates its own folder containing the generated files.

---

## Example Session

```
conductor> Create a user authentication REST API
  ⚡ Submitting api task to agent pool...
  ✔ Task Complete
  ID:    task-001
  Agent: #3
  Type:  api
  Time:  1.8s
  Files: user-api.js
  Saved: ./output/task-001/

conductor> status
  Agent Pool Status
  ──────────────────────────────────────────────────
  ○ Agent #1  idle         done: 0  up: 45s
  ○ Agent #2  idle         done: 0  up: 45s
  ○ Agent #3  idle         done: 1  up: 45s
  ○ Agent #4  idle         done: 0  up: 45s
  ○ Agent #5  idle         done: 0  up: 45s
  ──────────────────────────────────────────────────
  Queue: 0  Done: 1  Failed: 0
```

---

## Requirements

- **Node.js** 18+ (uses `node:util`, ESM, `structuredClone`)
- **Windows** (tested on Windows 10/11)
- **Zero npm dependencies** — just `node index.js`

---

*Built by nyorusam*
