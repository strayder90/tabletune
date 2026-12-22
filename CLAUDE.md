# CLAUDE.md: Table Tune

@AGENTS.md

`AGENTS.md`, imported above, holds all project rules and is shared with the other assistants on this repository. Change
a project rule there. This file holds only what is specific to Claude Code.

## How the shared rules apply to you

- Skip the section "opencode sessions only". The `orchestrator` agent, RTK, graphify and the MCP servers in
  `opencode.json` belong to opencode. Do the work directly; use subagents only when the owner asks for them.
- The docs-sync gate **does** apply. Read `.ai/skills/syncing-docs-to-diff/SKILL.md` as a normal file and follow it.
- The skills in `.ai/skills/` are not registered with Claude Code. Open the matching `SKILL.md` before working in its
  area. `AGENTS.md` lists the triggers.

## Where you are running

- **On the owner's machine** (WSL, Docker): run tests through the `react_app` container, as `AGENTS.md` describes.
- **In a cloud session**: there is no container. Run `npm ci`, then `npx vitest run <path>` directly. You see only what
  was pushed, so mention that local uncommitted work is invisible to you. There is no `.env`, so signing in to the
  running app will not work; verify through tests, lint, typecheck and build.
- Without a `.env`, six test files fail to load with "Missing required Firebase environment variable". That is the
  environment, not a regression. Export dummy values (`test`) for the seven `VITE_FIREBASE_*` names in
  `src/firebase/config.ts` before running tests.

## Working habits here

- Several page and dialog files are very long. Locate the part you need with a search and read around it.
- Run the affected tests while working, and the full suite once at the end when the change is shared or
  risky.
- Stop at the pull request. Merging to `develop` deploys staging, so the owner merges.
