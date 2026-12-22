---
name: debugging
description: Root-cause debugging for Table Tune. Use for any bug, failing test or unexpected behaviour, before proposing a fix.
---

# Debugging

No fix before you can explain the cause.

1. **Reproduce.** Read the whole error. Find the exact steps, role, screen width and data. If you can't reproduce it,
   gather evidence instead of guessing.
2. **Check recent changes** with `git log` and `git diff` for the affected files, and search `.ai/memory/lessons/` and
   `.ai/context/known-issues.md` for the symptom.
3. **Trace backwards** from the wrong value to where it first becomes wrong: component → hook → service → rules. Fix it
   there, not where it shows.
4. **Compare** with a similar feature that works, and list the differences.
5. **Test one idea at a time.** State it: "X happens because Y". Change one thing. If it is wrong, undo it.
6. **Write a failing test**, fix the cause, watch the test pass, and run the affected suite.

After three failed fixes, stop: the design may be the problem. Tell the user what you learned.

## Usual causes here

| Symptom | Look at |
|---|---|
| Redirect loop or flash of the wrong page | Decision made before `authInitialized`, the profile or venues have settled |
| Empty list that should have data | Disabled query read as empty; wrong or missing `organizationId`; draft events filtered out |
| `permission-denied` | List query without the filter the rule needs; missing role bit; stale `venueIds` or `roleId` |
| Old data after saving | Key not invalidated, or a filter missing from the key |
| "Create" title flashes on close, lost input | Entity cleared on close; form reset by a background refetch |
| Off by a day or an hour | Browser time instead of `src/utils/venue-time.ts`; service that crosses midnight |
| Timestamp object shown, or a crash on dates | Field missing from `DATE_FIELDS` |
| Back arrow reopens a dialog | Path missing from `DIALOG_PATHS` |
| Test passes alone, fails in the suite | Shared mock state; use `vi.resetAllMocks()` |
| Module or permission error in the toolchain | Host `node_modules`; run the check inside the app container |
| Flaky async test | Fixed waits; use `findBy…` or `waitFor` on the condition |
