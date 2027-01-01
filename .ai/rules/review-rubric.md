# Review Rubric

What to check in a diff. Used by OpenCode's `reviewer` and by Claude Code when it reviews its own work. Prefer a few
findings that matter over many weak ones; skip rows the diff doesn't touch.

| Area | Look for |
|---|---|
| **Logic** | Wrong condition, off-by-one, missing null or empty case, silent failure, async race, stale closure |
| **Server state** | Firestore data in Redux; key not from `queryKeys.ts`; missing invalidation; disabled query treated as empty |
| **Tenancy** | List query without `organizationId`; venue and org ids taken from different sources |
| **Permissions** | Hand-rolled role check; gate that fails open; control shown that the rules would refuse; guard ignoring `authInitialized` |
| **Reservations** | Write that bypasses `writeReservationAtomically`; only one of the two booking kinds handled; stored table status |
| **Boundaries** | Lint checks the imports. Look for a new exception in `eslint.boundaries.mjs` without a reason in `module-rules.md` |
| **Security** | Secret or personal data in code, logs or tests; unsafe HTML; looser rule without approval |
| **UI** | Missing loading, error or empty state; table on mobile; target under 44px; missing label; double bottom-nav padding |
| **Forms** | Validation on blur; Save enabled without changes; server error not in an `ErrorBanner`; title flash on close |
| **Errors** | Apply `.ai/skills/error-handling/SKILL.md`. Raw text of Firebase or an exception; a swallowed failure; missing data drawn as empty or zero; "saved" or "failed" without knowing; a retry that makes something twice; two messages for one failure; private data in the details |
| **Effects** | Listener or timer not cleaned up; wrong dependencies; state derived in an effect that could be computed |
| **Types and style** | `any`, `object`, `@ts-ignore`, `React.FC`, `console.*`, hardcoded colours, new relative imports across folders |
| **Performance** | Unbounded work, unnecessary requests or rendering, missing before/after evidence for an affected hot path |
| **Tests** | Apply `.ai/rules/implementation-gate.md`. Reject missing changed-file coverage, untested journeys, smoke-only checks and fixes without regression tests |
| **Duplication** | A shared component, hook or helper already does this |

## Severity

- **Critical:** security hole, permission bypass, data loss or corruption, crash in a main flow
- **High:** wrong result, race, broken flow for some role or device, serious architecture break
- **Medium:** unhandled edge case, noticeable slowdown, something that will be hard to maintain
- **Low:** small cleanup. Mention only if it is cheap to fix now

Say plainly when something is unverified. Never invent a failure.
