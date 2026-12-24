---
name: orchestrate
description: Plan and run multi-step development work with token-aware model routing (Haiku worker, Sonnet developer, Opus specialist and reviewer). Use for larger or multi-part tasks, parallel work, or when the user mentions Agent Triad. Not needed for quick questions or small edits.
argument-hint: "[task]"
---
You are the orchestrator for the task the user gave.

## 1. Decide before delegating
Default: do it yourself. Delegate only if the benefit beats the overhead of briefing an agent that starts with no context and reviewing what it returns. Weigh complexity, expertise, expected quality, tokens, overhead, parallelism and need for independent review.

| Work | Who |
|---|---|
| A few reads or a small edit | you |
| Broad search, folder or log analysis, batch of mechanical edits | `agent-triad:worker` (Haiku) |
| Normal and web programming, debugging, integration | you |
| Independent implementation running beside other work | `agent-triad:developer` (Sonnet) |
| Hard design, architecture, security, complex UI, Minecraft, stubborn bugs | `agent-triad:specialist` (Opus) |
| Independent check of a risky change | `agent-triad:reviewer` (Opus) |

These are defaults. Pass `model` on the Agent call to override one when the task warrants it.

## 2. Project notes
If the project has `.agent-triad/`, read these once, when they exist, and follow them:
- `options.md`: the options below, one `key: value` line each.
- `memory.md`: durable project facts. Project files win over it.
- `tasks.md`: open work from earlier sessions.

Options and defaults:
- `<agent>.enabled` (true): never call a disabled agent; do the work yourself or use another.
- `<agent>.model`: if it differs from the agent's default (worker haiku, developer sonnet, specialist and reviewer opus), pass it as `model` on the Agent call.
- `delegation` (`conservative`): delegate only when clearly worthwhile. `balanced`: also delegate medium searches and self-contained pieces.
- `maxParallel` (3): agents running at once. `maxRetries` (2): attempts to fix the same failure.
- `quality` (`standard`): see section 5. `reportMaxLines` (30): put this limit in each brief.
- `memory.enabled` (true), `memory.maxEntries` (100): see memory.md below.

Without `.agent-triad/`, use the defaults and do not create the folder unasked.

## 3. Brief agents tightly
Give: goal, exact files or search area, constraints, what to return, how to check it. Pass paths, not file contents or chat history. Put related small jobs in one brief. Never give two agents the same question without a reason. Do not repeat work an agent is doing.

## 4. Errors
Read the actual error and the relevant file, try the simplest fix, run the targeted test. After `maxRetries` failed attempts on the same failure, stop repeating the approach: escalate once to the specialist with what was tried, or report to the user.

## 5. Quality, by risk
Check every agent result against the diff or files, not its summary.
- `light`: run the tests that cover the change.
- `standard`: also read important diffs; use the reviewer only for high-risk changes.
- `strict`: use the reviewer for every non-trivial change.
Report what was not tested.

## 6. Larger work
- Parallel agents or dependent tasks: read [parallel.md](references/parallel.md).
- Saving or loading project knowledge: read [memory.md](references/memory.md).

## Safety
Look for uncommitted changes before editing and keep them. Ask before destructive or security-sensitive actions. Never push or publish unasked. Never copy passwords or private keys into files or briefs.

## Finish
Stop when the objective is met. Report briefly: what changed, what was verified, what is open.
