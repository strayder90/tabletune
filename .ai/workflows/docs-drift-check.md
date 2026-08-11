# Docs Drift Check

Detects stale constant claims in knowledge docs (`.ai/`, `docs/`) against the current source of truth in `src/`.

## Purpose

Docs routinely drift from code: a constant changes (`PAGE_SIZE = 6` → `7`) but prose still says "6 rows per page". `scripts/docs-drift.mjs` greps every registered doc claim and fails when a claim disagrees with the live src value.

## When to Run

- **Before every commit** that touches `src/modules/dashboard/` or any registered src file.
- **After any constant change** that matches a registered check (PAGE_SIZE, divider margin, poll interval, preview max height, activity feed limit).
- **After editing knowledge docs** that reference these constants.

## How

```bash
npm run docs:drift   # host node — NOT docker
```

Output:

- Clean: `0 drifts (N checks, M files scanned)` → exit `0`.
- Drift: one line per stale claim → exit `1`:

  ```
  drift: docs/pages/dashboard.md:331 PAGE_SIZE: docs say 7, src says 6
  ```

- Config error (unreadable src, srcPattern never matched, literal docGlob missing): message on stderr → exit `2`.

## Ad-hoc Scans (Negative Tests)

Append extra globs to every check without touching tracked docs:

```bash
DOCS_DRIFT_EXTRA_GLOBS=/tmp/stale.md npm run docs:drift
```

## How to Add a Check

1. In `scripts/docs-drift.mjs`, append an entry to the `CHECKS` table:

   ```js
   {
       label: 'MY_CONSTANT',                              // shown in drift reports
       srcFile: 'src/modules/x/utils/y.ts',               // source of truth
       srcPattern: /MY_CONSTANT = (\d+)/,                 // captures the current value
       docPatterns: [/MY_CONSTANT = (\d+)/],              // one or more claim patterns
       docGlobs: ['.ai/context/contract.md', 'docs/pages/x.md'],  // literal paths or ** globs
   },
   ```

2. Captured values compare numerically by default (`30_000` == `30000` == `30,000`). Add a `normalize` function to the entry to override.
3. Literal `docGlobs` must exist — a deleted doc is a config error (exit 2), not silent coverage loss.
4. Run `npm run docs:drift` and expect `0 drifts`; add a stale claim to a tmp file and verify detection via `DOCS_DRIFT_EXTRA_GLOBS`.
