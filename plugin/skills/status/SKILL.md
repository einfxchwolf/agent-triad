---
name: status
description: Show Agent Triad settings, project memory keys and open tasks.
disable-model-invocation: true
---
Read `.agent-triad/config.json`, `.agent-triad/memory.md` and `.agent-triad/tasks.md`, where they exist, and no other files. Summarize briefly: the settings, the memory keys per section, and the tasks that are not completed. If `.agent-triad/` is missing, say so and mention `/agent-triad:init`.
