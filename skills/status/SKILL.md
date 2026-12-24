---
name: status
description: Show ClaudeFlow settings, project memory keys and open tasks.
disable-model-invocation: true
---
Read `.claudeflow/config.json`, `.claudeflow/memory.md` and `.claudeflow/tasks.md`, where they exist, and no other files. Summarize briefly: the settings, the memory keys per section, and the tasks that are not completed. If `.claudeflow/` is missing, say so and mention `/claudeflow:init`.
