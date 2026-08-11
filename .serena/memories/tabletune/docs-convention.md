# Docs Definition (user-mandated, ALWAYS apply)

When the user says "docs" or "documentation" in this codebase, they ALWAYS mean **everything inside**:

1. `.ai/` — knowledge layer (architecture, rules, skills, workflows, context, memory, orchestration)
2. `docs/` — user-facing docs (NOT `.docs` — that folder does not exist; actual path is `docs/`)
3. `.opencode/` — agent definitions and orchestration config

Scope of "docs" work = these three trees ONLY, plus `.serena/memories/` (agent memory is part of the knowledge base — stale values there propagate to agents).

User preference: keep this definition whenever suggesting doc improvements, syncing docs, or auditing the knowledge base. Never treat "docs" as just `docs/`.
