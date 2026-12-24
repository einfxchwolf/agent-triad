---
name: init
description: Set up the Agent Triad project folder (.agent-triad/) in this project.
disable-model-invocation: true
---
1. If `.agent-triad/options.md` exists, say so and change nothing in it. Otherwise create it with exactly this content:

```markdown
# Agent Triad options
worker.enabled: true
worker.model: haiku
developer.enabled: true
developer.model: sonnet
specialist.enabled: true
specialist.model: opus
reviewer.enabled: true
reviewer.model: opus
delegation: conservative
maxParallel: 3
maxRetries: 2
quality: standard
reportMaxLines: 30
memory.enabled: true
memory.maxEntries: 100
```

2. Tell the user that they can change these options in that file.
3. Offer to record a few facts in `.agent-triad/memory.md` (architecture, conventions, how to test). Do it only if they agree, under `## <section>` headings as `- **key**: text`, reading no more files than needed.
