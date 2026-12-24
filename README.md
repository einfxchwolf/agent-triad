# ClaudeFlow

Token-aware multi-agent orchestration for [Claude Code](https://code.claude.com/docs). Sonnet coordinates and does the normal work, Haiku takes the routine jobs, Opus is called in for the hard parts.

**Rule number one:** no extra tokens and no extra model call unless the expected benefit justifies the cost.

German quick start: [docs/schnellstart.de.md](docs/schnellstart.de.md)

> Status: 0.1.0. See [Limitations](#limitations) for what has and has not been verified.

## Features

- Four agents, each with a default model and restricted tools
- A short orchestration skill with routing, delegation, retry and quality rules; details load only when needed
- Shared project memory (one Markdown file) and a lightweight task list with dependencies
- Per-project configuration
- Token report per model and agent from your local transcripts
- No npm dependencies

## Architecture

```
you ── main session (Sonnet): orchestrates and codes
          ├── claudeflow:worker      Haiku   search, logs, small edits, tests
          ├── claudeflow:developer   Sonnet  parallel implementation
          ├── claudeflow:specialist  Opus    architecture, design, hard problems
          └── claudeflow:reviewer    Opus    read-only review of risky changes
```

| Path | Content |
|---|---|
| `agents/` | The four subagents |
| `skills/` | `orchestrate`, `init`, `status`, `usage` |
| `hooks/`, `scripts/hook.mjs` | Session context and agent guard |
| `scripts/state.mjs` | Configuration, memory, tasks |
| `scripts/usage.mjs` | Token report |

The orchestrator is your main session, not a subagent. A plugin cannot choose the main session's model, so **select Sonnet yourself**: `claude --model sonnet`, or `/model sonnet`.

Subagents cannot spawn further agents (they have no `Agent` tool).

## Installation

Requirements: Claude Code, and Node.js 18 or newer on your `PATH` (used by the hooks and scripts). Validated and install-tested with Claude Code 2.1.354.

From GitHub:

```
/plugin marketplace add einfxchwolf/claudeflow
/plugin install claudeflow@claudeflow
```

From a local clone:

```
/plugin marketplace add /path/to/claudeflow
/plugin install claudeflow@claudeflow
```

Or load it for one session without installing:

```
claude --plugin-dir /path/to/claudeflow --model sonnet
```

## Usage

```
/claudeflow:init                      set up .claudeflow/ in this project (optional)
/claudeflow:orchestrate <task>        run a larger task
/claudeflow:status                    settings, memory keys, open tasks
/claudeflow:usage [--all]             recorded token usage
```

Claude can also start `orchestrate` on its own for multi-part work. Examples:

```
/claudeflow:orchestrate Build a Paper plugin with custom mobs and an economy system
/claudeflow:orchestrate Find out why the nightly import fails; the logs are in logs/
```

## Agents and model routing

| Task | Default |
|---|---|
| File search, folder and log analysis, small mechanical edits | Haiku (`worker`) |
| Normal programming, web development, debugging, integration | Sonnet (main session) |
| Independent implementation in parallel | Sonnet (`developer`) |
| Complex web/UI design, Minecraft servers and plugins, architecture, security, stubborn bugs | Opus (`specialist`) |
| Risky changes | Opus (`reviewer`) |
| Large independent projects | several agents in parallel |

These are defaults. The orchestrator may override the model for a single call.

## Token optimization

- The orchestrator does small things itself; delegation has to pay for itself.
- Briefs carry paths and a goal, never chat history or file dumps. Agent replies use a fixed short format.
- Reference files (`parallel.md`, `memory.md`) load only when needed.
- `init`, `status` and `usage` are user-invoked only; Claude never starts them on its own.
- Fixed overhead: about 400 tokens per session for skill and agent descriptions (`claude plugin details` estimate, 0.1.0).
- The session hook prints nothing in projects without `.claudeflow/`, and only memory *keys* otherwise.
- **Prompt caching** is handled by Claude Code itself; ClaudeFlow does not control it. Each subagent has its own cache, and switching the main model invalidates it, which is why the orchestrator stays on Sonnet.
- **Monitoring:** `/claudeflow:usage` shows input, output, cache-read and cache-write tokens per model and agent, plus agent invocations. It never estimates costs; use `/usage` for that.

## Configuration

`.claudeflow/config.json`, created by `/claudeflow:init`. All keys are optional.

| Key | Default | Meaning | Enforced by |
|---|---|---|---|
| `agents.<name>.enabled` | `true` | Allow this agent | hook |
| `agents.<name>.model` | haiku / sonnet / opus / opus | `haiku`, `sonnet`, `opus` or `fable` | hook (a model named on a call wins) |
| `delegation` | `conservative` | or `balanced` | instructions |
| `maxParallel` (1-8) | `3` | Agents at once | instructions; `task ready` lists no more than this |
| `maxRetries` (0-5) | `2` | Attempts per failure | instructions; `task set ... failed` warns |
| `quality` | `standard` | `light`, `standard`, `strict` | instructions |
| `reportMaxLines` (5-200) | `30` | Agent reply length | instructions |
| `memory.enabled` | `true` | Allow memory writes | script |
| `memory.maxEntries` | `100` | Memory size limit | script |

"Instructions" means the model is told to follow it; nothing technically prevents it from doing otherwise. Invalid values are reported and replaced by the default.

## Project memory and tasks

`.claudeflow/memory.md` holds architecture, decisions, status, conventions, configuration, known bugs and Minecraft server facts. Entries are keyed, so updates replace instead of piling up. Only the orchestrator writes it; agents propose entries. Commit it if your team should share it. `tasks.json` is git-ignored by default.

```
node scripts/state.mjs help
```

## Parallel execution

Independent pieces run as several agents at once, each owning its own files. Overlapping work runs one after another or in separate Git worktrees. The main session integrates and tests the result. This relies on the orchestrator following `skills/orchestrate/references/parallel.md`; there is no separate scheduler.

## Security

- Agents are instructed not to commit, push, delete unrelated files or print secrets. Your Claude Code permission settings are the actual protection.
- `worker`, `developer` and `specialist` can edit files and run shell commands. `reviewer` has no edit tools but does have a shell.
- The hooks never grant a permission.
- Never put secrets in project memory.

## Troubleshooting

| Problem | Fix |
|---|---|
| Hook error mentioning `node` | Install Node.js and restart Claude Code. |
| `/claudeflow:...` not found | Check `/plugin`, then `/reload-plugins`. |
| Agent runs on an unexpected model | Check `/claudeflow:status` and `CLAUDE_CODE_SUBAGENT_MODEL_FORCE`; your plan may not include the model. |
| "disabled in .claudeflow/config.json" | Re-enable the agent in the config. |
| Usage report finds no transcripts | Run it from the folder you started Claude Code in. |
| Stale `.claudeflow/.lock` | It expires after 30 seconds. |

## Limitations

- Routing and quality control are model judgment guided by instructions, not deterministic code.
- Verified in a real Claude Code 2.1.354 session: all four agents and skills are discovered and the SessionStart hook runs (Windows).
- Not verified live for 0.1.0: model invocation, delegation behaviour, parallel execution, the PreToolUse hook (model override and disabled-agent block) and token savings. No savings figure is claimed. `node test/live-check.mjs` covers invocation, model selection and the hook.
- The usage report reads Claude Code's internal transcript format, which may change.
- No automatic memory capture; the orchestrator records entries deliberately.

## Contributing and license

See [CONTRIBUTING.md](CONTRIBUTING.md). [MIT License](LICENSE).
