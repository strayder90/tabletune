# Mandatory implementation and review checks

Every agent applies this to features, fixes, refactors and optimizations, even small tasks and direct calls.
The implementer owns it when there is no planner. Reviewers verify the evidence. Keep it proportional to the change.

## Before editing

1. Read `.ai/rules/performance-rules.md` and `.ai/rules/testing-rules.md`. Use the performance and testing skills
   alongside the feature skill. Name the affected user action, role, device and outcome. For a bug, reproduce it first.
2. Compare the simplest correct approaches. Identify the work each adds at normal and large venue sizes.
   Consider the worst case for reads, writes, listeners, payload, network waits, CPU, layout, memory and bundle size
   where applicable. Choose the simplest option with the least unnecessary work. State the tradeoff briefly.
3. List the changed journeys and meaningful failure cases before writing tests. Pick a measurable performance risk
   and its existing budget. Capture a comparable baseline before changing a hot path.
4. For a service, query, mutation, page, form, dialog, login step, administrative action or deletion, answer the questions of
   `.ai/skills/error-handling/SKILL.md`: what can fail, whether the result is known, whether a retry is safe, and how people go on.

## Evidence required before completion

- **Performance.** For startup, routing, lists, forms, canvas, queries, subscriptions, mutations or shared dependencies,
  measure the affected path before and after. Use the smallest relevant benchmark or deterministic regression check
  (e.g. bounded query count as the fixture grows). For timing claims use the performance skill, including 20 samples
  and isolated runs. For changes without runtime impact, explain why. Fix material regressions. Report missed budgets
  and inconclusive results. Never trade correctness, tenant isolation, fresh availability or mobile behavior for speed.
- **Behavior.** Run typecheck, lint and the relevant unit, emulator and browser suites. Follow all additional project
  checks. Every bug fix needs a regression test that fails on the original behavior. Review meaningful branches,
  especially denial, conflicting writes and recovery. No smoke-only tests, skipped cases or coverage exclusions to pass.
- **Errors.** Every new path of an error has a test. No raw message reaches people, missing data never looks like an empty list or
  a zero, and nothing new is made twice by a retry.
- **Changed code.** Require **strictly over 90%** of changed executable lines **in each instrumented app file**.
  Run fresh coverage and `npm run check:coverage` per `docs/guides/test-commands.md`. A global average cannot cover
  a gap in a new file. Test scripts, rules and other code outside Vitest's app scope with their own applicable suites.
- **Playwright.** Cover **every new or changed user journey** end to end. Map each journey to a passing spec and
  an observable assertion, including relevant failure or recovery paths. Existing specs count only if they would
  catch this change breaking. Report covered/total journeys. If there is no browser behavior, give the concrete reason.
  Browser journey coverage and Vitest line coverage are separate measures.

## Handoff

Include a short performance comparison, changed-line results by file, journey → spec evidence, checks run and gaps.
Use N/A only with a reason (for example, prose-only edits). Missing evidence is **UNVERIFIED**. Do not mark work
complete or approve a change with a failed or missing required check. Fix what is in scope and identify any blocker.
