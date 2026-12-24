# Parallel work and task tracking

Parallelize only when pieces are independent and large enough to repay coordination.

1. Split by ownership: each agent gets its own files. Define shared interfaces yourself first.
2. Order dependent pieces; start a piece only when what it needs is finished.
3. Start independent agents in one message, at most `maxParallel`.
4. If two agents must touch the same files, run them one after the other, or give each `isolation: "worktree"` (needs version control with at least one saved revision) and merge the branches yourself.
5. Integrate centrally, then run the combined tests.

## Task list

Track only larger work (three or more tasks, or work spanning sessions), in `.agent-triad/tasks.md`, one table row per task:

```markdown
| ID | Status | Priority | Agent | After | Task | Expected output | Check |
|----|--------|----------|-------|-------|------|-----------------|-------|
| 1 | in_progress | high | specialist | - | Plugin commands | src/commands | build passes |
| 2 | pending | medium | main | 1 | Integrate | working jar | tests pass |
```

Statuses: pending, planning, in_progress, waiting, reviewing, completed, failed. Agents: main, worker, developer, specialist, reviewer. A task is ready when every task in its "After" column is completed. Remove completed rows once the whole job is done. Only you edit this file; agents report back to you.
