# Project memory

`.claudeflow/memory.md` holds durable facts shared by all sessions. Only the orchestrator writes it; agents propose entries in their replies. Project files win over memory: fix or remove entries that disagree.

    CF memory index                    # keys only, cheap
    CF memory show decisions bugs      # just the sections you need
    CF memory set decisions storage "SQLite, file at data/app.db"
    CF memory remove bugs login-loop

Sections: architecture, decisions, status, conventions, config, bugs, minecraft (server type and version, plugins, ports, world rules).

Save what a later session would need and cannot cheaply read from the code. Reuse an existing key to update it instead of adding a near-duplicate. One or two sentences per entry. Never store secrets. Open tasks belong in the task list, not here.

Paste only the entries an agent needs into its brief.
