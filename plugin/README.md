# Agent Triad

Token-aware multi-agent orchestration for Claude Code. Your main session, ideally running Sonnet, coordinates and does the normal work. A Haiku worker takes routine jobs, and an Opus specialist or reviewer is called in only when the extra capability is worth its cost.

## What is included

| Agent | Model | Used for |
|---|---|---|
| worker | Haiku | search, log analysis, small edits, tests |
| developer | Sonnet | independent implementation in parallel |
| specialist | Opus | architecture, design, hard problems |
| reviewer | Opus | review of risky changes, without edit tools |

| Skill | Purpose |
|---|---|
| orchestrate | run a larger task with model routing, quality checks and parallel work |
| init | create the optional project folder `.agent-triad/` |
| status | show settings, project notes and open tasks |

## How to use it

Choose Sonnet in the model picker, then ask for the orchestrate skill and describe your task. Settings, project notes and the task list are plain files in `.agent-triad/`. They are instructions that Claude follows, not technically enforced limits.

## What it runs and sends

The plugin contains only instructions and an icon. Claude and its agents use the built-in tools of Claude Code under your permissions. The specialist can use web search and web fetch. See [PRIVACY.md](PRIVACY.md).
