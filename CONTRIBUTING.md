# Contributing

1. Fork and branch.
2. Run the checks:

       node --test test/claudeflow.test.mjs
       claude plugin validate .
       node test/live-check.mjs      # real model calls; needs a signed-in Claude Code

3. Keep it lean: every line in a skill or agent description costs users tokens. No runtime dependencies.
4. Do not document behaviour you have not tested; list it under Limitations instead.
5. Open a pull request that says what changed and how you verified it.
