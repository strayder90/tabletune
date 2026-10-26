# Graphify Knowledge Graph

Graphify turns the repository into a queryable knowledge graph with community detection, an honest audit trail, and three outputs: interactive HTML, GraphRAG-ready JSON, and a plain-language audit report.

- Site: https://graphify.net
- Repo: https://github.com/Graphify-Labs/graphify
- PyPI: https://pypi.org/project/graphifyy (package name is `graphifyy`, double-y)

## Install

Interpreter was auto-detected from the existing `graphify` binary (a pipx install). No install was required during the build; the resolved interpreter path is persisted in `graphify-out/.graphify_python`:

```
/home/strayder/.local/share/pipx/venvs/graphifyy/bin/python
```

Binary: `~/.local/bin/graphify` (version `0.9.42`, updated via `pipx upgrade graphifyy`)

To (re)install with uv (the skill's preferred method, used when no binary exists):

```bash
uv tool install --upgrade graphifyy
```

Fallbacks when `uv` is unavailable: `python3 -m pip install graphifyy` (or `--break-system-packages` on PEP 668-blocked Linux).

## Outputs

All outputs live in `graphify-out/`:

| File | Description |
|------|-------------|
| `graph.json` | Raw graph data (nodes, edges/links, communities) — GraphRAG-ready |
| `GRAPH_REPORT.md` | Audit report: god nodes, surprising connections, communities, cohesion |
| `graph.html` | Interactive graph visualization, open in any browser, no server needed |
| `cache/` | AST extraction cache (speeds up re-runs / `--update`) |
| `.graphify_labels.json` | Community labels used by the visualizer and report |
| `.graphify_python` | Resolved Python interpreter path (all follow-up commands must use it) |
| `.graphify_root` | Scan root saved for `graphify update` (no args) |
| `manifest.json` | File manifest used by incremental `--update` |
| `cost.json` | Cumulative token cost tracker |

## Scope of This Build

- **Corpus**: whole repo — `src/` (React 19 + TypeScript + Vite app) plus `.ai/` and `docs/`
- **Regenerated**: 2026-10-25
- **Stats**: 5,786 nodes, 10,146 edges, 422 communities
- **Canonical artifact**: root `graphify-out/graph.json` (the CLI default path — plain `graphify query "..."` needs no `--graph` flag)

## Usage

Full rebuild:

```bash
graphify update . --force     # canonical rebuild from repo root (code-only, no LLM)
graphify . --mode deep        # full semantic re-extraction (needs an LLM API key)
```

`graphify update <path>` is the code-only subcommand (no LLM required); a plain `graphify src` is not a substitute — it builds a narrower `src/`-only, NON-canonical graph and should not be relied on.

Incremental update (only new/changed files):

```bash
graphify update src
```

Add `--force` when a change deletes code — otherwise the graph refuses to shrink and keeps dead nodes.

Query the graph (requires an existing build):

```bash
graphify query "How does reservation creation work?"
graphify query "Trace the data flow through the floor editor" --dfs
graphify query "..." --budget 1500
graphify path "FloorMap" "Reservation"
graphify explain "mapToFirestoreServiceError"
```

> Interpreter guard: always run `graphify` from the project root so it picks up `graphify-out/.graphify_python`. If `graphify-out/` was deleted, the skill re-resolves the interpreter automatically.

OpenCode can invoke the whole pipeline via the skill tool:

```
skill tool "graphify"
```

Skill file: `~/.agents/skills/graphify/SKILL.md` (global skills dir — loaded by OpenCode in every project; also shipped for Claude at `~/.claude/skills/graphify/`)

## MCP Server (connected)

The graphify MCP server **is connected**. It is configured in the project
`opencode.json` (absolute interpreter + absolute path to the canonical root graph),
so it exposes graph traversal, `path`, and `explain` queries to agents alongside the
CLI above.

Start an MCP stdio server on the built graph manually:

```bash
/home/strayder/.local/share/pipx/venvs/graphifyy/bin/python -m graphify.serve graphify-out/graph.json
```

Requires the MCP SDK in the pipx venv:

```bash
pipx inject graphifyy "mcp"
```

OpenCode V2 project config (`opencode.json` in the project root):

```json
{
  "mcp": {
    "servers": {
      "graphify": {
        "type": "local",
        "command": [
          "/home/strayder/.local/share/pipx/venvs/graphifyy/bin/python",
          "-m",
          "graphify.serve",
          "/home/strayder/workspace/table-tune-docker/webroot/tabletune/graphify-out/graph.json"
        ]
      }
    }
  }
}
```

Both paths are absolute so the server still resolves the canonical graph when its
working directory is a subdirectory or a worktree.

(Equivalent `.mcp.json` for Cursor-style clients — `command: "python"`, `args: ["-m", "graphify.serve", "graphify-out/graph.json"]`, `type: "stdio"`, run from the repo root.)

## Notes

- No API key is needed and no LLM tokens were spent on this build (reported token cost: 0) — extraction is deterministic and structural. Semantic (LLM) extraction is only used for artefacts that cannot be parsed structurally.
