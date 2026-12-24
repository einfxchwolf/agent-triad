# Parallel work and task tracking

Parallelize only when pieces are independent and large enough to repay coordination.

1. Split by ownership: each agent gets its own files. Define shared interfaces yourself first.
2. Order dependent pieces; start a piece only when what it needs is finished.
3. Start independent agents in one message, at most `maxParallel`.
4. If two agents must touch the same files, run them one after the other, or give each `isolation: "worktree"` (needs a Git repository with a commit) and merge the branches yourself.
5. Integrate centrally, then run the combined tests.

## Task list
Track only larger work (three or more tasks, or work spanning sessions). `CF` is `node "<plugin>/scripts/state.mjs"`, as in SKILL.md.

    CF task add --title "Plugin commands" --agent specialist --priority high --output "src/commands" --check "build passes"
    CF task add --title "Integrate" --agent main --deps 1
    CF task ready                      # what can start now
    CF task set 1 in_progress
    CF task set 1 completed --note "gradle build ok"
    CF task list

Statuses: pending, planning, in_progress, waiting, reviewing, completed, failed. Agents: main, worker, developer, specialist, reviewer. Only you update the list; agents report back to you.
