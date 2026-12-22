# OpenCode agents

Six agents. How they work together, when each runs and what each returns:
[.ai/orchestration/pipeline.md](../.ai/orchestration/pipeline.md). Definitions: `.opencode/agents/<agent>.md`.

| Agent | Call it for | Edits |
|---|---|---|
| `orchestrator` | Default entry. Sizes the work, delegates, checks | no |
| `planner` | Unclear or large requests, feasibility | no |
| `coder` | Code, tests, data layer, fixing findings | yes |
| `reviewer` | Final check of every change | no |
| `auditor` | Auth, permissions, rules, migrations, large refactors | no |
| `docs-writer` | Docs-sync and feature docs | Markdown |

- **Small or normal change:** coder → docs-sync → reviewer. **Sensitive or large:** planner → coder → auditor → docs-sync
  → reviewer.
- Switch to `build` to skip the pipeline. Docs-sync still applies.
- **Cheaper model for one agent:** add `model: provider/model` to its frontmatter. Good candidates are `docs-writer` and
  `planner`. Without it an agent uses the model of the session. `opencode models` lists what is available.
- Check that agents load: `opencode debug agents`. Compare usage over time: `opencode stats`.
