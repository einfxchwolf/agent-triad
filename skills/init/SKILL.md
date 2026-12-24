---
name: init
description: Set up ClaudeFlow project state (.claudeflow/) in this project.
disable-model-invocation: true
---
1. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" init`.
2. Show the user the result and tell them `.claudeflow/config.json` holds the settings.
3. Offer to record a few facts in project memory (architecture, conventions, how to test). Do it only if they agree, using `memory set <section> <key> <text>` and reading no more files than needed.
