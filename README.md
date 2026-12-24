# ClaudeFlow

Token-aware multi-agent orchestration for [Claude Code](https://code.claude.com/docs). Sonnet coordinates and does the normal work, Haiku takes the routine jobs, Opus is called in for the hard parts.

**Rule number one:** no extra tokens and no extra model call unless the expected benefit justifies the cost.

German quick start: [docs/schnellstart.de.md](docs/schnellstart.de.md)

> Status: 0.2.0. See [Limitations](#limitations) for what has and has not been verified.

## Features

- Four agents, each with a default model and restricted tools
- A short orchestration skill with routing, delegation, retry and quality rules; details load only when needed
- Shared project memory and a lightweight task list, both plain Markdown files
- Per-project configuration
- Markdown and JSON only: no scripts, no hooks, no dependencies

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
| `skills/` | `orchestrate`, `init`, `status` |

The orchestrator is your main session, not a subagent. A plugin cannot choose the main session's model, so **select Sonnet yourself**: `claude --model sonnet`, or `/model sonnet`.

Subagents cannot spawn further agents (they have no `Agent` tool).

## Installation

Requirements: Claude Code. Validated with Claude Code 2.1.354.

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
- `init` and `status` are user-invoked only; Claude never starts them on its own.
- **Prompt caching** is handled by Claude Code itself; ClaudeFlow does not control it. Each subagent has its own cache, and switching the main model invalidates it, which is why the orchestrator stays on Sonnet.
- **Monitoring:** use Claude Code's built-in `/usage`. ClaudeFlow does not measure or estimate tokens or costs.

## Configuration

`.claudeflow/config.json`, created by `/claudeflow:init`. All keys are optional.

| Key | Default | Meaning |
|---|---|---|
| `agents.<name>.enabled` | `true` | Allow this agent |
| `agents.<name>.model` | haiku / sonnet / opus / opus | `haiku`, `sonnet`, `opus` or `fable` |
| `delegation` | `conservative` | or `balanced` |
| `maxParallel` | `3` | Agents at once |
| `maxRetries` | `2` | Attempts per failure |
| `quality` | `standard` | `light`, `standard`, `strict` |
| `reportMaxLines` | `30` | Agent reply length |
| `memory.enabled` | `true` | Allow memory writes |
| `memory.maxEntries` | `100` | Memory size limit |

All settings are instructions the orchestrator is told to follow. Nothing enforces or validates them technically. They apply when work goes through the `orchestrate` skill.

## Project memory and tasks

`.claudeflow/memory.md` holds architecture, decisions, status, conventions, configuration, known bugs and Minecraft server facts. Entries are keyed, so updates replace instead of piling up. Only the orchestrator writes it; agents propose entries. Commit it if your team should share it. `.claudeflow/tasks.md` tracks larger work and is git-ignored by default.

## Parallel execution

Independent pieces run as several agents at once, each owning its own files. Overlapping work runs one after another or in separate Git worktrees. The main session integrates and tests the result. This relies on the orchestrator following `skills/orchestrate/references/parallel.md`; there is no separate scheduler.

## Security

- Agents are instructed not to commit, push, delete unrelated files or print secrets. Your Claude Code permission settings are the actual protection.
- `worker`, `developer` and `specialist` can edit files and run shell commands. `reviewer` has no edit tools but does have a shell.
- The plugin ships no scripts and no hooks and grants no permission.
- Never put secrets in project memory.

## Troubleshooting

| Problem | Fix |
|---|---|
| `/claudeflow:...` not found | Check `/plugin`, then `/reload-plugins`. |
| Agent runs on an unexpected model | Check `/claudeflow:status`; your plan may not include the model. |
| A setting is ignored | Start the work with `/claudeflow:orchestrate`. |

## Limitations

- Routing, settings, memory and task tracking are model judgment guided by instructions, not deterministic code.
- Not verified live for 0.2.0: model invocation, delegation behaviour, parallel execution and token savings. No savings figure is claimed.
- No automatic memory capture; the orchestrator records entries deliberately.

## Contributing and license

See [CONTRIBUTING.md](CONTRIBUTING.md). [MIT License](LICENSE).
