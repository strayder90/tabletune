# Graphify Knowledge Graph

Graphify turns the `src/` codebase into a queryable knowledge graph with community detection, an honest audit trail, and three outputs: interactive HTML, GraphRAG-ready JSON, and a plain-language audit report.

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

- **Corpus**: `src/` only (React 19 + TypeScript + Vite app) — code-only, AST extraction, no LLM, no API key needed
- **Build date**: 2026-08-11
- **Stats**: 1,446 nodes, 3,543 edges, 107 communities (339 code files scanned)
- .ai/ docs NOT yet graphed — add later with: `graphify src .ai --update` (semantic LLM extraction required)

## Usage

Full rebuild:

```bash
graphify . --mode deep        # on project root
graphify src                  # or any specific path
```

Incremental update (only new/changed files):

```bash
graphify src --update
```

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

## Optional MCP Server (disabled by default)

**Do not connect this.** A connected MCP server injects all 10 of its tool schemas
into every request (~1.5k tokens/turn) and measured usage across 20k session
messages was **zero** — the `graphify query` CLI above answers the same questions
with a token-budgeted result. The server stays configured so it can be connected
on demand:

- Connect for one session: run `/mcps` in OpenCode and select `graphify`.
- Enable persistently: set `"disabled": false` on the server entry below.

Start an MCP stdio server on the built graph:

```bash
graphify src --mcp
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
        "disabled": true,
        "command": [
          "/home/strayder/.local/share/pipx/venvs/graphifyy/bin/python",
          "-m",
          "graphify.serve",
          "graphify-out/graph.json"
        ]
      }
    }
  }
}
```

(Equivalent `.mcp.json` for Cursor-style clients — `command: "python"`, `args: ["-m", "graphify.serve", "graphify-out/graph.json"]`, `type: "stdio"`.)

## Notes

- No API key is needed for code-only corpora — extraction is deterministic AST-based (structural, free). Semantic (LLM) extraction is only used for docs/papers/images and is skipped here.
