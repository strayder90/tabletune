# Lessons: Data and Firestore

> Services, queries, caching, migrations, loading states. Search this file by keyword; don't read it whole. Index: `.ai/memory/lessons-learned.md`.

### 2026-09-21 — firebase-admin `cert()` validates the RSA private key: a fabricated dummy service-account JSON fails with "Failed to parse private key"

| Field          | Value |
|----------------|-------|
| **Category**   | testing |
| **Issue**      | When validating the Firestore migration script against the emulator, a hand-written dummy SA JSON with a fake PEM (`-----BEGIN PRIVATE KEY-----` + junk) failed at `initializeApp({credential: cert(creds)})` with `FirebaseAppError: Failed to parse private key` (Node's OpenSSL decode error), even though the Admin SDK talks only to the local emulator and never uses the credential for auth. |
| **Fix**        | Generated a REAL RSA key (`openssl genrsa 2048`) and embedded it in the dummy SA JSON. With `FIRESTORE_EMULATOR_HOST` set, the Admin SDK then connects to the emulator fine with the (unused) dummy credential. Migration validated end-to-end: dry-run writes nothing, apply converts correctly, re-apply is a no-op, `--purge-custom` deletes only kind-less docs. |
| **Prevention** | For Admin-SDK-vs-emulator validation, either generate a real throwaway key with `openssl` or use `firebase-admin` test creds; don't paste pseudo-PEM. Also note ESM module resolution: aux scripts mounted OUTSIDE the repo (`/aux`) cannot resolve the workspace's `node_modules` — run them from inside the workspace tree (or copy them in), and clean up after. |
| **Files**      | `scripts/migrate-role-bitmasks.mjs` (validated, no production run) |

### 2026-08-24 — isFetching guards are NOT dead after isLoading early-return

| Field          | Value |
|----------------|-------|
| **Category**   | typescript |
| **Issue**      | Dead-guard cleanup after an isLoading early-return nearly stripped `!isFetching` conditions — but isFetching is true during background refetches when isLoading is false; removing them would flash empty-state banners over stale data. |
| **Prevention** | Only strip `!isLoading &&` fragments post-early-return. Treat `!isFetching` as live logic (background refetch protection), never cleanup fodder. |
| **Files**      | `src/modules/tables/pages/TablesPage.tsx` (preserved) |

### 2026-08-24 — 'First row of list query' is not 'the active record'

| Field          | Value |
|----------------|-------|
| **Category**   | typescript |
| **Issue**      | `useFloorMapsByVenue(...)[0]` returns most-recently-updated floor, not `activeMap === true`; multi-floor venues get wrong map prefilled in onboarding step 2 (pre-existing latent bug surfaced during review). |
| **Fix**        | Ticketed — purpose-built `useActiveFloorMap(venueId)` exists in `@/hooks/floorMaps.hooks`; swap recommended as follow-up. |
| **Prevention** | For semantic lookups prefer purpose-built single-record hooks/selectors over positional access into sorted lists. |
| **Files**      | `src/modules/venues/pages/VenuesOnboardingPage.tsx` (follow-up) |

### 2026-06-11 — Type casting for Firebase Timestamp in fixtures

| Field          | Value                                                                                                                                                                                                                                                                                                                                     |
|----------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | typescript                                                                                                                                                                                                                                                                                                                                |
| **Issue**      | Test fixtures for `Table` and `FloorMap` interfaces contain `createdAt: {seconds: 1000, nanoseconds: 0}` — a plain object — but the interfaces expect Firebase `Timestamp` class instances. TypeScript rejects the structural mismatch: `{seconds: number, nanoseconds: number} is not assignable to type Timestamp`.                     |
| **Fix**        | Added `as Table` / `as FloorMap` type assertions on the fixture object definitions. This tells TypeScript to accept the structurally-compatible mock data without requiring a real `Timestamp` instance.                                                                                                                                  |
| **Prevention** | When creating fixtures for Firebase document interfaces that include `Timestamp` fields, always append `as InterfaceName` to the fixture definition. Never try to import and instantiate the real `Timestamp` class — it has complex internal state. Rule: `const mockDoc = { ..., createdAt: {seconds: N, nanoseconds: 0} } as DocType;` |
| **Files**      | `src/hooks/__tests__/tables.hooks.test.ts`, `src/hooks/__tests__/floorMaps.hooks.test.ts`                                                                                                                                                                                                                                                 |

### 2026-12-25 — deleting something together with its contents

- **Delete children first and the parent last.** An interrupted delete then leaves a parent that can be deleted again.
- **Bulk deletes can't keep `reservationTableLocks` in step.** The rules want one lock update per booking. The owner may
  delete bookings without it: an entry whose booking is gone counts for nothing (`reservation-transactions.ts`).
- **Offer a cascade only to someone who may delete every part of it**, or it stops halfway.

### 2026-09-01 — delete-guard patterns + documentation epistemology

- **(REPLACED 2026-12-25, owner's decision)** Deleting an event now deletes its bookings and saved floor, so a floor that
  only a deleted event used can be deleted again. The next lesson is history.
- **Monotonic template-lock semantics break silently if any path cascade-cleans the reference on event delete (2026-09-01):** in-use = ANY event including past events. Never release the lock on deleteEvent — snapshots are the audit trail. Any Firestore path that cascade-removes event-to-template references on delete can silently unlock a template the system considers in-use.

### 2026-09-02 — dialog slotProps stability, tsconfig variant sweep, merge-site spread order

- **When a plan resolves a requirement by "already satisfied" logic (e.g. dialogs already close on mutation success), still verify the actual closing hook/navigation path at validation time — don't trust the plan claim without evidence (2026-09-02):** plan assertions about pre-existing behavior can be stale or wrong; always trace the actual effect/callback chain (onSuccess → mutate → closeForm → setIsOpen(false)) and confirm the wire exists before marking the requirement met.

### 2026-09-08 — onboarding exit-loader: page-owned navigation

- **A transient page-level `isLeaving` flag belongs in LOCAL state, not persisted Redux; guard-chain order is isLoading → isLeaving → error so each unrelated state stays independently reachable (2026-09-08):** placing the leave-loader after the loading guard but before the error guard means no content (Tip card, h1) leaks during an exit that coincides with a refetch or a stale error.

### 2026-09-09 — free-detach-to-waiting

- **A mutation returning success while discarding same-submit field edits is data loss wearing a success banner — detach/replace writes must merge `extraUpdates` into the same `updateDoc`, with type-level `Omit<'status'|'tableId'>` so the invariant can't be overridden at compile time (2026-09-09):** the initial contract dropped guestsCount/notes/date/time/tag/reservedBy on Free edits (architect-level regression caught at audit); one-write with hardcoded base fields is the fix.
- **Firestore mock snapshots need explicit `empty: true/false` — `QuerySnapshot.empty` is a getter, not a serialized property, so `{docs: []}` makes `!snapshot.empty` throw (2026-09-09):** pre-existing mocks never touched `.empty`; new duplicate-validation tests hit it immediately.

### 2026-09-09 — CreateStaffDialog gating, stale-guard refs, service batching, SR error lists

- **Cross-reference name resolution must batch, not loop (2026-09-09):** in services, fetch by distinct IDs + `Promise.all` in parallel, never sequential per-row; verify "N+1 bounded" claims actually have a limit set.

### 2026-09-24 — Roles/Permissions Phase-1 finish (cancel purge, rules suite, coverage gate)

- **"Remove X everywhere" must distinguish live-model removal from legacy-data migration handlers (2026-09-24):** `reservations.cancel` purge removed it from catalog/defaults/rules/live docs/seed-defaults, but `migrate-role-bitmasks.mjs` KEEPS a `reservations.cancel → UPDATE` mapping — deleting it would corrupt migrations of production docs that already contain the old key. Docs that record the removal (roles-refactor.md, plan, agent-prompt) stay as the audit record; only "ships it as live" references are purge targets.
- **Historical/migration-record docs keep the removed capability's NAME (2026-09-24):** `roles-refactor.md` legitimately retains `guests.securityNotes.view` in removal/prune context ("pruned — the capability no longer exists, nothing to rename to") — the runbook must tell operators what happens to legacy data, same class as `reservations.cancel`. A mechanically-zero residual grep conflicts with the runbook's operational precision; judge residuals by whether the reference "ships as live" or documents removal.

### 2026-11-21 — Analytics & Reports pipeline (reviewer/auditor/validator/designer)

- **A migration's "already canonical → skip" guard must detect BOTH stale keys AND missing new keys (2026-11-21):** a guard that only notices unknown extra keys silently no-ops an additive capability backfill on already-migrated docs; check for missing new keys too.
- **Verify the exact code path credited with a security-relevant backfill (2026-11-21):** docs may credit a migration script when a runtime create-if-absent seed is the real mechanism, with different trigger guarantees — trace the code before trusting the claim.

### 2026-11-21 — Guest Tag Mix feature removal (reviewer/validator lessons)

- **Check artifact timestamps before treating a full-suite failure as a regression (2026-11-21):** an unrelated module failure in a full-suite log can predate the change under review — verify the log is newer than the diff before attributing the failure to the feature.

### 2026-11-22 — reservedBy attribution change

- **A field-attribution migration needs guarded derivation + proof the old field is dead (2026-11-22):** createdBy→reservedBy is sound only if the derivation guards legacy/non-string values and grep=0 + typecheck confirm createdBy is unused.

### 2026-11-22 — roster-based Users chart

- **Verify "no new Firestore read" by diffing for query primitives (2026-11-22):** owner identity should ride on the already-fetched venue document, not trigger a second lookup.

### 2026-11-26 — Account settings inline redesign

- **A local reset that restores the current user prop behind an in-flight guard stays write-free and race-safe without touching the mutation path (2026-11-26):** `useAccountForm.ts` `resetForm` re-seeds from `user` and returns early on `inFlightRef.current`; no `mutateAsync` call.

### 2026-11-27 — reviewer/validator lessons

- **For privileged Admin SDK CLIs, reject duplicate conflicting flags during parsing and assert no Firestore client is opened (2026-11-27):** "an error was thrown" alone proves nothing.

### 2026-12-25 — Pages that load forever until a hard refresh

- **A Firestore read has no time limit, and every page shares it through the query cache (2026-12-25):** once one read got stuck, each page that needed it kept its spinner. Locally the cause was the browser's limit of six connections per address over plain HTTP: every open tab and every page kept for the Back button holds one to the emulator. Each page load now uses its own `page-<id>.localhost` address, and all reads go through `services/timedReads.ts` (20 s limit, no retry after a timeout, Retry button; a timed-out background refresh keeps the loaded data, see `queryClient.ts`). Look for a query that stays `fetching` while its request is only "sent".
- **`isFetching` is also true during a background refresh, so never hide loaded data behind it (2026-12-25):** the Tables page rendered its list, banner and empty state only with `!isFetching`, and went blank without a loader each time somebody came back to the browser tab. Show the data when there is some; use `isFetching` only to tell "nothing yet" from "nothing".

### 2026-12-25 — Whole-app bug hunt

- **`getDocs` without a connection doesn't fail, it answers "empty" from its memory (2026-12-25):** the query cache then kept that empty list for five minutes, so data "disappeared" until a hard refresh. `services/timedReads.ts` therefore asks the server (`getDocsFromServer`), and `queryClient.ts` keeps loaded data when a background refresh finds no connection.
- **Read what the page shows, not what the organization has (2026-12-25):** the whole guest list and every booking of a venue were loaded, and polled, only to print a few names. Use `useBookingGuests`, `useReservationsByEvents` and date ranges; a new page that needs "all" of a growing collection is a warning sign.
- **A query for documents by id is refused as a whole when one of them was deleted (2026-12-25):** the rule can't read `organizationId` of a missing document. `getGuestsByIds` falls back to one read each.
- **A document that collects entries needs a rule for old ones (2026-12-25):** table locks kept every past booking and read each again on every save.

### 2026-12-26 — Live data instead of polling

- **A listener without a connection reports Firestore's memory, which can be an empty list (2026-12-26):** `services/liveReads.ts` skips every snapshot with `fromCache` and listens with `includeMetadataChanges`, or the moment the connection has caught up would go unnoticed.
- **A slow read can overwrite a newer pushed value (2026-12-26):** with a listener and a plain read on the same key, the read must return the listener's value if there is one. See `latestOrRead` in `hooks/liveQuery.ts`.
- **`permission-denied` can mean "too late" (2026-12-29):** when two people book one table at once, the rules refuse the second write, because the lock's `revision` moved on. `writeReservationAtomically` looks again when that revision changed. A test that only counted refusals hid this for months: check the error code.
- **Live data resets open forms (2026-12-26):** effects keyed on the record object, and `values` in React Hook Form, wiped what somebody was typing as soon as a colleague saved the same record. Compare ids and keep dirty fields.
- **`query()` and `onSnapshot()` can throw at once (2026-12-26):** inside an effect that takes the whole page down, so `liveReads.ts` reports it as an ordinary error.

### 2026-12-31 — Phase 9.1, hardening after the start got faster

- **A filter by status is no limit when nobody changes the status (2026-12-31):** the list of "confirmed and cancelled" events was meant to stay short, but nobody closes an event that is over. With 1,000 old ones the dashboard took 2.1 s instead of 0.7. Limit by date, and let the benchmark data have the status that customers really leave behind.
- **`enabled: false` must not answer "known" (2026-12-31):** `useDayToDayHolds` was switched off while the venue was unknown or another one, and said "no guests, not loading, no error", so tables looked free. A hook that decides about availability reports loading until everything it depends on is known.
- **One component in two places of a page is mounted twice (2026-12-31):** the dashboard drew its restaurant half in the loading branch and again in the normal one. When a read failed, mounting it anew asked again, which put the page back to loading: an endless spinner with two requests a second.
- **What a page does not need waits for quiet, not for a clock (2026-12-31):** the default roles and the code of other pages started two seconds after the login, which on slow 4G is in the middle of the bookings. Both now wait until nothing has been loading for a moment (`QUIET_MS`).
- **The emulator always reports 7 bytes as still on the way (2026-12-31):** the Firebase library therefore takes a slow large answer for a dead connection as soon as a page asks something new, and starts it again. Don't repair that in the app, and don't call it a fault of production.
- **A read taken away from a page can come back in the window that opens over it (2026-12-31):** Reservations stopped reading the whole team, so the booking form read it while opening and got 45 ms slower on a phone. A test that left the page open between two rounds did not see it: measure the first opening after a page load as well.
