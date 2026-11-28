# Wait-list Event Dropdown Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a required, defaulted Event dropdown to the wait-list create dialog on `/operations/reservations/add`, so the submitted `CreateReservationInput.eventId` comes from the operator's form choice while every other dialog caller and mode stays unchanged.

**Architecture:** A new pure helper in `floorEditor/utils` computes the default event from validated date-only keys; the shared `ReservationFormDialog` opts into the field through one default-false prop combined with wait-list mode into a single gate; `ReservationsPage` passes that prop only on the add route. No Firestore schema, service, rule, index, route, Redux state, or cross-module import changes: the dialog reuses the existing venue/org-scoped `useEventsByVenue` hook and the existing `eventId` field on the create input.

**Tech Stack:** React 19 + TypeScript strict, MUI 9 `Grid`/`TextField select`/`MenuItem`, React Hook Form 7 + Zod 4 (local form schema only), TanStack Query 5 via `useEventsByVenue`, Vitest 4 + React Testing Library, Docker fallback container `react_app` at `/usr/src/app`.

## Global Constraints

- Amended spec: `docs/superpowers/specs/2026-11-28-wait-list-event-dropdown-design.md` (status `AMENDED — user-approved label change 2026-11-28; frozen after amendment`). It remains the behavioral source of truth; do not change it further without user approval.
- MVP phase: Phase 3 — Reservations (`docs/roadmap.md`). No Phase 4/5 or analytics feature work is in scope.
- "No commit and no push" — end every task with verification commands, never `git commit` / `git push`.
- Fields: `enableEventSelection?: boolean`, default `false`; single gate `isEventSelectionEnabled = enableEventSelection && effectiveIsWaitListMode`; only `ReservationsPage` passes the prop, as `enableEventSelection={isAddMode}`.
- Required-field copy is exactly `Required field`; state copy is exactly `Could not load events. Try again.`, `Event selection unavailable.`, `Loading events…`, `No events available.` (note the Unicode ellipsis `…`).
- One `MenuItem value=''` labelled `Select event`, not disabled; deliberate clear marks the field touched and is never silently re-defaulted.
- Date comparison: validated `YYYY-MM-DD` prefix, zero-padded **local** date keys, lexicographic compare, stable original-index tie-break, no input mutation, no ISO/`toISOString()` conversion, no time-of-day use.
- Dropdown options: every event for the active `venueId`/`organizationId`; no `status`/`isActive` filter; no event creation UI. Menu labels are exactly `Name — DD-MM-YYYY` from the validated `YYYY-MM-DD` prefix; the closed field shows only `Name`. Invalid/missing dates render only `Name` with no trailing em dash.
- Page `selectedEventId` is filter/data-scoping only; on `/add` the form field is the sole submit source and diverges from the filter intentionally. No auto-switch of the filter after submit.
- Module rules: component props interface in `src/modules/floorEditor/types.ts` (named export); no `@modules/reservations/*` imports in `floorEditor`; no Firebase SDK in components; no new route, collection, service, hook, or Firestore rule/index/migration.
- UI: MUI `Grid container spacing={1.5}` with `size={{xs: 12, sm: 6}}` cells, Event first in the DOM; mobile-first stacking below 600px; `size='small'`, `fullWidth`, `required`, menu max-height 220. The closed select uses `slotProps.select.renderValue={(value) => events.find((event) => event.id === value)?.name ?? ''}` to show `event.name` only; menu children come from `formatEventOptionLabel`.
- Tests: every changed implementation file (`ReservationFormDialog.tsx`, `eventSelection.ts`, `ReservationsPage.tsx`) must reach ≥90% lines/functions/branches/statements; project threshold is unchanged (85 in `vitest.config.ts`).
- Mandatory final `syncing-docs-to-diff` gate must return `CLEARED` before handoff; the plan may not pre-declare that result.
- Preserve the amended spec file `docs/superpowers/specs/2026-11-28-wait-list-event-dropdown-design.md`; do not touch unrelated in-flight phone-rename / staff-phone / staff-search work.

---

## Scope

**In scope**

1. New pure helper `src/modules/floorEditor/utils/eventSelection.ts` + `src/modules/floorEditor/__tests__/utils/eventSelection.test.ts`.
2. Move `ReservationFormDialogProps` to `src/modules/floorEditor/types.ts` and add `enableEventSelection?: boolean`.
3. `ReservationFormDialog`: single gate, gated `useEventsByVenue`, query-state precedence/helper texts, local Zod `eventId` + gated `superRefine`, `eventId` in create defaults and edit values, touched-aware auto-default effect, Event select, Event-left/Reserved-by-right `Grid`, form-selected `eventId` on gated wait-list submit.
4. `ReservationsPage`: pass `enableEventSelection={isAddMode}` at the single dialog render (`:710-717`); page test assertion.
5. Tests: helper unit tests, dialog component tests (including gated-off regressions), page test assertions; ≥90% coverage on all changed implementation files.
6. Owning doc update in `docs/pages/reservations.md`; verification-only reads of `docs/codebase/01-architecture/data-flow.md`, `docs/pages/tables.md`, `docs/pages/event-floor.md`, `docs/architecture/firestore-data-model.md`, `docs/index.md`, `docs/pages/analytics-reports.md`.
7. Final verification commands and the mandatory docs-sync gate handoff.

**Out of scope**

- Other dialog call sites: `EventFloorPage.tsx`, `EventAllTablesPage.tsx`, table create, edit, wait-list edit, move-to-waiting-list, read-only mode — no edits; behavior must be unchanged.
- Firestore schema/rules/indexes/migration, `src/types/firestore.ts`, `src/services/reservations.ts`, `src/hooks/events.hooks.ts`, `src/hooks/queryKeys.ts`, Redux, routes, permission catalog, analytics logic, event creation UI, polling, retry UI/toast.
- Cross-module import of `EventSelector` or `getEventRelativeLabel` into `floorEditor`.
- Auto-prefill/auto-switch of the page's `selectedEventId` filter; fallback from the filter/prop to a cleared Event field.
- Any commit, push, or edit to unrelated uncommitted work.

## Assumptions

- The amended spec and the business-analyst notes already resolve all design questions; no further product decision is needed.
- Existing conventions are authoritative: `useEventsByVenue(venueId, organizationId)` is disabled by its own `enabled: !!venueId && !!organizationId` guard, so calling it with `undefined` args performs no fetch (verified in `src/hooks/events.hooks.ts:36-47`).
- The dialog test file already hoists hook mocks with `vi.hoisted()` and wraps in `ThemeProvider`/`LocalizationProvider`; new tests extend that file rather than create a second dialog suite.
- `vi.useFakeTimers({toFake: ['Date']})` fakes only the clock, leaving `waitFor`'s real timers intact; existing dayjs-based assertions continue to pass because they read the same faked clock.
- The project's one-shot test command is `npx vitest run <paths>` (the `npm test` script is bare `vitest`); `npm test -- <paths>` is the spec-documented form and is one-shot in CI. If host Vitest hits `EACCES`, use the Docker fallback exactly as given below.
- Coverage of a targeted run is read from the v8 report for the three changed files; the global 85% threshold in `vitest.config.ts` is not lowered.
- Verification-only docs need no edits unless the docs-sync gate reports drift; the owning doc is `docs/pages/reservations.md`.

## Acceptance Criteria

1. Only `/operations/reservations/add` passes `enableEventSelection=true`; no other caller is edited. Gated-off modes render the same fields and write the same `eventId` payload, with explicit regression assertions.
2. `/operations/reservations/add` renders an **Event** select beside **Reserved by** with Event first in the DOM; at `sm+` both sit in one `MuiGrid-container` row, below `sm` they stack full-width.
3. The dropdown contains every event for the active venue/org, including draft/completed/cancelled/inactive events, with no status filtering. Menu labels are exactly `Name — DD-MM-YYYY` from the validated `YYYY-MM-DD` prefix; invalid/missing dates render only `Name`, and the closed field displays only `Name`.
4. With events present the form opens on the earliest validated `startDate` key on/after today's zero-padded local date key; with no upcoming event it opens on the earliest event overall; ties keep query order.
5. Auto-selection runs only when `open && isEventSelectionEnabled && eventsQuery.isSuccess && !getFieldState('eventId').isTouched && !getValues('eventId')`. A user-changed or deliberately cleared event is never overwritten on refetch; `reset(CREATE_DEFAULTS)` on create-open clears touched state and re-applies the then-current default.
6. Clearing Event shows inline `Required field`, disables `Create`, and fires no `findOrCreateGuest` / `createReservation` mutation. There is no fallback to the prop `eventId` or the page's `selectedEventId`.
7. Gated wait-list submit writes `eventId: values.eventId` into `CreateReservationInput`; every other key and `status: 'waiting'` stay unchanged. The page filter remains filter/data-scoping only.
8. Edit, table create, floor-editor dialogs, tables dialogs, and read-only mode have untouched call sites, show no Event field, and retain their fields and `eventId` payload behavior (explicit regressions).
9. Query-state precedence is `isError` → `!eventsEnabled` → `isLoading`/`isFetching` → success+empty → ready: each non-ready branch disables the select and shows its distinct helper text; submit is blocked while no valid value exists and a valid selection survives a refetch.
10. No Firestore/data-layer schema, type, service, rule, index, or migration change; only the dialog's local Zod form schema gains `eventId` plus the gated `superRefine`.
11. New unit/component/page tests pass, including pure-helper coverage for `selectDefaultEventId`, `formatEventStartDate`, and `formatEventOptionLabel`; all three changed implementation files reach ≥90% lines/functions/branches/statements.
12. `npm run lint`, `npm run typecheck:prod`, targeted tests, full `npx vitest run`, coverage, and `npm run docs:drift` pass; owning docs are updated and the `syncing-docs-to-diff` report is `CLEARED` (recorded by the gate, not self-declared here).

## Impacted modules/files

| Path | Change |
|------|--------|
| `src/modules/floorEditor/utils/eventSelection.ts` | **Create** — pure `selectDefaultEventId(events, now?)`, `formatEventStartDate(startDate: unknown)`, and `formatEventOptionLabel(event)`. |
| `src/modules/floorEditor/__tests__/utils/eventSelection.test.ts` | **Create** — unit tests for upstream/fallback/tie/validation/non-mutation plus both label-formatting helpers. |
| `src/modules/floorEditor/__tests__/types.ts` | **Create** — named-export `GatedProps` for the new gated dialog test helpers. |
| `src/modules/floorEditor/types.ts` | **Modify** — import `Reservation` type; add exported `ReservationFormDialogProps` with `enableEventSelection?: boolean`. |
| `src/modules/floorEditor/components/ReservationFormDialog.tsx` | **Modify** — import moved props type + helpers; gate, hook, query states, schema/defaults, effect, field/layout with name-only closed value and formatted menu labels, submit override. |
| `src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx` | **Modify** — `useEventsByVenue` mock, 10 gated tests, gated-off regressions. |
| `src/modules/reservations/pages/ReservationsPage.tsx` | **Modify** — one line: `enableEventSelection={isAddMode}` on the dialog at `:710-717`. |
| `src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx` | **Modify** — mock exposes the prop; add/route + edit-route assertions. |
| `docs/pages/reservations.md` | **Modify** — header note, `enableEventSelection` prop row, Event field/default/state/payload rules, name-only closed value, `Name — DD-MM-YYYY` menu labels with name-only fallback, filter-vs-submit distinction, data flow, grouped Hooks dependencies. |

**Verified no-change files:** `src/hooks/events.hooks.ts`, `src/hooks/queryKeys.ts`, `src/types/firestore.ts`, `src/services/reservations.ts`, `src/modules/floorEditor/pages/EventFloorPage.tsx`, `src/modules/tables/pages/EventAllTablesPage.tsx`, `.config/firebase/firestore.rules`, `.config/firebase/firestore.indexes.json`, the amended spec file, and all verification-only docs listed in Scope.

## Risk flags

| Risk | Level | Why / mitigation |
|------|-------|------------------|
| Shared-dialog regression across 3 pages / 5 modes | **High** | The dialog is shared; a default-false prop, untouched other call sites, and explicit gated-off assertions in Task 3 keep it contained. |
| Dual-source `eventId` confusion (prop vs form vs page filter) | **High** | One gate controls both render and payload; prop remains for gated-off modes; page test and payload tests pin the divergence; no fallback once the field is enabled. |
| Touched-aware state coherence / refetch races | **Medium** | Effect runs only while open, successful, untouched, and empty; `reset()` on create-open clears touched; explicit deps and refetch tests prevent silent re-default. |
| Date semantics / timezone drift | **Medium** | Full calendar-date validation plus zero-padded local keys, stable index ties, no ISO conversion; tests inject local `Date` values with faked `Date` only. |
| Zod/RHF resolver stability on edit (`values` prop) | **Medium** | Memoized resolver keyed on the gate; `eventId` present in both create defaults and edit values; `mode: 'onChange'` unchanged. |
| Mobile crowding in `maxWidth='xs'` dialog | **Low/Medium** | `xs: 12` stacking, `spacing={1.5}`, `size='small'`, menu max-height 220; manual smoke at 360/768/1440px. |
| ≥90% coverage + `CLEARED` docs-sync gate | **Medium** | Coverage read per changed file from the v8 report; docs-sync runs as the final mandatory gate and may not be self-declared in this plan. |
| Scope expansion into future phases / phone-rename work | **Low** | Phase 3 only; no other files touched; final `git status --short` review. |

## File structure and task order

1. **Task 1** — pure helper + unit test (no UI dependency).
2. **Task 2** — props interface in `types.ts` (module-rule alignment).
3. **Task 3** — dialog behavior + external test-props type (create `__tests__/types.ts`, tests first, then two exact GREEN patches).
4. **Task 4** — page prop + page test.
5. **Task 5** — owning doc update.
6. **Task 6** — full verification + docs-sync gate handoff.

**Command contract used by every task (from repo root):**

```bash
# one-shot targeted tests (preferred, deterministic)
npx vitest run <paths>
# if host Vitest fails with EACCES:
docker exec -w /usr/src/app react_app npx vitest run <paths>
# spec-documented equivalent (one-shot in CI): npm test -- <paths>

# coverage (per-file ≥90% on changed implementation files)
npx vitest run --coverage <paths>
# equivalent: npm run test:coverage -- <paths>

# full suite
npx vitest run
# equivalent: npm test

# static checks + docs drift
npm run lint
npm run typecheck:prod
npm run docs:drift
```

---

### Task 1: Pure event helpers and unit tests

**Files:**
- Create: `src/modules/floorEditor/utils/eventSelection.ts`
- Test: `src/modules/floorEditor/__tests__/utils/eventSelection.test.ts`

**Interfaces:**
- Consumes: `Event` from `@/types/firestore` (existing `id: string`, `name: string`, `startDate: string`).
- Produces: all three pure exports from `@modules/floorEditor/utils/eventSelection`:
  `selectDefaultEventId(events: Event[], now: Date = new Date()): string`,
  `formatEventStartDate(startDate: unknown): string`, and `formatEventOptionLabel(event: Event): string`. Task 3 imports
  the default helper and the option-label helper.

- [ ] **Step 1: RED — write the complete failing unit test file**

Create `src/modules/floorEditor/__tests__/utils/eventSelection.test.ts` with exactly:

```ts
import {afterEach, describe, expect, test, vi} from 'vitest';

import type {Event} from '@/types/firestore';
import {formatEventOptionLabel, formatEventStartDate, selectDefaultEventId} from '@modules/floorEditor/utils/eventSelection';

function makeEvent(id: string, startDate: string): Event {
    return {
        id,
        organizationId: 'org-001',
        venueId: 'venue-001',
        name: `Event ${id}`,
        description: '',
        startDate,
        endDate: startDate,
        floorMapSnapshotId: null,
        status: 'confirmed',
        createdAt: '',
        updatedAt: '',
    };
}

const NOW = new Date(2026, 10, 28, 23, 30); // 2026-11-28 local — never an ISO-Z string

describe('selectDefaultEventId', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    test('picks the earliest validated startDate on or after local today, ignoring the time suffix', () => {
        const events = [
            makeEvent('past', '2026-10-01T19:00:00Z'),
            makeEvent('later', '2026-12-05T20:00:00Z'),
            makeEvent('upcoming', '2026-11-29T19:30:00+03:00'),
        ];

        expect(selectDefaultEventId(events, NOW)).toBe('upcoming');
    });

    test('counts an event on today by date-only key even when its UTC suffix is tomorrow', () => {
        const events = [
            makeEvent('later', '2026-11-29'),
            makeEvent('today', '2026-11-28T23:59:00Z'),
        ];

        expect(selectDefaultEventId(events, NOW)).toBe('today');
    });

    test('falls back to the earliest valid event overall when none are upcoming', () => {
        const events = [
            makeEvent('later-past', '2026-05-01'),
            makeEvent('earliest-past', '2026-01-02'),
            makeEvent('middle-past', '2026-03-01'),
        ];

        expect(selectDefaultEventId(events, NOW)).toBe('earliest-past');
    });

    test('keeps query order for tied date keys', () => {
        const events = [
            makeEvent('first', '2026-11-29T08:00:00'),
            makeEvent('second', '2026-11-29T22:00:00'),
        ];

        expect(selectDefaultEventId(events, NOW)).toBe('first');
    });

    test('skips impossible calendar dates and missing or malformed values', () => {
        const events = [
            makeEvent('impossible', '2026-02-30'),
            makeEvent('malformed', 'not-a-date'),
            makeEvent('missing', ''),
            makeEvent('valid', '2026-11-30'),
        ];

        expect(selectDefaultEventId(events, NOW)).toBe('valid');
    });

    test('returns an empty string when every date is invalid or the list is empty', () => {
        expect(selectDefaultEventId([makeEvent('bad', '2026-02-30'), makeEvent('missing', '')], NOW)).toBe('');
        expect(selectDefaultEventId([], NOW)).toBe('');
    });

    test('does not mutate the input array or its events', () => {
        const events = [
            makeEvent('later', '2026-12-01'),
            makeEvent('upcoming', '2026-11-29'),
        ];
        const before = events.map((event) => ({id: event.id, startDate: event.startDate}));

        expect(selectDefaultEventId(events, NOW)).toBe('upcoming');
        expect(events.map((event) => ({id: event.id, startDate: event.startDate}))).toEqual(before);
    });

    test('uses the current local date when now is omitted', () => {
        vi.useFakeTimers({toFake: ['Date']});
        vi.setSystemTime(new Date(2026, 10, 28, 9, 0));
        const events = [
            makeEvent('future', '2026-12-01'),
            makeEvent('today', '2026-11-28'),
        ];

        expect(selectDefaultEventId(events)).toBe('today');
    });
});

describe('formatEventStartDate', () => {
    test('formats a validated YYYY-MM-DD prefix as DD-MM-YYYY and ignores the suffix', () => {
        expect(formatEventStartDate('2026-11-28T19:30:00Z')).toBe('28-11-2026');
    });

    test('returns an empty string for malformed, impossible, missing, or non-string values', () => {
        expect(formatEventStartDate('2026-02-30')).toBe('');
        expect(formatEventStartDate('not-a-date')).toBe('');
        expect(formatEventStartDate('')).toBe('');
        expect(formatEventStartDate(undefined)).toBe('');
        expect(formatEventStartDate(null)).toBe('');
        expect(formatEventStartDate(42)).toBe('');
    });
});

describe('formatEventOptionLabel', () => {
    test('uses the exact Name — DD-MM-YYYY label for a valid date', () => {
        const event = makeEvent('weekend', '2026-11-28T19:30:00Z');

        expect(formatEventOptionLabel(event)).toBe('Event weekend — 28-11-2026');
    });

    test('renders name only for malformed or missing dates', () => {
        expect(formatEventOptionLabel(makeEvent('bad', '2026-02-30'))).toBe('Event bad');
        expect(formatEventOptionLabel({...makeEvent('missing', ''), startDate: undefined as unknown as string}))
            .toBe('Event missing');
    });

    test('does not mutate the event', () => {
        const event = makeEvent('stable', '2026-11-28T19:30:00Z');
        const before = {...event};

        expect(formatEventOptionLabel(event)).toBe('Event stable — 28-11-2026');
        expect(event).toEqual(before);
    });
});
```

- [ ] **Step 2: RED — run the test and confirm the failure**

Run: `npx vitest run src/modules/floorEditor/__tests__/utils/eventSelection.test.ts`
Docker fallback: `docker exec -w /usr/src/app react_app npx vitest run src/modules/floorEditor/__tests__/utils/eventSelection.test.ts`
Expected: FAIL — all 13 tests fail with `Failed to resolve import "@modules/floorEditor/utils/eventSelection" ...` (module does not exist yet).

- [ ] **Step 3: GREEN — create the helpers with the exact contracts**

Create `src/modules/floorEditor/utils/eventSelection.ts` with exactly:

```ts
import type {Event} from '@/types/firestore';

/** Accepts only real calendar dates, not shape-only values like 2026-02-30. */
function isValidDateKey(key: string): boolean {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(key);

    if (!match) return false;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const parsed = new Date(year, month - 1, day);

    return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day;
}

/**
 * Default event for the wait-list form: earliest validated date-only key on or
 * after local `now`, else earliest valid key overall, ties by query order.
 * Never mutates `events`; an empty string means "no valid candidate".
 */
export function selectDefaultEventId(events: Event[], now: Date = new Date()): string {
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const candidates = events
        .map((event, index) => ({id: event.id, key: String(event.startDate).slice(0, 10), index}))
        .filter(({key}) => isValidDateKey(key))
        .sort((a, b) => a.key.localeCompare(b.key) || a.index - b.index);
    const upcoming = candidates.find(({key}) => key >= todayKey);

    return (upcoming ?? candidates[0])?.id ?? '';
}

/** Display-only formatter: validated YYYY-MM-DD prefix → DD-MM-YYYY, else ''. */
export function formatEventStartDate(startDate: unknown): string {
    if (typeof startDate !== 'string') return '';

    const key = startDate.slice(0, 10);
    if (!isValidDateKey(key)) return '';

    const [year, month, day] = key.split('-');

    return `${day}-${month}-${year}`;
}

/** Name-only closed value is handled by slotProps.select.renderValue; this formats the menu label. */
export function formatEventOptionLabel(event: Event): string {
    const date = formatEventStartDate(event.startDate);

    return date ? `${event.name} — ${date}` : event.name;
}
```

- [ ] **Step 4: GREEN — run the unit test**

Run: `npx vitest run src/modules/floorEditor/__tests__/utils/eventSelection.test.ts`
Docker fallback: `docker exec -w /usr/src/app react_app npx vitest run src/modules/floorEditor/__tests__/utils/eventSelection.test.ts`
Expected: PASS — 13 tests (`selectDefaultEventId`, `formatEventStartDate`, and `formatEventOptionLabel`) pass, exit 0.

- [ ] **Step 5: REFACTOR / verification — no code change**

Check: no `Date` arithmetic, no `toISOString()`, no mutation of `events` or `event`, no import from `@modules/reservations`; `formatEventStartDate` tolerates `unknown` input and returns `''` for invalid/missing values.
Run: `npm run lint && npm run typecheck:prod`
Expected: exit 0. Coverage is checked together with Task 3/4 in Task 6.

---

### Task 2: Move `ReservationFormDialogProps` into module `types.ts`

**Files:**
- Modify: `src/modules/floorEditor/types.ts:1-3` (type import) and append named interface
- Modify: `src/modules/floorEditor/components/ReservationFormDialog.tsx:98-118` (delete local interface), `:25-34` (import)
- Test: `src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx` (type-level assertion)

**Interfaces:**
- Consumes: nothing new.
- Produces: `ReservationFormDialogProps` exported from `@modules/floorEditor/types` with `enableEventSelection?: boolean`; Task 3 relies on that exact name and file.

- [ ] **Step 1: RED — add the type-level test and its import**

Patch `src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx`:

```diff
 import ReservationFormDialog from '@modules/floorEditor/components/ReservationFormDialog';
+import type {ReservationFormDialogProps} from '@modules/floorEditor/types';
```

Insert this test as the first test inside the existing `describe('ReservationFormDialog', () => {` block, immediately before the `// ── Edit mode: status lifecycle mapping ──` comment:

```tsx
    test('ReservationFormDialogProps is exported from the module types file', () => {
        const props: ReservationFormDialogProps = {
            open: true,
            onClose: () => {},
            eventId: 'event-001',
            venueId: 'venue-001',
            organizationId: 'org-001',
            enableEventSelection: true,
        };

        expect(props.enableEventSelection).toBe(true);
    });
```

- [ ] **Step 2: RED — typecheck to confirm the failure**

Run: `npm run typecheck:prod`
Expected: FAIL with `Module '"src/modules/floorEditor/types"' has no exported member 'ReservationFormDialogProps'.` (TS2305) and `Object literal may only specify known properties, and 'enableEventSelection' does not exist in type ...` at the new test's props object (TS2353).

- [ ] **Step 3: GREEN — add the exported interface to `types.ts`**

Patch `src/modules/floorEditor/types.ts`:

```diff
-import type {TableShape} from '@/types/firestore';
+import type {Reservation, TableShape} from '@/types/firestore';
```

Append to the end of the file (after the `UseCanvasZoomReturn` interface):

```ts
// ── ReservationFormDialog ──
export interface ReservationFormDialogProps {
    open: boolean;
    onClose: () => void;
    tableLabel?: string;
    tableId?: string;
    eventId: string;
    venueId: string;
    organizationId: string;
    existingReservation?: Reservation;
    /**
     * Renders the dialog as a READ-ONLY view: every input is disabled, the
     * Delete action and the submit button are hidden, and `onSubmit` is a no-op.
     *
     * Needed because the dialog is opened from table clicks (a single READ
     * affordance), not from a permission-gated route — a viewer holding only
     * `reservations` READ could otherwise open a form whose every field they
     * may not change and whose Save the rules would refuse. Default `false`
     * keeps every existing caller unchanged.
     */
    readOnly?: boolean;
    /** Enables the required Event select on wait-list create. Default `false`. */
    enableEventSelection?: boolean;
}
```

- [ ] **Step 4: GREEN — delete the local interface and import the moved type in the dialog**

Patch `src/modules/floorEditor/components/ReservationFormDialog.tsx`:

```diff
 import {dialogSlotProps} from '@constants';
 import {zodResolver} from '@utils/zodResolver';
 import {useFindOrCreateGuest, useGuest, useUpdateGuest} from '@/hooks/guests.hooks';
@@
 import type {CreateReservationInput, Reservation, ReservationStatus, ReservationTag, UpdateGuestProfileInput, UpdateReservationInput, ExtraReservationUpdates} from '@/types/firestore';
+import type {ReservationFormDialogProps} from '@modules/floorEditor/types';
```

Delete the whole local interface block verbatim:

```diff
-interface ReservationFormDialogProps {
-    open: boolean;
-    onClose: () => void;
-    tableLabel?: string;
-    tableId?: string;
-    eventId: string;
-    venueId: string;
-    organizationId: string;
-    existingReservation?: Reservation;
-    /**
-     * Renders the dialog as a READ-ONLY view: every input is disabled, the
-     * Delete action and the submit button are hidden, and `onSubmit` is a no-op.
-     *
-     * Needed because the dialog is opened from table clicks (a single READ
-     * affordance), not from a permission-gated route — a viewer holding only
-     * `reservations` READ could otherwise open a form whose every field they
-     * may not change and whose Save the rules would refuse. Default `false`
-     * keeps every existing caller unchanged.
-     */
-    readOnly?: boolean;
-}
-
 function ReservationFormDialog({
```


- [ ] **Step 5: GREEN — run the dialog suite and typecheck**

Run: `npx vitest run src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx && npm run typecheck:prod`
Docker fallback: `docker exec -w /usr/src/app react_app npx vitest run src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx && npm run typecheck:prod`
Expected: PASS — all pre-existing dialog tests plus `'ReservationFormDialogProps is exported from the module types file'` pass; typecheck exit 0.

- [ ] **Step 6: REFACTOR / verification — no code change**

Check: only one `ReservationFormDialogProps` declaration exists (`grep -rn "interface ReservationFormDialogProps" src/` returns exactly `src/modules/floorEditor/types.ts`), and the JSDoc on `readOnly` was preserved verbatim.
Run: `npm run lint`
Expected: exit 0.

---

### Task 3: Dialog gate, query states, schema, default effect, Event field, and payload override

**Files:**
- Create: `src/modules/floorEditor/__tests__/types.ts` (named-export `GatedProps` for the new gated dialog test helpers)
- Modify: `src/modules/floorEditor/components/ReservationFormDialog.tsx` (all dialog behavior)
- Test: `src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx` (10 new tests + hook mock)

**Interfaces:**
- Consumes: `selectDefaultEventId(events: Event[], now?: Date): string` and `formatEventOptionLabel(event: Event): string` from Task 1; `ReservationFormDialogProps.enableEventSelection?: boolean` from Task 2; existing `useEventsByVenue(venueId?, organizationId?, options?)` from `@/hooks/events.hooks`.
- Produces: `isEventSelectionEnabled` gate (internal); `eventStateMessage`, `isEventQueryReady` (internal); form field `eventId`; gated submit source of truth.

- [ ] **Step 1: RED — add the `useEventsByVenue` mock and 10 gated tests**

Patch the mocks in `src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx`:

```diff
 const mockUseUsersByOrganization = vi.hoisted(() => vi.fn());
+const mockUseEventsByVenue = vi.hoisted(() => vi.fn());
@@
 vi.mock('@/hooks/users.hooks', () => ({
     useUsersByOrganization: (...args: unknown[]) => mockUseUsersByOrganization(...args),
 }));
+
+vi.mock('@/hooks/events.hooks', () => ({
+    useEventsByVenue: (...args: unknown[]) => mockUseEventsByVenue(...args),
+}));
```

Create `src/modules/floorEditor/__tests__/types.ts` with exactly:

```ts
import type {Reservation} from '@/types/firestore';

export type GatedProps = {
    open?: boolean;
    tableId?: string;
    existingReservation?: Reservation;
    enableEventSelection?: boolean;
    eventId?: string;
    venueId?: string;
    organizationId?: string;
};
```

Patch the dialog test imports (leave the pre-existing `DialogProps` in `ReservationFormDialog.test.tsx` unchanged):

```diff
-import type {GuestProfile, Reservation} from '@/types/firestore';
+import type {Event, GuestProfile, Reservation} from '@/types/firestore';
+import type {GatedProps} from '@modules/floorEditor/__tests__/types';
```

Set a harmless default query result in the existing outer `beforeEach` so all pre-existing tests have a valid hook result while the field is gated off:

```diff
         mockUseGuest.mockReturnValue({data: guestProfile});
         mockUseUsersByOrganization.mockReturnValue({data: venueUsers});
+        mockUseEventsByVenue.mockReturnValue({
+            data: [],
+            isError: false,
+            isLoading: false,
+            isFetching: false,
+            isSuccess: true,
+        });
 
         mockUpdateReservationMutateAsync.mockReset().mockResolvedValue(undefined);
```

Insert the following nested `describe` **inside** the existing top-level `describe('ReservationFormDialog', () => {`, immediately before that describe's final `});` at the end of the file:

```tsx
    // ── Gated Event selection on wait-list create ──

    describe('gated Event selection on wait-list create', () => {
        const gatedEvents: Event[] = [
            {
                id: 'event-past',
                organizationId: 'org-001',
                venueId: 'venue-001',
                name: 'Past Event',
                description: '',
                startDate: '2026-10-01T19:00:00Z',
                endDate: '2026-10-01',
                floorMapSnapshotId: null,
                status: 'draft',
                isActive: false,
                createdAt: '',
                updatedAt: '',
            },
            {
                id: 'event-upcoming',
                organizationId: 'org-001',
                venueId: 'venue-001',
                name: 'Upcoming Event',
                description: '',
                startDate: '2026-11-28T19:30:00Z',
                endDate: '2026-11-28',
                floorMapSnapshotId: null,
                status: 'confirmed',
                isActive: true,
                createdAt: '',
                updatedAt: '',
            },
            {
                id: 'event-later',
                organizationId: 'org-001',
                venueId: 'venue-001',
                name: 'Later Event',
                description: '',
                startDate: '2026-12-05T20:00:00Z',
                endDate: '2026-12-05',
                floorMapSnapshotId: null,
                status: 'completed',
                isActive: false,
                createdAt: '',
                updatedAt: '',
            },
        ];

        function gatedDialogJsx(props: GatedProps = {}): React.ReactElement {
            return (
                <ThemeProvider>
                    <LocalizationProvider dateAdapter={AdapterDayjs}>
                        <ReservationFormDialog
                            open={props.open ?? true}
                            onClose={mockOnClose}
                            tableLabel='T1'
                            tableId={'tableId' in props ? props.tableId : undefined}
                            eventId={props.eventId ?? 'event-from-filter'}
                            venueId={props.venueId ?? 'venue-001'}
                            organizationId={props.organizationId ?? 'org-001'}
                            existingReservation={props.existingReservation ?? undefined}
                            readOnly={false}
                            enableEventSelection={props.enableEventSelection ?? true}
                        />
                    </LocalizationProvider>
                </ThemeProvider>
            );
        }

        function renderGatedDialog(props: GatedProps = {}): {rerender: (ui: React.ReactElement) => void} {
            const view = render(gatedDialogJsx(props));

            return {rerender: view.rerender};
        }

        function eventSelect(): HTMLElement {
            return screen.getByLabelText(/^Event$/);
        }

        beforeEach(() => {
            vi.useFakeTimers({toFake: ['Date']});
            vi.setSystemTime(new Date(2026, 10, 28, 12, 0)); // 2026-11-28 local
            mockUseEventsByVenue.mockReturnValue({
                data: gatedEvents,
                isError: false,
                isLoading: false,
                isFetching: false,
                isSuccess: true,
            });
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        test('gates the event query on wait-list create only', () => {
            const {rerender} = renderGatedDialog();

            expect(mockUseEventsByVenue).toHaveBeenLastCalledWith('venue-001', 'org-001');
            expect(eventSelect()).toBeInTheDocument();

            rerender(gatedDialogJsx({enableEventSelection: false}));
            expect(mockUseEventsByVenue).toHaveBeenLastCalledWith(undefined, undefined);
            expect(screen.queryByLabelText(/^Event$/)).not.toBeInTheDocument();

            rerender(gatedDialogJsx({tableId: 'table-001'}));
            expect(mockUseEventsByVenue).toHaveBeenLastCalledWith(undefined, undefined);
            expect(screen.queryByLabelText(/^Event$/)).not.toBeInTheDocument();
        });

        test('preselects the earliest upcoming event, shows only its name closed, and formats menu labels', async () => {
            renderGatedDialog();

            expect(eventSelect()).toHaveValue('event-upcoming');
            expect(screen.getByText('Upcoming Event')).toBeInTheDocument();
            expect(screen.queryByText('Upcoming Event — 28-11-2026')).not.toBeInTheDocument();

            fireEvent.mouseDown(eventSelect());
            expect(await screen.findByRole('option', {name: 'Select event'})).toBeInTheDocument();
            expect(screen.getByRole('option', {name: 'Past Event — 01-10-2026'})).toBeInTheDocument();
            expect(screen.getByRole('option', {name: 'Upcoming Event — 28-11-2026'})).toBeInTheDocument();
            expect(screen.getByRole('option', {name: 'Later Event — 05-12-2026'})).toBeInTheDocument();
        });

        test('renders malformed and missing dates as name-only menu options', async () => {
            mockUseEventsByVenue.mockReturnValue({
                data: [
                    {...gatedEvents[0], id: 'event-malformed', name: 'Malformed Date Event', startDate: '2026-02-30'},
                    {...gatedEvents[1], id: 'event-missing', name: 'Missing Date Event', startDate: undefined as unknown as string},
                ],
                isError: false,
                isLoading: false,
                isFetching: false,
                isSuccess: true,
            });

            renderGatedDialog();
            fireEvent.mouseDown(eventSelect());

            expect(await screen.findByRole('option', {name: 'Malformed Date Event'})).toBeInTheDocument();
            expect(screen.getByRole('option', {name: 'Missing Date Event'})).toBeInTheDocument();
            expect(screen.queryByRole('option', {name: /—/})).not.toBeInTheDocument();
        });

        test('falls back to the earliest event overall when no event is upcoming', () => {
            mockUseEventsByVenue.mockReturnValue({
                data: [gatedEvents[0], { ...gatedEvents[2], startDate: '2026-05-01' }],
                isError: false,
                isLoading: false,
                isFetching: false,
                isSuccess: true,
            });

            renderGatedDialog();

            expect(eventSelect()).toHaveValue('event-later');
        });

        test('shows every query-state helper text and disables the Event select', () => {
            const {rerender} = renderGatedDialog();

            mockUseEventsByVenue.mockReturnValue({
                data: undefined,
                isError: true,
                isLoading: false,
                isFetching: false,
                isSuccess: false,
            });
            rerender(gatedDialogJsx());
            expect(screen.getByText('Could not load events. Try again.')).toBeInTheDocument();
            expect(eventSelect()).toHaveAttribute('aria-disabled', 'true');

            mockUseEventsByVenue.mockReturnValue({
                data: undefined,
                isError: false,
                isLoading: true,
                isFetching: false,
                isSuccess: false,
            });
            rerender(gatedDialogJsx());
            expect(screen.getByText('Loading events…')).toBeInTheDocument();
            expect(eventSelect()).toHaveAttribute('aria-disabled', 'true');

            mockUseEventsByVenue.mockReturnValue({
                data: [],
                isError: false,
                isLoading: false,
                isFetching: false,
                isSuccess: true,
            });
            rerender(gatedDialogJsx());
            expect(screen.getByText('No events available.')).toBeInTheDocument();
            expect(eventSelect()).toHaveAttribute('aria-disabled', 'true');

            // Missing venue/org while the field is enabled: explicit unavailable contract.
            mockUseEventsByVenue.mockReturnValue({
                data: gatedEvents,
                isError: false,
                isLoading: false,
                isFetching: false,
                isSuccess: true,
            });
            rerender(gatedDialogJsx({venueId: ''}));
            expect(screen.getByText('Event selection unavailable.')).toBeInTheDocument();
            expect(eventSelect()).toHaveAttribute('aria-disabled', 'true');
        });

        test('keeps a valid selection and an enabled Create button during refetch', async () => {
            const {rerender} = renderGatedDialog();

            fillRequiredCreateFields();
            await selectOption(/Reserved by/, 'Staff User');
            await waitFor(() => {
                expect((screen.getByRole('button', {name: 'Create'}) as HTMLButtonElement).disabled).toBe(false);
            });

            mockUseEventsByVenue.mockReturnValue({
                data: gatedEvents,
                isError: false,
                isLoading: false,
                isFetching: true,
                isSuccess: true,
            });
            rerender(gatedDialogJsx());

            expect(screen.getByText('Loading events…')).toBeInTheDocument();
            expect(eventSelect()).toHaveAttribute('aria-disabled', 'true');
            expect(eventSelect()).toHaveValue('event-upcoming');
            expect((screen.getByRole('button', {name: 'Create'}) as HTMLButtonElement).disabled).toBe(false);
        });

        test('clearing Event blocks submit with Required field and never re-defaults until reopen', async () => {
            const {rerender} = renderGatedDialog();
            fillRequiredCreateFields();
            await selectOption(/Reserved by/, 'Staff User');

            fireEvent.mouseDown(eventSelect());
            fireEvent.click(await screen.findByRole('option', {name: 'Select event'}));

            const eventCell = eventSelect().closest('.MuiGrid-grid-sm-6') as HTMLElement;
            await waitFor(() => expect(within(eventCell).getByText('Required field')).toBeInTheDocument());
            expect(eventSelect()).toHaveValue('');
            expect((screen.getByRole('button', {name: 'Create'}) as HTMLButtonElement).disabled).toBe(true);

            // A refetch with a different earliest event must not overwrite a deliberate clear.
            mockUseEventsByVenue.mockReturnValue({
                data: [{ ...gatedEvents[2], startDate: '2026-11-29T08:00:00Z' }],
                isError: false,
                isLoading: false,
                isFetching: false,
                isSuccess: true,
            });
            rerender(gatedDialogJsx());
            expect(eventSelect()).toHaveValue('');
            expect((screen.getByRole('button', {name: 'Create'}) as HTMLButtonElement).disabled).toBe(true);

            // Fresh create open resets touched state, so the then-current default applies.
            rerender(gatedDialogJsx({open: false}));
            rerender(gatedDialogJsx({open: true}));
            expect(eventSelect()).toHaveValue('event-later');
        });

        test('writes the form-selected eventId into the wait-list create payload', async () => {
            renderGatedDialog();

            await selectOption(/^Event$/, 'Later Event — 05-12-2026');
            fillRequiredCreateFields();
            await selectOption(/Reserved by/, 'Staff User');
            await clickCreate();

            await waitFor(() => {
                expect(mockCreateReservationMutateAsync).toHaveBeenCalledTimes(1);
            });
            expect(mockCreateReservationMutateAsync).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventId: 'event-later',
                    status: 'waiting',
                    organizationId: 'org-001',
                    venueId: 'venue-001',
                    guestId: 'guest-001',
                })
            );
            expect(mockCreateReservationMutateAsync).not.toHaveBeenCalledWith(
                expect.objectContaining({eventId: 'event-from-filter'})
            );
            expect(mockOnClose).toHaveBeenCalledTimes(1);
        });

        test('places Event to the left of Reserved by in one sm+ row', () => {
            renderGatedDialog();

            const eventCell = eventSelect().closest('.MuiGrid-grid-sm-6');
            const reservedByCell = screen.getByLabelText(/Reserved by/).closest('.MuiGrid-grid-sm-6');

            expect(eventCell).not.toBeNull();
            expect(reservedByCell).not.toBeNull();
            expect(eventCell?.parentElement).toBe(reservedByCell?.parentElement);
            expect(eventCell?.parentElement).toHaveClass('MuiGrid-container');
            expect(
                eventSelect().compareDocumentPosition(screen.getByLabelText(/Reserved by/)) &
                    Node.DOCUMENT_POSITION_FOLLOWING
            ).toBeTruthy();
        });

        test('renders no Event field and keeps prop eventId in gated-off modes', async () => {
            const {rerender} = renderGatedDialog({enableEventSelection: false});

            expect(screen.queryByLabelText(/^Event$/)).not.toBeInTheDocument();
            expect(mockUseEventsByVenue).toHaveBeenLastCalledWith(undefined, undefined);

            rerender(gatedDialogJsx({tableId: 'table-001'}));
            expect(screen.queryByLabelText(/^Event$/)).not.toBeInTheDocument();

            // The edit route passes enableEventSelection=false (isAddMode is false).
            rerender(gatedDialogJsx({
                existingReservation: {...existingReservation, tableId: null},
                enableEventSelection: false,
            }));
            expect(screen.queryByLabelText(/^Event$/)).not.toBeInTheDocument();

            rerender(gatedDialogJsx({enableEventSelection: false, tableId: 'table-001'}));
            fillRequiredCreateFields();
            await selectOption(/Reserved by/, 'Staff User');
            await clickCreate();

            await waitFor(() => {
                expect(mockCreateReservationMutateAsync).toHaveBeenCalledTimes(1);
            });
            expect(mockCreateReservationMutateAsync).toHaveBeenCalledWith(
                expect.objectContaining({eventId: 'event-from-filter', status: 'confirmed'})
            );
            expect(mockUseEventsByVenue).toHaveBeenLastCalledWith(undefined, undefined);
        });
    });
```

- [ ] **Step 2: RED — run the dialog suite and confirm the failures**

Run: `npx vitest run src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx`
Docker fallback: `docker exec -w /usr/src/app react_app npx vitest run src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx`
Expected: FAIL — 10 new tests fail; representative errors: `Unable to find an element with the label: /^Event$/`, `expected "vi.fn()" to be called with (venue-001, org-001) but it was called 0 times`, `Unable to find an element with the text: Upcoming Event`, and `No create input with eventId: event-later`. All pre-existing tests still pass.

- [ ] **Step 3: GREEN patch A — imports, gate, gated query, query state, schema, defaults, auto-default effect**

Apply these exact hunks to `src/modules/floorEditor/components/ReservationFormDialog.tsx`:

```diff
-import React, {useCallback, useLayoutEffect, useMemo, useRef, useState} from 'react';
+import React, {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
@@
-import type {CreateReservationInput, Reservation, ReservationStatus, ReservationTag, UpdateGuestProfileInput, UpdateReservationInput, ExtraReservationUpdates} from '@/types/firestore';
+import type {CreateReservationInput, Event, Reservation, ReservationStatus, ReservationTag, UpdateGuestProfileInput, UpdateReservationInput, ExtraReservationUpdates} from '@/types/firestore';
 import type {ReservationFormDialogProps} from '@modules/floorEditor/types';
+import {useEventsByVenue} from '@/hooks/events.hooks';
+import {formatEventOptionLabel, selectDefaultEventId} from '@modules/floorEditor/utils/eventSelection';
```

Add a stable empty-array constant after `createUserId`:

```diff
 function createUserId(user: {uid: string} | null): string {
     return user?.uid ?? '';
 }
+
+const EMPTY_EVENTS: Event[] = [];
```

Extend the base Zod schema and add the local schema factory:

```diff
     tag: z.string().optional().default(''),
     reservedBy: z.string().min(1, 'Required field'),
+    eventId: z.string().default(''),
 });
+
+// Dialog-local form schema only — NOT a Firestore/data-layer schema change.
+// The gate lives inside the factory so validation is never on while the field is hidden.
+function createFormSchema(requireEvent: boolean) {
+    return formSchema.superRefine((values, ctx) => {
+        if (requireEvent && !values.eventId) {
+            ctx.addIssue({code: 'custom', path: ['eventId'], message: 'Required field'});
+        }
+    });
+}
```

Add `eventId: ''` to create defaults:

```diff
     tag: '',
     reservedBy: '',
+    eventId: '',
 };
```

Add the `enableEventSelection` prop to the destructure (keep the default `false`):

```diff
     existingReservation,
     readOnly = false,
+    enableEventSelection = false,
 }: ReservationFormDialogProps): React.JSX.Element {
```

Insert the single gate + gated query + query-state contract immediately after the existing wait-list mode derivation:

```diff
     const effectiveTableId = open ? tableId : cachedTableIdRef.current;
     const effectiveIsWaitListMode = !effectiveTableId;
+
+    // ONE gate for hook args, validation, default effect, render, and submit.
+    const isEventSelectionEnabled = enableEventSelection && effectiveIsWaitListMode;
+    const eventsEnabled = isEventSelectionEnabled && !!venueId && !!organizationId;
+    const eventsQuery = useEventsByVenue(
+        eventsEnabled ? venueId : undefined,
+        eventsEnabled ? organizationId : undefined
+    );
+    const events = eventsQuery.data ?? EMPTY_EVENTS;
+    const defaultEventId = useMemo(() => selectDefaultEventId(events), [events]);
+    // First matching branch wins. `isLoading`, never bare `isPending`: a disabled
+    // v5 query stays pending and would otherwise be mislabelled as loading.
+    const eventStateMessage = eventsQuery.isError
+        ? 'Could not load events. Try again.'
+        : !eventsEnabled
+            ? 'Event selection unavailable.'
+            : eventsQuery.isLoading || eventsQuery.isFetching
+                ? 'Loading events…'
+                : eventsQuery.isSuccess && events.length === 0
+                    ? 'No events available.'
+                    : '';
+    const isEventQueryReady = eventStateMessage === '';
```

Add `eventId` to edit form values:

```diff
             tag: effectiveReservation.tag || '',
             reservedBy: effectiveReservation.reservedBy || '',
+            eventId: effectiveReservation.eventId ?? '',
         };
     }, [effectiveReservation, guestProfile]);
```

Memoize the resolver and extend the `useForm` destructure with the stable RHF helpers:

```diff
+    const resolver = useMemo(
+        () => zodResolver(createFormSchema(isEventSelectionEnabled)),
+        [isEventSelectionEnabled]
+    );
+
     const {
         register,
         handleSubmit,
         control,
         reset,
+        getFieldState,
+        getValues,
+        setValue,
         formState: {errors, isDirty, isValid},
     } = useForm<FormValues>({
-        resolver: zodResolver(formSchema),
+        resolver,
         mode: 'onChange',
         defaultValues: CREATE_DEFAULTS,
         values: editFormValues,
     });
```

Insert the touched-aware auto-default effect **after** the existing create-open reset effect (order matters: `reset()` runs first, clearing touched state, so a fresh open is eligible again):

```diff
         prevOpenRef.current = open;
     }, [open, effectiveReservation, reset]);
+
+    // Auto-default only while the field is untouched AND empty. A deliberate
+    // clear marks it touched, so refetch/new events never silently re-default.
+    useEffect(() => {
+        if (!open || !isEventSelectionEnabled || !eventsQuery.isSuccess) return;
+        if (getFieldState('eventId').isTouched || getValues('eventId')) return;
+
+        if (defaultEventId) {
+            setValue('eventId', defaultEventId, {shouldValidate: true, shouldDirty: false});
+        }
+    }, [
+        open,
+        isEventSelectionEnabled,
+        eventsQuery.isSuccess,
+        events,
+        defaultEventId,
+        getFieldState,
+        getValues,
+        setValue,
+    ]);
```

- [ ] **Step 4: GREEN patch B — Event field, two-column row, and submit override**

Insert `eventField` immediately after the `reservedByField` definition (after its closing `});`):

```tsx
    const eventField = (
        <Controller
            name='eventId'
            control={control}
            render={({field}) => (
                <TextField
                    label='Event'
                    select
                    {...field}
                    onChange={(event) => {
                        field.onChange(event.target.value as string);
                        // A deliberate clear must mark the field touched so the
                        // auto-default effect can never repopulate it later.
                        if (event.target.value === '') field.onBlur(event);
                    }}
                    fullWidth
                    required
                    size='small'
                    disabled={isSubmitting || isRO || !isEventQueryReady}
                    error={!!errors.eventId}
                    helperText={errors.eventId?.message || eventStateMessage}
                    slotProps={{
                        select: {
                            renderValue: (value) => events.find((event) => event.id === value)?.name ?? '',
                            MenuProps: {
                                anchorOrigin: {vertical: 'top', horizontal: 'left'},
                                transformOrigin: {vertical: 'bottom', horizontal: 'left'},
                                slotProps: {paper: {sx: {maxHeight: 220}}},
                            },
                        },
                        ...(isEditMode ? {inputLabel: {shrink: true}} : {}),
                    }}
                >
                    <MenuItem value=''>Select event</MenuItem>
                    {events.map((event) => (
                        <MenuItem key={event.id} value={event.id}>
                            {formatEventOptionLabel(event)}
                        </MenuItem>
                    ))}
                </TextField>
            )}
        />
    );
```

Override the wait-list create payload only (the table-create `eventId` at the later `createData` stays as the prop):

```diff
                 const createData: CreateReservationInput = {
                     organizationId,
                     venueId,
-                    eventId,
+                    // Enabled wait-list create: the form field is the ONLY source.
+                    eventId: isEventSelectionEnabled ? values.eventId : eventId,
                     guestId,
                     status: 'waiting' as ReservationStatus,
```

Add the gate to the `onSubmit` dependency array:

```diff
     }, [
         isEditMode,
         isWaitListMode,
+        isEventSelectionEnabled,
         existingReservation,
```

Replace the standalone reserved-by render with the gated two-column row:

```diff
-                        {/* Reserved By — wait-list mode after Guests+Tag; table mode standalone */}
-                        {reservedByField}
+                        {/* Event + Reserved By — Event left at sm+, stacked at xs */}
+                        {isEventSelectionEnabled ? (
+                            <Grid container spacing={1.5}>
+                                <Grid size={{xs: 12, sm: 6}}>{eventField}</Grid>
+                                <Grid size={{xs: 12, sm: 6}}>{reservedByField}</Grid>
+                            </Grid>
+                        ) : (
+                            reservedByField
+                        )}
```

- [ ] **Step 5: GREEN — run the dialog suite**

Run: `npx vitest run src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx`
Docker fallback: `docker exec -w /usr/src/app react_app npx vitest run src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx`
Expected: PASS — all pre-existing dialog tests plus the 10 new gated tests (including the Task 2 type-export test) pass, exit 0.

- [ ] **Step 6: REFACTOR / verification — no code change**

Review the diff against the amended spec §§6.1–6.7: exactly one gate, hook always called, no status filter, no fallback, name-only closed value via `slotProps.select.renderValue`, menu labels via `formatEventOptionLabel`, no other field moved, `Table create` `eventId: eventId` untouched, edit/update payloads untouched.
Run: `npm run lint && npm run typecheck:prod`
Expected: exit 0, zero warnings.

---

### Task 4: Page passes the opt-in prop on `/add` only

**Files:**
- Modify: `src/modules/reservations/pages/ReservationsPage.tsx:710-717` (one prop)
- Test: `src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx` (mock + 3 tests)

**Interfaces:**
- Consumes: `ReservationFormDialogProps.enableEventSelection?: boolean` from Task 2; existing `isAddMode` at `ReservationsPage.tsx:112`.
- Produces: dialog receives `enableEventSelection={isAddMode}` only from this page; no other caller changes.

- [ ] **Step 1: RED — extend the dialog mock and add page assertions**

Patch the mock in `src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx`:

```diff
 vi.mock('@modules/floorEditor/components/ReservationFormDialog', () => ({
-    default: function MockReservationFormDialog(props: {open: boolean; onClose: () => void; existingReservation?: unknown}) {
+    default: function MockReservationFormDialog(props: {
+        open: boolean;
+        onClose: () => void;
+        existingReservation?: unknown;
+        enableEventSelection?: boolean;
+        eventId?: string;
+    }) {
         if (!props.open) return null;
 
         return (
-            <div data-testid='mock-form-dialog'>
+            <div
+                data-testid='mock-form-dialog'
+                data-enable-event-selection={String(props.enableEventSelection ?? false)}
+                data-event-id={props.eventId ?? ''}
+            >
                 <span data-testid='mock-form-mode'>{props.existingReservation ? 'edit' : 'add'}</span>
                 <button data-testid='mock-form-close' onClick={props.onClose}>Close</button>
             </div>
         );
     },
 }));
```

Insert these tests inside the existing `describe('ReservationsPage', ...)` immediately after the test named `'opens edit dialog when route is /operations/reservations/:reservationId/edit'` (around `:703-712`):

```tsx
    test('passes enableEventSelection=true only on the add route', () => {
        renderReservationsPage({pathname: '/operations/reservations/add'});

        expect(screen.getByTestId('mock-form-dialog')).toHaveAttribute('data-enable-event-selection', 'true');
        expect(screen.getByTestId('mock-form-mode')).toHaveTextContent('add');
    });

    test('passes enableEventSelection=false on the edit route', () => {
        renderReservationsPage({
            params: {reservationId: 'res-1'},
            pathname: '/operations/reservations/res-1/edit',
        });

        expect(screen.getByTestId('mock-form-dialog')).toHaveAttribute('data-enable-event-selection', 'false');
        expect(screen.getByTestId('mock-form-mode')).toHaveTextContent('edit');
    });

    test('keeps selectedEventId as filter data while the dialog owns the create event source', () => {
        const setSelectedEventId = vi.fn();
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            selectedEventId: 'filter-event',
            setSelectedEventId,
        });

        renderReservationsPage({pathname: '/operations/reservations/add'});

        const dialog = screen.getByTestId('mock-form-dialog');
        expect(dialog).toHaveAttribute('data-enable-event-selection', 'true');
        // The prop-derived value is still passed for gated-off modes; the enabled
        // form overrides it at submit (covered in the dialog component tests).
        expect(dialog).toHaveAttribute('data-event-id', 'filter-event');
        expect(setSelectedEventId).not.toHaveBeenCalled();
    });
```

- [ ] **Step 2: RED — run the page suite and confirm the failure**

Run: `npx vitest run src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx`
Docker fallback: `docker exec -w /usr/src/app react_app npx vitest run src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx`
Expected: FAIL — `'passes enableEventSelection=true only on the add route'` and `'keeps selectedEventId as filter data while the dialog owns the create event source'` fail with `expected element to have attribute "data-enable-event-selection" with value "true"`. The edit-route test passes because the mock already defaults the attribute to `'false'`.

- [ ] **Step 3: GREEN — pass the prop at the single dialog render**

Patch `src/modules/reservations/pages/ReservationsPage.tsx`:

```diff
             <ReservationFormDialog
                 open={dialogOpen}
                 onClose={handleCloseForm}
+                enableEventSelection={isAddMode}
                 eventId={eventId}
                 venueId={venueId ?? ''}
                 organizationId={organizationId ?? ''}
                 existingReservation={editingReservation ?? undefined}
             />
```

- [ ] **Step 4: GREEN — run the page suite**

Run: `npx vitest run src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx`
Docker fallback: `docker exec -w /usr/src/app react_app npx vitest run src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx`
Expected: PASS — all pre-existing page tests plus the 3 new assertions pass, exit 0.

- [ ] **Step 5: REFACTOR / verification — no code change**

Check `grep -rn "enableEventSelection" src/modules/` returns only the dialog prop declaration/uses and this one `ReservationsPage.tsx` render; `EventFloorPage.tsx` and `EventAllTablesPage.tsx` are untouched.
Run: `npm run lint && npm run typecheck:prod`
Expected: exit 0.

---

### Task 5: Update the owning page documentation

**Files:**
- Modify: `docs/pages/reservations.md` (header note, props table, form-field rules, data flow, Dependencies table)

**Interfaces:**
- Consumes: implemented behavior from Tasks 1–4 and the amended spec §§6.2–6.7.
- Produces: authoritative page doc for the new Event field; no other doc is edited unless the final docs-sync gate reports drift.

- [ ] **Step 1: RED — confirm the doc currently omits the feature**

Run: `grep -n "enableEventSelection\|first upcoming\|form-selected" docs/pages/reservations.md`
Expected: FAIL — no matching lines (grep exit 1).

- [ ] **Step 2: GREEN — apply the exact documentation patch**

Patch the header note:

```diff
-> Last verified: 2026-11-27 (mobile filter bottom sheet with native Event picker; shared dialog's nullable `Phone Number`
-> field and optional guest Email; display/search derive from `guest.phoneNumber`; reservation documents unchanged;
-> earlier verification: role-aware org resolution, read-only dialog mode, reserved-by attribution for reporting)
+> Last verified: 2026-11-28 (wait-list **Add to Wait List** create on `/operations/reservations/add` has a required Event select
+> sourced from all venue/org events; the closed field shows the event name only and menu options show `Name — DD-MM-YYYY`
+> from the validated `YYYY-MM-DD` prefix, with name-only options for invalid/missing dates; the form choice — not the page filter —
+> is written to `CreateReservationInput.eventId`; all other shared-dialog callers and modes unchanged; earlier verification:
+> 2026-11-27 mobile filter bottom sheet with native Event picker; shared dialog's nullable `Phone Number` field and optional guest
+> Email; display/search derive from `guest.phoneNumber`; reservation documents unchanged; earlier verification: role-aware org
+> resolution, read-only dialog mode, reserved-by attribution for reporting)
```

Replace the props table block:

```diff
-#### ReservationFormDialog `readOnly` prop
+#### ReservationFormDialog props
 
-| Prop       | Type      | Default | Purpose                                                                                     |
-|------------|-----------|---------|---------------------------------------------------------------------------------------------|
-| `readOnly` | `boolean` | `false` | Renders every field disabled, hides Delete + submit, and makes submit a no-op. Used on the tables-manage floor view where the route is `tables` READ but the dialog is a `reservations` write |
+| Prop                   | Type      | Default | Purpose                                                                                                                                                                              |
+|------------------------|-----------|---------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------|
+| `readOnly`             | `boolean` | `false` | Renders every field disabled, hides Delete + submit, and makes submit a no-op. Used on the tables-manage floor view where the route is `tables` READ but the dialog is a `reservations` write |
+| `enableEventSelection` | `boolean` | `false` | Opt-in required Event select on wait-list create. Only `ReservationsPage` passes it, as `enableEventSelection={isAddMode}`; floor/table/edit/read-only callers omit it and are unchanged |
```

Insert the new subsection immediately after the existing "Reservation form fields" paragraph (the one ending "In read-only mode both inputs are disabled with the rest of the form.") and before `#### ReservationDetailModal Props`:

```markdown
#### Event field on "Add to Wait List" (`/operations/reservations/add`)

- **Opt-in only.** The shared dialog computes `isEventSelectionEnabled = enableEventSelection && effectiveIsWaitListMode` and uses that one gate for the query, validation, default, render, and submit override. `ReservationsPage` passes the prop only on `/add`; `EventFloorPage`, `EventAllTablesPage`, table create, edit, wait-list edit, and read-only mode keep their current fields and payloads.
- **All events.** The select lists every event for the active venue/org through `useEventsByVenue` — including draft, completed, cancelled, and inactive events — with no status filter, event creation UI, or polling.
- **Display.** The closed field shows only the selected event name. Opening the menu reveals `Name — DD-MM-YYYY`, where the date is the validated `YYYY-MM-DD` prefix of `startDate`; an invalid or missing date renders only the name with no trailing separator. The date is display-only and never affects the stored `eventId`.
- **Required.** An empty value fails validation, disables Create, and fires no guest or reservation mutation; once the query is ready, the inline message is `Required field`. `Select event` is a non-disabled option so the operator can deliberately clear the choice. A clear marks the field touched, so a refetch or a new default never silently repopulates it; reopening the create dialog resets the form and re-applies the then-current default.
- **Default rule.** The event with the earliest validated `startDate` date-only key on/after operator-local today (no venue timezone); if none is upcoming, the earliest valid event overall including past events; ties keep query order. Impossible/malformed dates are skipped; when every date is invalid the field stays empty and validation blocks submit.
- **Layout.** Event is left of Reserved by in one `Grid container spacing={1.5}` row at `sm+`; below `sm` they stack full-width in that order. Query states show, in precedence order, `Could not load events. Try again.` / `Event selection unavailable.` / `Loading events…` / `No events available.` and disable the select. During a refetch the selected value is retained and Create stays enabled when that value is valid, even though the select is disabled while fetching. Mutation errors keep using the dialog's existing `submitError` Alert.
- **No data-layer change.** The gate extends only the dialog's local Zod form schema; `Event.startDate`, `Reservation.eventId`, services, rules, indexes, routes, and Redux state are unchanged. Wait-list create still writes `status: 'waiting'`.

**Filter vs submit source.** On `ReservationsPage`, `selectedEventId` still scopes the reservations/events queries and drives the filter; the dialog also receives `eventId={selectedEventId ?? ''}` for gated-off modes. On `/add`, that page value is *not* the submit source: with the gate enabled, `CreateReservationInput.eventId` is the form-selected value only — no prop or filter fallback — even when the choice intentionally diverges from the filter, and submit never auto-switches the filter. With the gate off (edit and other callers), the existing prop-derived `eventId` behavior is unchanged.
```

Group the `Hooks` rows together in the Dependencies table and align its columns:

```diff
-| Type       | File                              | Purpose                                         |
-|------------|-----------------------------------|-------------------------------------------------|
-| Service    | `src/services/reservations.ts`    | Firestore CRUD + table sync batch writes        |
-| Hooks      | `src/hooks/reservations.hooks.ts` | TanStack Query hooks                            |
-| Hooks      | `src/hooks/events.hooks.ts`       | Existing `useEventsByVenue` supplies the add-route Event options for the active venue/org |
-| Utils      | `src/modules/floorEditor/utils/eventSelection.ts` | Pure default-event selection for the add-route Event field |
-| Hooks      | `src/hooks/useActiveVenue.ts`    | Role-aware active venue + org resolution (`venueId`, `organizationId`, `isLoading`) |
-| Types      | `src/types/firestore.ts`          | `Reservation`, `ReservationStatus`, input types |
-| Query keys | `src/hooks/queryKeys.ts`          | `reservationKeys` factory                       |
-| Table sync | `src/services/tables.ts`          | Referenced for table updates in batch writes    |
+| Type       | File                                                  | Purpose                                                                                             |
+|------------|-------------------------------------------------------|-----------------------------------------------------------------------------------------------------|
+| Service    | `src/services/reservations.ts`                        | Firestore CRUD + table sync batch writes                                                            |
+| Hooks      | `src/hooks/reservations.hooks.ts`                     | TanStack Query hooks                                                                                |
+| Hooks      | `src/hooks/events.hooks.ts`                           | Existing `useEventsByVenue` supplies the add-route Event options for the active venue/org           |
+| Hooks      | `src/hooks/useActiveVenue.ts`                         | Role-aware active venue + org resolution (`venueId`, `organizationId`, `isLoading`)                 |
+| Utils      | `src/modules/floorEditor/utils/eventSelection.ts`     | Pure default-event selection and `Name — DD-MM-YYYY` menu-label formatting                          |
+| Types      | `src/types/firestore.ts`                              | `Reservation`, `ReservationStatus`, input types                                                     |
+| Query keys | `src/hooks/queryKeys.ts`                              | `reservationKeys` factory                                                                           |
+| Table sync | `src/services/tables.ts`                              | Referenced for table updates in batch writes                                                        |
```

Extend the Data Flow section:

```diff
 ### Inputs
 
 - **Firestore collection:** `reservations/`
+- **Add-route form input:** on `/operations/reservations/add`, the shared dialog fetches all venue/org events through `useEventsByVenue` and takes `eventId` from the required Event select; the page's `selectedEventId` remains filter/data-scoping only
 - **Services:** `src/services/reservations.ts`
@@
 ### Outputs
 
+- Wait-list create from `/operations/reservations/add` writes the form-selected `eventId` into `CreateReservationInput` with `status: 'waiting'`; every other create key and every gated-off mode stay unchanged
 - Reservation created with optional table assignment (no table doc write); guest creation carries the form's trimmed email (`''` when blank) and `phoneNumber` (`null` when blank), while a `phoneNumber` match writes only a non-empty address
```

- [ ] **Step 3: GREEN — verify the doc change**

Run: `grep -n "enableEventSelection\|DD-MM-YYYY\|name only\|form-selected\|useActiveVenue" docs/pages/reservations.md && npm run docs:drift`
Expected: PASS — grep finds the new label/display lines, the grouped Hooks dependency rows, and `npm run docs:drift` exits 0.

- [ ] **Step 4: REFACTOR / verification — read-only checks of adjacent docs**

Read (do not edit unless the final docs-sync gate flags drift): `docs/codebase/01-architecture/data-flow.md`, `docs/pages/tables.md`, `docs/pages/event-floor.md`, `docs/architecture/firestore-data-model.md`, `docs/index.md`, `docs/pages/analytics-reports.md`. Confirm no route/schema/module-map change is needed and that these docs still describe gated-off dialog usage correctly.
Run: `npm run docs:drift`
Expected: exit 0.

---

### Task 6: Final verification and mandatory docs-sync gate

**Files:** none (verification and gate only). Do not commit or push.

**Interfaces:**
- Consumes: all changes from Tasks 1–5.
- Produces: verification evidence and a docs-sync report from the separate gate; this plan does **not** assert `CLEARED` itself.

- [ ] **Step 1: Targeted tests**

Run: `npx vitest run src/modules/floorEditor/__tests__/utils/eventSelection.test.ts src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx`
Docker fallback: `docker exec -w /usr/src/app react_app npx vitest run src/modules/floorEditor/__tests__/utils/eventSelection.test.ts src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx`
Expected: PASS — 13 helper tests, the dialog suite (all pre-existing tests + 10 gated tests + the type-export test), and the page suite (all pre-existing tests + 3 new assertions) pass.

- [ ] **Step 2: Per-file coverage (≥90% for all changed implementation files)**

Run: `npx vitest run --coverage src/modules/floorEditor/__tests__/utils/eventSelection.test.ts src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx`
Docker fallback: `docker exec -w /usr/src/app react_app npx vitest run --coverage src/modules/floorEditor/__tests__/utils/eventSelection.test.ts src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx`
Equivalent script form: `npm run test:coverage -- <same three paths>`
Expected: PASS with `src/modules/floorEditor/components/ReservationFormDialog.tsx`, `src/modules/floorEditor/utils/eventSelection.ts`, and `src/modules/reservations/pages/ReservationsPage.tsx` each at ≥90% lines/functions/branches/statements in the v8 report. If any row is below 90%, add focused tests (never lower thresholds) and re-run this step.

- [ ] **Step 3: Static checks and full suite**

Run: `npm run lint && npm run typecheck:prod && npx vitest run`
Docker fallback for the suite only: `docker exec -w /usr/src/app react_app npx vitest run`
Spec-documented equivalents: `npm test` (full suite), `npm test -- <three paths>` (targeted), `npm run test:coverage -- <three paths>` (coverage).
Expected: lint zero warnings, typecheck exit 0, full suite green.

- [ ] **Step 4: Docs drift and diff scope**

Run: `npm run docs:drift && git status --short && git diff --stat`
Expected: drift check exit 0; only the documented implementation/test/doc files — including `src/modules/floorEditor/__tests__/types.ts` — plus the amended spec and plan artifacts appear. Confirm the owning doc records name-only closed display, `Name — DD-MM-YYYY` menu labels with invalid/missing-date fallback, and grouped/aligned Hooks dependencies. Confirm no commit and no push were made and no unrelated work was touched.

- [ ] **Step 5: Mandatory docs-sync gate (separate agent/skill, not self-declared)**

Load `syncing-docs-to-diff` via `skill("syncing-docs-to-diff")`. Run the gate on the full diff (`git status --short`, `git diff`, untracked files) with the docs/codebase map and canonical docs from `.ai/orchestration/context-routing.md` §"Docs-Sync Gate". Apply any required doc updates it reports, re-run the gate after any fix, and record the gate's own verdict in the handoff. **Do not write `CLEARED` in this plan or claim the gate passed before the gate reports it.** The gate must be `CLEARED` before reviewer/tester/validator completion.

- [ ] **Step 6: Manual smoke (browser, no test command)**

At 360px, 768px, and 1440px open `/operations/reservations/add`: confirm the Event default is the first upcoming event, the closed field shows only its name, menu options show `Name — DD-MM-YYYY` (name only for malformed/missing dates), all events are listed regardless of status, Event precedes Reserved by and stacks below `sm`, clearing shows `Required field` and blocks Create, and the created reservation's `eventId` matches the selected event rather than the page filter. Then confirm an edit route and a floor/table route show no Event field.

**Final verification commands (repeat after any remediation; no commit/push):**

```bash
npm run lint
npm run typecheck:prod
npx vitest run src/modules/floorEditor/__tests__/utils/eventSelection.test.ts \
  src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx \
  src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx
# Docker fallback on EACCES:
# docker exec -w /usr/src/app react_app npx vitest run <same three paths>
npx vitest run --coverage src/modules/floorEditor/__tests__/utils/eventSelection.test.ts \
  src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx \
  src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx
npx vitest run
npm run docs:drift
# then: mandatory syncing-docs-to-diff gate → CLEARED (recorded by the gate)
```
