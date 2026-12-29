# AI harness

Everything around the AI that makes its work in this repository reliable: what it is told before it works, and what checks it afterwards. The idea and
the words come from [Harness engineering](https://martinfowler.com/articles/harness-engineering.html) by Birgitta Böckeler.

- **Guides** act before the work: they raise the chance that the first attempt is right.
- **Sensors** act after it: they find mistakes, and tell the AI how to correct them.
- A sensor that **calculates** gives the same answer every time and costs nothing. One that **judges** (another AI, a person) sees more, but can be wrong.

## The parts

| | What | Where |
|---|---|---|
| **Guide** | Hard rules, map of the code, commands | `CLAUDE.md` (Claude Code), `AGENTS.md` (OpenCode) |
| **Guide** | Ten skills, loaded only when a task needs one | `.ai/skills/` |
| **Guide** | Rules, decisions and past mistakes, opened on demand | `.ai/rules/`, `.ai/memory/lessons/` |
| **Guide** | How each feature behaves | `docs/pages/` |
| **Barrier** | Credentials cannot be read or written, whatever the AI is asked | `.claude/hooks/block-secrets.py` |
| **Sensor**, calculates | Quick checks before a turn ends, see below | `scripts/ai/check-changes.mjs` |
| **Sensor**, calculates | Which part may import which | `eslint.boundaries.mjs` |
| **Sensor**, calculates | Unit tests, Firestore rules tests, browser tests | `src/**/__tests__/`, `scripts/rules-tests/`, `e2e/` |
| **Sensor**, calculates | Duplicated and dead code, outdated docs, coverage of changed lines | `.github/workflows/firebase-hosting-merge.yml` |
| **Sensor**, judges | Review of changes to login, permissions and rules | `.claude/agents/security-reviewer.md` |
| **Person** | Agrees the plan, commits, deploys | Hard rules 1, 3 and 5 of `CLAUDE.md` |

## When a check runs

| Moment | What | Time |
|---|---|---|
| Before every tool call | The credential guard | under a second |
| At the start of a session | The AI setup is checked, and broken skill links are repaired | under a second |
| Before Claude Code ends a turn | Types, lint, tests of the changed files, duplicated and dead code, docs, AI setup | seconds |
| On GitHub | All of the above for the whole app, all tests, the build | minutes |

### The check before a turn ends

`npm run check:changes` looks at what differs from the last commit and runs only what those changes can break. People and other AI tools can run it too.

- Something fails: the AI gets the output and has to go back to work, **once**. If it fails again, the person is told, so it never runs in circles.
- Nothing changed since the last check that passed: it ends at once.
- The app container is off: it says which checks did not run. It never reports them as passed.

It runs the tests that are named after a changed file. A change to shared code can break others, so `CLAUDE.md` still asks for the full suite there.

## Looking after it

- **A mistake that happens twice becomes a check**, or a rule when no check can see it. Prefer the check: a rule can be overlooked.
- **A rule that a check enforces needs one line of text**, not a paragraph.
- **Exceptions are decisions.** They stand in one place with their reason: `eslint.boundaries.mjs`, `scripts/ci/dead-code-baseline.json`,
  `fallow-baselines/dupes.json`. The two lists may only shrink.
- `npm run check:ai-setup` finds skills that cannot be loaded and instructions that name a missing file.

## What it does not cover

- **Whether the feature is the right one.** No check knows what a restaurant needs.
- **Tests that prove nothing.** Coverage counts lines that ran, not mistakes that would be found. Mutation testing would show that; there is none.
- **Errors on the live site.** Nothing collects them yet.
- **OpenCode** has the credential guard, but does not run the checks by itself. `AGENTS.md` asks it to.
