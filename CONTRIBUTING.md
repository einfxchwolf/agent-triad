# Contributing

1. Fork and branch.
2. Run the check:

```
claude plugin validate ./plugin --profile directory --strict
```

3. Keep it lean: every line in a skill or agent description costs users tokens. Ship only Markdown, JSON and images, with no scripts or hooks, and put code examples in fenced blocks.
4. Do not document behaviour you have not tested; list it under Limitations instead.
5. Open a pull request that says what changed and how you verified it.
