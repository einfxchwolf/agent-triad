---
name: status
description: Show ClaudeFlow settings, project memory keys and open tasks.
disable-model-invocation: true
---
Run these and summarize briefly, without reading other files:

    node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" config
    node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" memory index
    node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" task list
