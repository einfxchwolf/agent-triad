---
name: init
description: Set up ClaudeFlow project state (.claudeflow/) in this project.
disable-model-invocation: true
---
1. If `.claudeflow/config.json` exists, say so and change nothing in it. Otherwise create it with exactly this content:

```json
{
  "agents": {
    "worker": { "enabled": true, "model": "haiku" },
    "developer": { "enabled": true, "model": "sonnet" },
    "specialist": { "enabled": true, "model": "opus" },
    "reviewer": { "enabled": true, "model": "opus" }
  },
  "delegation": "conservative",
  "maxParallel": 3,
  "maxRetries": 2,
  "quality": "standard",
  "reportMaxLines": 30,
  "memory": { "enabled": true, "maxEntries": 100 }
}
```

2. If `.claudeflow/.gitignore` is missing, create it with the single line `tasks.md`.
3. Tell the user that `.claudeflow/config.json` holds the settings.
4. Offer to record a few facts in `.claudeflow/memory.md` (architecture, conventions, how to test). Do it only if they agree, under `## <section>` headings as `- **key**: text`, reading no more files than needed.
