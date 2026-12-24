# Privacy policy - Agent Triad

Last updated: 2026-12-24

Agent Triad consists of instructions for Claude Code (Markdown and JSON files and an icon). It ships no code, hooks or servers.

## Data the author receives

None. The plugin has no service, analytics or telemetry, and sends nothing to the author.

## Data the plugin reads and writes

- While working on your task, Claude and the plugin's agents read files in your project and may run commands, using Claude Code's built-in tools under your permission settings.
- In the project's `.agent-triad/` folder, the plugin keeps settings (`config.json`), project notes (`memory.md`) and a task list (`tasks.md`). They stay on your machine unless you share or commit them. Delete the folder to remove them.
- The plugin is not designed to collect personal data. If your project files contain it, Claude may read it, and it could end up in the project notes. Review them before committing.

## Third parties

- What Claude reads is processed by Anthropic as part of using Claude Code, under Anthropic's own terms and privacy policy.
- The `specialist` agent may use Claude Code's web search and web fetch tools, which send search queries or page requests to outside services.

## Contact

Open an issue at https://github.com/einfxchwolf/agent-triad/issues
