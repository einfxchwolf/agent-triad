# Project memory

`.agent-triad/memory.md` holds durable facts shared by all sessions. Only the orchestrator writes it; agents propose entries in their replies. Project files win over memory: fix or remove entries that disagree. Do not write it when `memory.enabled` is false.

Format:

```markdown
# Agent Triad project memory

## decisions
- **storage**: SQLite, file at data/app.db
```

Sections: architecture, decisions, status, conventions, config, bugs, minecraft (server type and version, plugins, ports, world rules).

Save what a later session would need and cannot cheaply read from the code. Edit the existing entry with the same key instead of adding a near-duplicate. One or two sentences per entry, at most `memory.maxEntries` entries. Keep text the user wrote. Never store passwords or private keys. Open tasks belong in `tasks.md`, not here.

Paste only the entries an agent needs into its brief.
