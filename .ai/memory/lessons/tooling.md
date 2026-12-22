# Lessons: Tooling

> TypeScript, ESLint, Vite, Docker, MCP, RTK, OpenCode. Search this file by keyword; don't read it whole. Index: `.ai/memory/lessons-learned.md`.

### 2026-09-20 — Firestore rules emulator needs Java 21; run it in a throwaway node:22 container

| Field          | Value |
|----------------|-------|
| **Category**   | testing |
| **Issue**      | `firebase emulators:exec` (firebase-tools v15) requires Java ≥21. The host had no Java, no passwordless sudo, and no `npx sudo`; `@firebase/rules-unit-testing` cannot talk to a mock server unless the rules emulator is running — rules work cannot be verified without it. |
| **Fix**        | Added `npm run test:rules` (`firebase emulators:exec --project demo-tabletune --only firestore "node scripts/rules-tests/users-rules.test.mjs"`) + devDeps `@firebase/rules-unit-testing@^5.0.2` + `firebase-tools@^15.30.2`. Emulator runs in a THROWAWAY `node:22` Docker container that downloads a Temurin 21 JRE tarball at runtime: `docker run --rm -v "$PWD:/workspace" -w /workspace node:22 bash -lc "curl -fsSL -o /tmp/jre.tar.gz 'https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jre/hotspot/normal/eclipse' && mkdir -p /opt/java && tar -xzf /tmp/jre.tar.gz -C /opt/java --strip-components=1 && export JAVA_HOME=/opt/java && export PATH=$JAVA_HOME/bin:$PATH && npm run test:rules"`. |
| **Prevention** | For rules changes: write `scripts/rules-tests/*.test.mjs` with `@firebase/rules-unit-testing`, and keep the docker-based runner as the canonical verification (host Java is not guaranteed). Emulator container leaves `firestore-debug.log` (git-ignored via `*.log`). Note: `npm install` of firebase-tools adds ~25 audit findings to the tree (transitive deps) — do not auto-fix; it's a devDep-only concern, flag it for the dependency-maintenance pass. |
| **Files**      | `package.json`, `package-lock.json`, `scripts/rules-tests/users-rules.test.mjs` |

### 2026-06-11 — Clear Vite cache after package upgrades

| Field          | Value                                                                                                                                                                                                                                                                                                              |
|----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | dependencies                                                                                                                                                                                                                                                                                                       |
| **Issue**      | After upgrading react-konva/konva in `package.json` and running `npm install`, the runtime error persisted. This was because Vite's pre-bundled dependency cache (`node_modules/.vite/deps/react-konva.js`) still contained the old v18 bundle. Vite doesn't automatically invalidate this cache on version bumps. |
| **Fix**        | Deleted `node_modules/.vite/` so Vite re-bundles from the fresh `node_modules` on next page load. Alternative: run `npx vite --force`.                                                                                                                                                                             |
| **Prevention** | After ANY dependency version change, always run `rm -rf node_modules/.vite` or start the dev server with `npx vite --force`. Add to the dependency-update checklist.                                                                                                                                               |
| **Files**      | `node_modules/.vite/` (deleted)                                                                                                                                                                                                                                                                                    |

### 2026-06-11 — Valid standalone TypeScript/TSX in markdown code blocks

| Field          | Value                                                                                                                                                                                                                                                                                                                                                                                                              |
|----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | documentation                                                                                                                                                                                                                                                                                                                                                                                                      |
| **Issue**      | Several markdown code blocks in `docs/pages/floor-canvas.md` and `docs/pages/tanstack-query-hooks.md` contained content that isn't valid standalone TypeScript: (a) bare `{ ... }` at block start (ambiguous: block statement vs object literal vs type literal), (b) `function foo(): ReturnType` without a `{ }` body (only valid in `.d.ts` files), (c) unclosed JSX elements like `<Stage ... >` without `/>`. |
| **Fix**        | Wrapped bare type literals in `type X = { ... };`, converted bare object literals to `const x = { ... };`, changed `function` signatures to `type X = (params) => ReturnType;`, closed unclosed JSX with `/>`.                                                                                                                                                                                                     |
| **Prevention** | Every code block tagged `typescript` or `tsx` must be valid standalone TypeScript/TSX. Quick checklist: (1) does the block start with `{`? → wrap in `type`/`const`/`interface`. (2) does it use `function` without `{ }`? → convert to `type`. (3) are all JSX elements closed? → add `/>`.                                                                                                                       |
| **Files**      | `docs/pages/floor-canvas.md`, `docs/pages/tanstack-query-hooks.md`                                                                                                                                                                                                                                                                                                                                                 |

### 2026-06-11 — No empty lines within import groups

| Field          | Value                                                                                                                                                                                                                                                                                                                                                                                                      |
|----------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | linting                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Issue**      | Added `import type {Table} from '@/types/firestore';` in `tables.hooks.test.ts` with a blank line separating it from the preceding external type imports. ESLint's `import/order` rule with `newlines-between: 'always'` flags this because the blank line segments imports into groups, but this import is in the wrong position relative to the group ordering (`external → internal → parent/sibling`). |
| **Fix**        | Moved `import type {Table}` to sit with the other internal imports (after `import {FirestoreServiceError}`), respecting the ESLint group order. No blank lines within the same group.                                                                                                                                                                                                                      |
| **Prevention** | When adding a new import: (1) determine its group (external, internal, parent/sibling, index), (2) place it alphabetically within that group, (3) use blank lines ONLY between groups, never within a group. Rule: `import type` goes in its matching source group (external types with external, internal types with internal).                                                                           |
| **Files**      | `src/hooks/__tests__/tables.hooks.test.ts`                                                                                                                                                                                                                                                                                                                                                                 |

### 2026-08-11 — Graphify: scan `src/` not repo root; existing install may be stale

| Field          | Value                                                                                                                                                                                                                             |
|----------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | dependencies                                                                                                                                                                                                                      |
| **Issue**      | Graphify build on repo root would hit the 500-file/2M-word warning (node_modules) and stall for a narrowing prompt; existing pipx `graphifyy` was 0.9.4 vs latest 0.9.38.                                                            |
| **Fix**        | Built on `src/` only (code-only → AST extraction, no LLM, no API key). Reuse binary if present, else `uv tool install --upgrade graphifyy`.                                                                                        |
| **Prevention** | Run graphify on `src/` (or `.ai/` for docs); check `graphify --version` and upgrade to latest before builds. Doc: `docs/graphify.md`.                                                                                             |
| **Files**      | `graphify-out/` (created), `docs/graphify.md` (created)                                                                                                                                                                           |

### 2026-09-02 — dialog slotProps stability, tsconfig variant sweep, merge-site spread order

- **When adding a bare path alias, update ALL tsconfig variants (app + test) (2026-09-02):** adding a new alias (e.g. `@constants` for a barrel export) to `tsconfig.app.json` without also updating `tsconfig.test.json` (or whichever test config exists) leaves the test typecheck broken while dev/build pass silently — latent failures surface only when CI runs the separate test tsconfig.

### 2026-09-17 — `tsc -p tsconfig.app.json` silently excludes test files — verify with root `tsc --noEmit`

| Field          | Value |
|----------------|-------|
| **Category**   | typescript |
| **Issue**      | `tsc -p tsconfig.app.json --noEmit` silently EXCLUDES `src/**/*.test.tsx` (tsconfig.app.json exclude list), so test-file type errors (e.g. TS2353 isFetching excess-property in a hoisted `vi.fn(() => ({...}))` mock whose inferred return type lacked isFetching) sail through the pre-commit guard green. |
| **Fix**        | Use ROOT `npx tsc --noEmit` (what `npm run typecheck:prod` runs) for verification — it includes test files. Both commands must be clean before commit. |
| **Prevention** | Never verify with `tsc -p tsconfig.app.json` alone for test-adjacent changes; always run the root config. When a vi.mock/hoisted default return shape is widened (add a field), any mockReturnValue call site passing that field must match the newly inferred type. |
| **Files**      | `src/modules/tables/pages/__tests__/TablesPage.test.tsx`, `tsconfig.app.json` |

### 2026-09-19 — Removing OpenCode v1 dropped all MCP servers; V2 daemon caches connection failures

| Field          | Value |
|----------------|-------|
| **Category**   | dependencies |
| **Issue**      | Uninstalling OpenCode v1 wiped the MCP setup (context7, MUI); graphify's graph MCP was also dead (`ModuleNotFoundError: mcp`). V2's long-running service caches per-server connect status for its whole lifetime and does not re-attempt after a fix, so `opencode mcp list` keeps showing the stale "Connection closed" until a NEW session (or restart) triggers a reconnect. The V1 leftover plugin entry in `~/.opencode/opencode.json` also spams `failed to load plugin` warnings every startup. |
| **Fix**        | Global `~/.config/opencode/opencode.json`: `context7` (remote, `CONTEXT7_API_KEY` header via `{env:CONTEXT7_API_KEY}`) + `mui` (local `npx -y @mui/mcp@latest`). Project `opencode.json`: `graphify` (local, pipx venv python `-m graphify.serve graphify-out/graph.json`). Installed `pipx inject graphifyy "mcp"`. Restored skills to `~/.agents/skills/` (superpowers set + graphify). Set `~/.opencode/opencode.json` `plugin: []`. Exported `CONTEXT7_API_KEY` in `~/.bashrc`. Reconnect proven via fresh-session log: `mcp connected server=graphify tools=10`. |
| **Prevention** | After fixing a broken local MCP server, verify with a NEW session or restart — never trust a stale `opencode mcp list`. MCP config lives in `~/.config/opencode/opencode.json` (global) or `<project>/opencode.json` (`mcp.servers`), NOT V1 `.mcp.json`/plugin files. |
| **Files**      | `~/.config/opencode/opencode.json`, `opencode.json`, `~/.bashrc`, `~/.agents/skills/`, `~/.opencode/opencode.json` |

### 2026-09-19 — RTK plugin: V1 shape won't load in V2; `execFileSync` drops successful rewrites

| Field          | Value |
|----------------|-------|
| **Category**   | dependencies |
| **Issue**      | `rtk init -g --opencode` generates a V1-shape plugin (`Plugin.define`) that the opencode V2 loader cannot resolve from the global plugins dir (`@opencode/plugin` import caching), so RTK never fires. After the zero-import V2 port, a second bug silently neutered it: `rtk rewrite` exits **3 = successfully rewrote** (1 = not a target), and `execFileSync` throws on any non-zero exit → the catch swallowed the rewritten command and passed the original through unchanged (daemon log showed plain `/bin/bash -c "git status"`). |
| **Fix**        | Port to V2 zero-import shape (`export default { id, setup }`, only builtin `node:child_process`); use `spawnSync` (reports `status`, never throws) and apply `stdout` regardless of exit code. Verified end-to-end: `opencode plugin list` shows `rtk.bash-rewrite`, and the spawn log shows `/bin/bash -c "rtk git status"` with compact rtk-formatted output (`* develop...origin/develop` + `XY path` lines) instead of verbose git prose. |
| **Prevention** | Never use `execFileSync` for CLIs with signal-style exit codes (rg/rtk: 1 = no match, 3 = rewrote, etc.) — `spawnSync` + read `stdout` is safe. Re-running `rtk init -g --opencode` overwrites the V2 port with the V1 file again; the file header warns to re-apply. After loading new plugins, verify the SPAWNED command (daemon log) — a loaded plugin ≠ a working hook. |
| **Files**      | `~/.config/opencode/plugins/rtk.ts` |

### 2026-09-24 — Roles/Permissions Phase-1 finish (cancel purge, rules suite, coverage gate)

- **Docker `--rm` worktree mounts leave root-owned artifacts in `node_modules/.vite-temp` and `coverage/` (2026-09-24):** after running `docker run --rm -v $PWD:/workspace ...` (the Java-less `test:rules` invocation), the host-side `npm run test:coverage` fails with `EACCES: permission denied, open/unlink .../coverage/base.css` — the container ran as root and its writes are root-owned on the host. Fix: `docker run --rm -v $PWD:/workspace alpine rm -rf coverage` (or chown) before re-running host vitest; check with `ls -ld coverage node_modules/.vite-temp`.

### 2026-09-29 — Roles/Permissions Phase-2 finish (rules can() write gates, app permission gates)

- **Untracked root-owned backups from dockerized test runs are a `git add .` accident waiting to happen (2026-09-29):** the emulator/coverage runs left `coverage-root-owned.bak/` (7.8M root-owned, untracked) at repo root. Flag it in validation output so the commit step excludes it deliberately; `git status --porcelain` before any `git add .` in dockerized workflows.

### 2026-10-05 — Token cost: RTK plugin + MCP schemas were the two real sinks

- **96% of input tokens are cache reads, not fresh input (2026-10-05):** `~/.local/share/opencode/opencode.db` → `session_message.data.tokens` over 80 sessions / 6,014 messages gave input 21.3M, output 4.0M, **cache read 475.2M**, cache write 0. Optimizing the system prompt alone is marginal; what matters is anything that slows *context growth per turn* and anything re-sent on every turn. Heaviest sessions held 1,465 messages at 140K peak context.
- **A connected MCP server is a per-request tax on EVERY turn, and unused ones are pure loss (2026-10-05):** measured with a stdio JSON-RPC `tools/list` probe against the live servers — serena 22 tools = 27,500 B ≈ 6,875 tokens, graphify 10 tools = 6,056 B ≈ 1,514 tokens, per request. A `session_message` tool-name census over 20,000 messages found **context7 = 1 call, graphify = 0, serena = 0, mui = 0** — ~10k tokens/turn bought literally nothing. Setting `"disabled": true` (NOT deletion, NOT an `enabled` field) drops the schema entirely while keeping the server one `/mcps` click away. V2 has no per-agent `tools` field and no lazy MCP load, so `disabled` is the only real on-demand lever.
- **Before adding an MCP server, check whether a local path already covers it (2026-10-05):** graphify's MCP duplicated the `graphify query` CLI that `.opencode/agents/orchestrator.md` already mandated (and which self-caps at ~2000 tokens via `--budget`); serena's 22 tools duplicated `grep`/`glob`/`read`, and its "knowledge" is just 16 plain `.serena/memories/**/*.md` files (112K) that need no server. Prefer the CLI/file path and keep the MCP disabled-but-configured.
- **RTK's hook only rewrites shell calls — native read/search tools bypass it (2026-10-05):** `~/.config/opencode/plugins/rtk.ts` hooks `tool.execute.before` for `bash`/`shell` only, so `read`/`grep`/`glob` output is unfiltered. Use `rtk read <file>`, `rtk grep <pat> .`, `rtk ls <dir>` explicitly when you want those condensed. Also: do NOT run `rtk init -g --opencode` on this machine — upstream ≤ 0.42.4 ships a V1-shape plugin that fails to load under OpenCode V2; the file at `~/.config/opencode/plugins/rtk.ts` is a hand-ported V2 `{ id, setup }` version (backup: `rtk.ts.v2-port.bak`) and re-running init overwrites it with the broken shape.

### 2026-10-25 — MCP servers re-enabled by explicit user request (supersedes 2026-10-05)

- **The 2026-10-05 "keep MCP disabled-but-configured" entries are SUPERSEDED (2026-10-25):** the user explicitly requested `graphify`, `serena` and `mui` connected, and all four servers (`context7`, `graphify`, `serena`, `mui`) are now connected. Standing policy is now **connected by default; prefer the cheap local path when it answers equally well**. Do NOT re-disable them on the strength of the old token-census entry — that measurement described a state the user has since overruled. The per-turn cost is real (~9-10.5k tokens/turn for serena+graphify+mui) and is accepted deliberately; `96% cache-read input` keeps it tolerable.
- **Per-project MCP scope beats global for stack-specific servers (2026-10-25):** `mui` was enabled via `npx -y @mui/mcp@latest` in the GLOBAL config, taxing every unrelated project on the machine and re-resolving an unpinned package each session. Moved to the project `opencode.json` and pinned (`@mui/mcp@0.1.8`). Keep only genuinely cross-project servers (e.g. `context7`) global.

### 2026-11-21 — Analytics chart title/layout change

- **Scratch vitest configs inherit the container's path layout — re-point aliases before trusting a red probe (2026-11-21):** a container app root such as `/usr/src/app` differs from the host root, so a scratch config with host-rooted path aliases fails spuriously; confirm the actual cwd/root and fix the aliases before reading the failure as evidence.

### 2026-11-26 — Settings Security/General styling rollout

- **A retained-but-unrendered profile gate is render-timing preservation, not a data dependency (2026-11-26):** document it that way or the next cleanup will "fix" an intentional hook by deleting it.

### 2026-11-29 — Wait-list Event dropdown

- [typescript] In MUI 9, `renderValue` belongs on `slotProps.select.renderValue` of `TextField select`; a top-level `renderValue` prop is forwarded to `FormControl` and silently does nothing.

### 2026-11-29 — Reservations status-card filters + mobile contact fields

- [testing] Host Vitest `EACCES` / RTK parsing failure is a tooling-output failure, not a test failure; rerun the identical command via the documented Docker fallback before drawing conclusions.
