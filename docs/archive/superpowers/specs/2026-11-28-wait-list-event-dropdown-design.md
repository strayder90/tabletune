# Design Spec — Event Dropdown on "Add to Wait List" Reservation Form

> Date: 2026-11-28
> Status: **AMENDED — user-approved label change 2026-11-28; frozen after amendment**
> Surface: the shared [`ReservationFormDialog`](../../../pages/reservations.md) opened by `ReservationsPage` on
> `/operations/reservations/add`; floor-editor and tables-dialog call sites are not edited.
> Artifact scope: this spec and its implementation plan may be amended for the approved 2026-11-28 label change; the
> owning page doc carries the user-facing contract. No source, test, or config file is edited by this artifact pass and
> no commit/push is made (see §7).

## 1. Request intent and summary

On `/operations/reservations/add` ("Add to Wait List") the operator must choose the destination event explicitly. Add a
required **Event** dropdown to the shared `ReservationFormDialog`, gated on for that create dialog only, listing all
events of the active venue/organization, defaulting to the first upcoming event, and writing that choice into
`CreateReservationInput.eventId`. The closed field shows only the event name; each menu option shows
`Name — DD-MM-YYYY` so similarly named events can be disambiguated by date. The field sits left of **Reserved by** in
one row at `sm+` and stacks above it on mobile. All other dialog callers and modes keep their current rendered fields
and `eventId` payloads.

## 2. Context & problem

`ReservationsPage` derives the dialog's `eventId` from its own filter selection (`selectedEventId ?? ''` at
`src/modules/reservations/pages/ReservationsPage.tsx:133`) and passes it to the shared dialog at
`ReservationsPage.tsx:710-717`. On the add route the operator has no explicit way to choose the destination event: the
reservation lands on whichever event happens to be selected in the page filter (or on an empty string when none is).
The user asked for a required **Event** dropdown on this form, inline with **Reserved by** (Event on the left), listing
all already-created events, with the first upcoming event preselected, so the submitted reservation is assigned to the
event the operator picked.

The dialog is shared by three pages (`ReservationsPage`, `EventFloorPage`, `EventAllTablesPage`) and by create, edit,
table, wait-list, and read-only modes. The new field must therefore be opt-in, not a global dialog change.

## 3. Goals

1. Let an operator pick an event explicitly when creating a wait-list reservation from `/operations/reservations/add`.
2. Preselect the first upcoming event by date-only comparison, with a deterministic fallback when no upcoming event exists.
3. Write the form-selected `eventId` into the `CreateReservationInput` for that create path.
4. Keep the required-field validation, mobile-first layout, and existing MUI/React Hook Form conventions of the dialog.
5. Leave every other caller, mode, and Firestore contract unchanged.

## 4. Non-goals

- No change to `EventFloorPage`, `EventAllTablesPage`, floor-table `/add`, edit routes, or read-only dialog behavior;
  their call sites are not edited and their fields and `eventId` payloads stay as they are today.
- No **Firestore/data-layer** schema change, security rule, index, migration, service, or shared hook: `Event` already has
  `startDate` (`src/types/firestore.ts:367-390`), and `CreateReservationInput.eventId` already exists
  (`src/types/firestore.ts:532-548`). `createReservation` writes the input verbatim. The dialog's **local Zod form
  schema** is intentionally extended with `eventId` and a gated `superRefine` rule — see §6.4; that is not a data-layer
  schema change.
- No cross-module import of `@modules/reservations/components/EventSelector` or its `getEventRelativeLabel` helper into
  `floorEditor` (module boundary forbids it); the select is built with MUI `TextField`/`MenuItem` already imported in the dialog.
- No status/`isActive` filtering of the event list, no event creation UI, no auto-select of the page filter, no polling, no
  new route, no Redux state.
- No commit or push, and no changes to unrelated in-flight phone-rename / staff-phone / staff-search work.

## 5. Approved decisions

| ID | Decision |
|----|----------|
| D1 | Scope is the wait-list CREATE route only (`/operations/reservations/add`). Other call sites are not edited; gated-off modes render the same fields and write the same `eventId` payload, with explicit regression assertions. |
| D2 | `ReservationFormDialog` owns event fetching through the shared `useEventsByVenue(venueId, organizationId)` hook from `@/hooks/events.hooks`. |
| D3 | A new optional `enableEventSelection?: boolean` prop (default `false`) is combined with wait-list mode into one gate, `isEventSelectionEnabled = enableEventSelection && effectiveIsWaitListMode`, used for hook args, resolver/validation, default effect, render, and submit override. Only `ReservationsPage` passes the prop, as `enableEventSelection={isAddMode}`. |
| D4 | The dropdown lists **all** events for the active venue/organization — no `status` or `isActive` filter. Menu options are labelled exactly `Name — DD-MM-YYYY`; the closed/selected field shows only `Name`. |
| D5 | Default = event with the earliest `startDate` on/after today, compared by validated date-only key; if none, earliest event by `startDate` overall; ties preserve query order (stable sort). Auto-selection runs only while `open && !getFieldState('eventId').isTouched && !getValues('eventId')`. |
| D6 | Event is **required**: empty value shows a field-level message and blocks submit. There is no fallback to the page-provided `eventId` once the field is enabled and cleared; a deliberate clear marks the field touched, so refetch never silently re-defaults it. |
| D7 | Layout: Event left, Reserved by right, same row at `sm` and up; stacked below `sm` (<600px). Follow existing MUI `Grid container spacing={1.5}` patterns. |
| D8 | On wait-list submit with `isEventSelectionEnabled`, `CreateReservationInput.eventId` is the form-selected value, overriding the prop-derived `eventId`. Other modes keep the prop-derived value. |
| D9 | No Firestore/rules/index/type/service change (the local Zod form schema is intentionally extended per §6.4); the pure default-selection helper lives in `floorEditor` with a colocated-style unit test. |

## 6. Detailed design

### 6.1 New/changed props

`src/modules/floorEditor/types.ts` already exists. Per `.ai/rules/module-rules.md` ("component & hook interfaces must
be defined in the module's `types.ts`, never inside component files"), **move** the current local
`ReservationFormDialogProps` from `ReservationFormDialog.tsx:98-118` into that file as a named export and add:

```ts
enableEventSelection?: boolean; // default false
```

- The dialog imports the interface from `@modules/floorEditor/types` (module-internal alias) and destructures with
  `enableEventSelection = false` in `ReservationFormDialog()` (`:120-130`). No other props change; keep the existing
  JSDoc on `readOnly` when moving the interface.
- Define one gate immediately: `const isEventSelectionEnabled = enableEventSelection && effectiveIsWaitListMode;`
  (`effectiveIsWaitListMode` is derived at `:158-159`). Use this boolean everywhere — hook args, resolver/validation,
  default effect, field render, and wait-list submit override — so validation is never on while the field is hidden.
- `ReservationsPage` already computes `isAddMode = location.pathname.endsWith('/add')` at `:112`; add
  `enableEventSelection={isAddMode}` to the dialog element at `:710-717`. On the edit route `isAddMode` is false, so the
  field is not rendered and the current edit payload behavior is retained.
- `EventFloorPage.tsx:492-501` and `EventAllTablesPage.tsx:978-988` are not edited; they receive the default `false`.
- `eventId`, `venueId`, and `organizationId` remain required props. The page still passes `eventId={selectedEventId ?? ''}`
  as the prop-derived value used by every gated-off mode.

### 6.2 Event data loading

Call `useEventsByVenue` unconditionally (Rules of Hooks) but gate its arguments with the single gate from §6.1:

```ts
const eventsEnabled = isEventSelectionEnabled && !!venueId && !!organizationId;
const eventsQuery = useEventsByVenue(eventsEnabled ? venueId : undefined, eventsEnabled ? organizationId : undefined);
```

- The hook (`src/hooks/events.hooks.ts:36-47`) uses `eventKeys.byVenue(venueId!, organizationId!)` and
  `enabled: !!venueId && !!organizationId`, so the gated-off call performs no fetch. No third/`refetchInterval` option is
  passed; this is not a live view. The existing page query shares the same cache key, so data is usually warm.
- `const events = eventsQuery.data ?? []`; use the query order for options and only sort a copy when computing the default.
- Options are `<MenuItem value={event.id}>` per event, with children from `formatEventOptionLabel(event)` (§6.7). The
  label is exactly `Name — DD-MM-YYYY` when the validated `YYYY-MM-DD` prefix of `startDate` is available, and `Name`
  alone — with no trailing em dash — when it is missing or invalid. The closed select uses
  `slotProps.select.renderValue={(value) => events.find((event) => event.id === value)?.name ?? ''}` so the date appears
  only in the open menu.
- A single `<MenuItem value=''>Select event</MenuItem>` is provided first and is **not** disabled, so an operator can
  deliberately clear the selection (required for D6).
- **Query-state precedence** (first matching branch wins; used by render, helper text, and disabled state):
  1. `eventsQuery.isError` → `Could not load events. Try again.`
  2. `!eventsEnabled` → `Event selection unavailable.` (prop false, non-wait-list mode, or missing venue/org)
  3. `eventsQuery.isLoading || eventsQuery.isFetching` → `Loading events…`
  4. `eventsQuery.isSuccess && events.length === 0` → `No events available.`
  5. otherwise → ready; no state helper text.
  Use **`isLoading`**, not bare `isPending`: disabled TanStack Query v5 queries remain `pending` with no data, which
  would otherwise mislabel a gated-off dialog as loading. A refetch (`isFetching` with existing data) keeps the current
  value visible; it never clears a user's choice. In every non-ready branch the select is **disabled**; when no valid
  event value exists (error, unavailable, initial loading, empty) submit stays blocked by the required field, while a
  refetch preserves an already valid selection. No retry button or toast is introduced; mutation errors keep using the
  dialog's existing `submitError` `Alert`.
  Note: branch 2 is only reachable in the UI if the field is somehow rendered while gated off — under the single gate it
  is not; it remains the explicit state contract for helper text/tests.

### 6.3 Default selection + sorting algorithm

Pure helper in `src/modules/floorEditor/utils/eventSelection.ts`:

```ts
export function selectDefaultEventId(events: Event[], now: Date = new Date()): string;
```

Algorithm (explicit, testable):

1. Validate the first 10 characters of `startDate` as a **real calendar date**: match `/^(\d{4})-(\d{2})-(\d{2})/`,
   parse `y`/`m`/`d` as numbers, construct `new Date(y, m - 1, d)`, and accept it only if
   `getFullYear() === y && getMonth() === m - 1 && getDate() === d`. This rejects shape-only values such as
   `2026-02-30` and ignores missing/malformed dates. The `Event` type declares a required string, but persisted legacy
   documents may be inconsistent.
2. Derive today's key from **local** `now`, zero-padded:
   `` `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}` ``.
   Use the validated `YYYY-MM-DD` prefix as the event key. Compare date-key **strings** (lexicographic order equals
   chronological order for zero-padded keys) — no `Date` arithmetic, ISO/`toISOString()` conversion, time-of-day, or
   `startDate` suffix is involved, so timezone offsets cannot shift the day. This matches the date-only intent of
   `src/modules/reservations/hooks/useReservationsPage.ts:55-70` while being deterministic in every timezone.
3. Partition into `upcoming` (`eventKey >= todayKey`) and the full valid-date candidate list.
4. Sort a shallow copy of indexed candidates by `eventKey` ascending; on equal keys compare original array indexes so
   query order is preserved. Never mutate the `events` argument.
5. Return the first id of sorted `upcoming`; if empty, the first id of the sorted full candidate list (earliest overall,
   including past events); if there are no valid candidates, return `''`.

Wiring in the dialog:

- `const defaultEventId = useMemo(() => selectDefaultEventId(events), [events])` (or an equivalent stable memo).
- Auto-selection guard — **all** conditions must hold:
  `open && isEventSelectionEnabled && eventsQuery.isSuccess && !getFieldState('eventId').isTouched && !getValues('eventId')`.
  Then call `setValue('eventId', defaultEventId, {shouldValidate: true, shouldDirty: false})`.
  `isTouched` distinguishes "untouched" from "deliberately cleared": clearing an event marks the field touched, so a
  refetch or new default never silently re-defaults it; an explicit user choice is likewise permanent for that open.
- **Effect dependencies (explicit):** `open`, `isEventSelectionEnabled`, `defaultEventId`, query success/data identity
  (`eventsQuery.isSuccess` and the `events` array reference), plus the stable RHF helpers `getFieldState`, `getValues`,
  and `setValue` (destructured from `useForm` and kept as stable refs in the dependency array). Do not depend on
  transient `formState` snapshots.
- The existing create-open reset effect (`ReservationFormDialog.tsx:239-249`) resets `CREATE_DEFAULTS` — which now includes
  `eventId: ''` — on every reopen. `reset()` clears RHF touched state, so a fresh open is eligible for auto-selection
  again and re-applies the then-current default.
- The page's `selectedEventId` is **not** consulted for the form default and is never used as a submit fallback; it
  remains a filter/data-scoping value only.

### 6.4 Form schema, defaults, and validation

- Keep one base `z.object({...})` with all current fields (`ReservationFormDialog.tsx:40-56`) and add
  `eventId: z.string().default('')` so `FormValues` always includes it.
- Introduce a local schema factory, e.g. `createFormSchema(requireEvent: boolean)`, that applies
  `.superRefine((values, ctx) => { if (requireEvent && !values.eventId) ctx.addIssue({code: 'custom', path: ['eventId'], message: 'Required field'}); })`
  when `isEventSelectionEnabled` is true. `FormValues = z.infer<typeof formSchema>` stays a single type. This is the
  dialog's local form schema, not a Firestore/data-layer schema.
- Memoize the resolver (`zodResolver(createFormSchema(isEventSelectionEnabled))`) with `useMemo` keyed on that gate so
  RHF keeps a stable resolver per dialog usage and validation can never be on while the field is hidden.
  `mode: 'onChange'` is unchanged.
- `CREATE_DEFAULTS` (`:84-96`) gains `eventId: ''`; `editFormValues` (`:190-218`) gains
  `eventId: effectiveReservation.eventId ?? ''` so gated-off edit mode stays valid even though no field is shown.
- `errors.eventId?.message` is rendered as inline `helperText` on the Event select; the `required` visual cue matches
  Reserved by. In create mode the submit button already depends on `isValid` (`:918-928`), so an empty Event both shows
  the message and disables `Create`. Submitting via Enter with an empty value is rejected by the resolver before
  `onSubmit` runs.

### 6.5 Layout / UI behavior (mobile-first)

- When `isEventSelectionEnabled`, replace the standalone `{reservedByField}` at
  `ReservationFormDialog.tsx:874-875` with:

  ```tsx
  <Grid container spacing={1.5}>
      <Grid size={{xs: 12, sm: 6}}>{eventField}</Grid>
      <Grid size={{xs: 12, sm: 6}}>{reservedByField}</Grid>
  </Grid>
  ```

- `eventField` is a `Controller name='eventId'` wrapping a MUI `TextField select`: `label='Event'`, `fullWidth`,
  `size='small'`, `required`, `disabled={isSubmitting || isRO || !isQueryStateReady}` (where `isQueryStateReady` is
  branch 5 of the §6.2 precedence), `error={!!errors.eventId}`,
  `helperText={errors.eventId?.message || <state message from §6.2>}`, `slotProps` with the same `MenuProps` max-height
  (220) as Reserved by (`:558-567`) and the same edit-mode `inputLabel.shrink` treatment. The closed field uses
  `slotProps.select.renderValue={(value) => events.find((event) => event.id === value)?.name ?? ''}`; menu children use
  `formatEventOptionLabel(event)` from §6.7.
- Below `sm` the two fields stack full-width in DOM order (Event first, Reserved by second); at `sm+` they share one row
  with Event on the left. `maxWidth='xs'`, `Stack spacing={1.5}`, and all other field order/rendering stay unchanged.
- When `isEventSelectionEnabled` is false (every other caller and the edit route), the dialog renders the same fields
  as today: standalone `reservedByField` in table mode and full-width below the Guests + Tag row in wait-list mode. No
  Event field, hidden input, or option appears; explicit regression assertions cover these gated-off modes.

### 6.6 Submit payload behavior by mode

| Mode | `eventId` written |
|------|-------------------|
| Wait-list create + `isEventSelectionEnabled` | `values.eventId` from the form; overrides the prop-derived `eventId` in the `CreateReservationInput` at `:371-382` |
| Wait-list create + gate false | prop `eventId`, same as today |
| Table create (any prop value) | prop `eventId`, same as `:408-419` |
| Edit / wait-list edit / move-to-waiting-list | no `eventId` in `UpdateReservationInput`, same as today |
| Read-only | early return, no mutation, same as today |

Every other key in the wait-list `CreateReservationInput` (`organizationId`, `venueId`, `guestId`, `status: 'waiting'`,
`guestsCount`, `notes`, `date`, `time`, `createdBy`, optional `tag`/`reservedBy`) stays as today. The page filter's
`selectedEventId` remains filter/data-scoping only; on `/add` the dialog's required Event select is the submit source of
truth for `CreateReservationInput.eventId`, independent of the filter. The name-only closed value and the
`Name — DD-MM-YYYY` menu labels are presentation-only via the §6.7 helpers; neither affects the stored `eventId`. No
service, type, or Firestore-rule change is required.

### 6.7 Pure helper location and exports

Confirmed by inspection: `src/modules/floorEditor/utils/` holds pure helpers (`gridUtils.ts`, `snapUtils.ts`,
`tableUtils.ts`, `canvasGestures.ts`) tested under `src/modules/floorEditor/__tests__/utils/*.test.ts`. Therefore:

- Create `src/modules/floorEditor/utils/eventSelection.ts` importing `Event` from `@/types/firestore` and exporting:

  ```ts
  export function selectDefaultEventId(events: Event[], now: Date = new Date()): string;
  export function formatEventStartDate(startDate: unknown): string;
  export function formatEventOptionLabel(event: Event): string;
  ```

- All three exports are pure: no shared mutable state, no mutation of `events` or `event`, and no import from
  `@modules/reservations`.
- `formatEventStartDate` accepts `unknown` so legacy/missing values are tolerated. It validates the first ten
  characters as a real calendar date using the §6.3 rule, then returns the zero-padded `DD-MM-YYYY` form; it returns
  `''` for non-string, missing, malformed, or impossible dates.
- `formatEventOptionLabel` returns `` `${event.name} — ${date}` `` when `formatEventStartDate(event.startDate)` is
  non-empty, otherwise `event.name` with no trailing separator.
- Create `src/modules/floorEditor/__tests__/utils/eventSelection.test.ts` with the pure algorithm cases plus the
  formatting helper cases.

## 7. Files expected to change

**Production (implementation task):**

| Path | Change |
|------|--------|
| `src/modules/floorEditor/types.ts` | **Already exists** — move `ReservationFormDialogProps` here as a named export and add `enableEventSelection?: boolean` (module-rule alignment). |
| `src/modules/floorEditor/components/ReservationFormDialog.tsx` | Import the moved props type and helpers; single `isEventSelectionEnabled` gate, gated hook/query-state handling, schema factory/defaults, touched-aware default effect, Event `Controller`/select with name-only closed value and formatted menu labels, two-column wait-list row, form-selected `eventId` on gated wait-list submit. |
| `src/modules/floorEditor/utils/eventSelection.ts` | **New** — pure `selectDefaultEventId`, `formatEventStartDate`, and `formatEventOptionLabel` helpers with full date validation, stable date-key ordering, and tolerant label formatting. |
| `src/modules/reservations/pages/ReservationsPage.tsx` | Pass `enableEventSelection={isAddMode}` to the dialog at `:710-717` only. |

**Verified no-change production files:** `src/hooks/events.hooks.ts`, `src/hooks/queryKeys.ts`, `src/types/firestore.ts`,
`src/services/reservations.ts`, `src/modules/floorEditor/pages/EventFloorPage.tsx`,
`src/modules/tables/pages/EventAllTablesPage.tsx`, `.config/firebase/firestore.rules`,
`.config/firebase/firestore.indexes.json`.

**Tests (implementation task):**

| Path | Change |
|------|--------|
| `src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx` | Mock `useEventsByVenue` and local time (`new Date(year, monthIndex, day, …)`); add gated render, default preselection, name-only closed value, `Name — DD-MM-YYYY` menu labels, malformed/missing-date name-only options, touched-aware clear/refetch behavior, payload override, query-state helper texts, layout, and same-behavior gated-off regressions. Keep all existing assertions. |
| `src/modules/floorEditor/__tests__/utils/eventSelection.test.ts` | **New** — unit cases for §6.3 and §6.7, with injected local `Date` values (never ISO-Z strings) for default selection. |
| `src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx` | Assert `enableEventSelection` is true on `/add` and false/absent on edit and other dialog usages; assert filter `selectedEventId` still scopes data and is not the submit source. |

**Verification-only tests (no edit expected):** `src/hooks/__tests__/events.hooks.test.ts`,
`src/modules/floorEditor/__tests__/pages/EventFloorPage.test.tsx`,
`src/modules/reservations/__tests__/hooks/useReservationsPage.test.tsx`.

**Docs (updated in the implementation task, not by this spec task):**

| Path | Purpose |
|------|---------|
| `docs/pages/reservations.md` | Owning page doc: required Event field, all-events source, name-only closed value, `Name — DD-MM-YYYY` menu labels with name-only fallback, date-only default rule and touched guard, left/right layout, submit override. Explicitly reconcile the new form default with the existing page-filter auto-prefill rule: `selectedEventId` remains filter/data-scoping only; on `/add` the dialog's required Event select is the submit source of truth for `CreateReservationInput.eventId`, independent of the filter. |
| `docs/codebase/01-architecture/data-flow.md` | Add the dialog-sourced `eventId` on the add route if its reservation flow diagram/prose covers the create payload. (The parent brief's `docs/architecture/data-flow.md` does not exist; this is the canonical path.) |
| `docs/pages/tables.md`, `docs/pages/event-floor.md` | Verification-only: confirm these dialog usages still have no Event field. |
| `docs/architecture/firestore-data-model.md`, `docs/index.md` | Verification-only: no schema, route, or module-map change. |

**Created by this spec task:** `docs/superpowers/specs/2026-11-28-wait-list-event-dropdown-design.md` (this file) —
the spec task edited only this file; no source, test, config, or existing doc was touched and no commit/push was made.

## 8. Acceptance criteria

1. Only the `/operations/reservations/add` create dialog passes `enableEventSelection=true`; no other caller is edited.
   Gated-off modes render the same fields and write the same `eventId` payload as today, with explicit regression assertions.
2. `/operations/reservations/add` renders an **Event** select beside **Reserved by** with Event first in the DOM; at
   `sm+` both are in one `MuiGrid-container` row, below `sm` they stack full-width.
3. The dropdown contains every event for the active `venueId`/`organizationId`, including draft/completed/cancelled or
   inactive events, with no status filtering. Each menu option label is exactly `Name — DD-MM-YYYY` from the validated
   `YYYY-MM-DD` prefix; invalid/missing dates render `Name` only, and the closed/selected field displays only `Name`.
4. With events present, the form opens with the earliest validated `startDate` key on/after today's zero-padded local
   date key; with no upcoming event it opens with the earliest event overall; ties keep query order.
5. Auto-selection runs only when `open && !getFieldState('eventId').isTouched && !getValues('eventId')`. A user-changed
   or deliberately cleared event is never overwritten on refetch; `reset(CREATE_DEFAULTS)` on create-open clears touched
   state, so reopening re-applies the current default.
6. Clearing Event shows a field-level `Required field` message, disables `Create`, and fires no `findOrCreateGuest` /
   `createReservation` mutation. There is no fallback to the page-provided `eventId` or the page's `selectedEventId`.
7. Submitting the gated wait-list create writes `eventId: values.eventId` into `CreateReservationInput`; all other keys
   and `status: 'waiting'` stay unchanged. The page filter's `selectedEventId` remains filter/data-scoping only and is
   independent of that submit source of truth.
8. Edit, table create, floor-editor dialogs, tables dialogs, and read-only mode have untouched call sites, show no Event
   field, and retain the same fields and `eventId` payload behavior, verified by explicit regression assertions.
9. Query states follow the §6.2 precedence (`isError` → `!eventsEnabled` → `isLoading`/`isFetching` → success+empty →
   ready): each non-ready state disables the select, shows its distinct helper text (`Could not load events. Try again.` /
   `Event selection unavailable.` / `Loading events…` / `No events available.`); submit is blocked while no valid event
   value exists and an already valid selection survives a refetch.
10. No Firestore/data-layer schema, type, service, rule, index, or migration change; `eventId` remains an existing
    `Reservation` field. The local Zod form schema intentionally gains `eventId` plus the gated `superRefine` in §6.4.
11. New unit/component/page assertions pass, including pure-helper coverage for `selectDefaultEventId`,
    `formatEventStartDate`, and `formatEventOptionLabel`; **all** changed implementation files —
    `src/modules/floorEditor/components/ReservationFormDialog.tsx`, `src/modules/floorEditor/utils/eventSelection.ts`,
    and `src/modules/reservations/pages/ReservationsPage.tsx` — reach **≥90%** lines/functions/branches/statements. The
    project-wide threshold is unchanged; this is a stricter feature-level gate.
12. `npm run lint`, `npm run typecheck:prod`, targeted tests, `npm test`, and `npm run docs:drift` pass; owning docs are
    updated in the implementation task and its `syncing-docs-to-diff` report is `CLEARED`.

## 9. Edge cases

- **No events:** after success with an empty array, select disabled with `No events available.`; no mutation possible.
- **Query disabled (`!eventsEnabled`):** hook is disabled by its own guard (prop false, non-wait-list mode, or missing
  venue/org); state helper is `Event selection unavailable.` and no broad query fires. In practice the gated-off field
  is not rendered at all.
- **Loading / refetch:** `isLoading` (enabled, no data) and `isFetching` (refetch with data) use `Loading events…` and a
  disabled select; use `isLoading`, never bare `isPending`, because disabled v5 queries stay pending. Existing values are
  retained through a refetch, not cleared, and an already valid selection keeps submit enabled.
- **Query error:** select disabled with `Could not load events. Try again.`; generic mutation `Alert` still only reports
  mutation failures.
- **No upcoming events:** fallback to earliest event by validated date key overall, including past events, so the form is
  still usable.
- **Tied dates:** stable sort by zero-padded `YYYY-MM-DD` key then original index; the first event in query order wins.
- **Malformed / missing `startDate`:** shape-only but impossible dates (e.g. `2026-02-30`) and missing/unparseable values
  are skipped by both the upcoming check and the fallback; if every event is malformed, default is `''` and validation
  blocks submit. `formatEventStartDate` returns `''` for those values, so `formatEventOptionLabel` renders only
  `event.name` with no trailing em dash; a valid prefix renders `Name — DD-MM-YYYY`. The closed field always shows only
  the selected event name.
- **Cleared field:** clearing marks the field touched; the resolver fails at `path: ['eventId']`, no auto-selection
  re-applies on refetch, and no page/prop fallback is used at submit.
- **Refetch / new events:** only a field that is both untouched and empty receives a new default; an explicit choice,
  including a deliberate clear, survives.
- **Reopen after edit / prop toggling:** `reset(CREATE_DEFAULTS)` sets `eventId: ''` and clears touched state, so the
  default recomputes; gated-off callers never render the field or consume its value.
- **Edit/floor/table:** call sites are not edited; those modes render the same fields, write the same `eventId` payload,
  and are covered by explicit regressions.
- **Page filter vs form default:** `selectedEventId` may auto-prefill the filter, but on `/add` it never supplies or
  overrides `CreateReservationInput.eventId`.

## 10. Test strategy

- **Unit** — `src/modules/floorEditor/__tests__/utils/eventSelection.test.ts`: upcoming selection, past-only fallback,
  tie stability, time-suffix stripping, impossible dates (`2026-02-30`), missing/malformed dates, empty array,
  non-mutation of input, and explicit `now` injection. Also cover `formatEventStartDate` with a valid `YYYY-MM-DD`
  prefix (including a time suffix) and `''` for impossible/malformed/missing/non-string values, plus
  `formatEventOptionLabel` with exact `Name — DD-MM-YYYY`, name-only fallback, and no mutation. Pass local
  `new Date(year, monthIndex, day, hour, minute)` values (e.g. `new Date(2026, 10, 28, 23, 30)`) — **never** ISO-Z
  strings, which shift days in non-UTC zones.
- **Component** — extend `ReservationFormDialog.test.tsx` using its existing `vi.hoisted` hook-mock pattern: add a
  `useEventsByVenue` mock asserting gated-off calls receive `undefined` arguments and gated-on calls receive
  `venueId`/`organizationId`; mock local time explicitly (`vi.setSystemTime(new Date(year, monthIndex, day, …))`) for
  default-selection cases. Cover preset default, closed-field name-only display, exact menu labels such as
  `Weekend Party — 28-11-2026`, malformed/missing-date options that render name only, clear → touched state → inline
  error + disabled `Create` + zero mutations, refetch after clear/explicit choice (no re-default), `reset()` on reopen
  re-applies the default, selected-event `CreateReservationInput.eventId` override, each §6.2 query-state helper text,
  `sm` row DOM (`MuiGrid-container` with Event before Reserved by), and same-behavior gated-off wait-list/table/edit/
  read-only cases. Firebase is never contacted — hooks and services stay mocked.
- **Page** — `ReservationsPage.test.tsx`: assert the dialog prop follows `isAddMode` (true on `/add`, false on edit) and
  that `selectedEventId` still scopes filter/data and is not the create submit source.
- **Coverage** — **≥90% lines/functions/branches/statements for every changed implementation file**:
  `src/modules/floorEditor/components/ReservationFormDialog.tsx`, `src/modules/floorEditor/utils/eventSelection.ts`, and
  `src/modules/reservations/pages/ReservationsPage.tsx`. The project-wide threshold is unchanged; this is a stricter
  feature-level gate.
- **Commands:** `npm test -- src/modules/floorEditor/__tests__/utils/eventSelection.test.ts src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx`;
  `npm run test:coverage -- <same paths>`; then `npm run lint && npm run typecheck:prod && npm test`.

## 11. Risks & mitigations

| Risk | Mitigation |
|------|------------|
| Shared dialog regressions across three pages | Default-false prop; no changes to other callers; keep existing tests green and add gated-off assertions. |
| Default arrives after dialog opens / race with user input | `setValue` only when `open`, untouched, and empty; touched state protects deliberate clears and choices; create-reset on each open re-applies the default; `shouldValidate` keeps `isValid` accurate. |
| MUI `values` prop + RHF resolver changes on edit | Memoize the schema/resolver on `isEventSelectionEnabled`, include `eventId` in both defaults and edit values, keep `mode: 'onChange'`. |
| Date/timezone drift | Full calendar-date validation plus zero-padded local date-key string comparison; no ISO conversion or `Date` arithmetic; pure helper takes local `now` for deterministic tests. |
| Cross-module boundary violation | Build the select from MUI already imported in the dialog; helper lives in `floorEditor/utils`. |
| Duplicate event fetch | Reuse shared `useEventsByVenue` and its `eventKeys.byVenue` cache; no new query key or polling. |
| Mobile crowding in `maxWidth='xs'` dialog | `xs: 12` stacking, 12px `spacing`, `size='small'`, menu max-height 220; manual smoke at 360/768/1440px. |

## 12. Rollout / verification commands

Implementation task verification (from repo root, **no commit and no push**):

```bash
npm run lint
npm run typecheck:prod
npm test -- src/modules/floorEditor/__tests__/utils/eventSelection.test.ts \
  src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx \
  src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx
npm run test:coverage -- src/modules/floorEditor/__tests__/utils/eventSelection.test.ts \
  src/modules/floorEditor/__tests__/components/ReservationFormDialog.test.tsx \
  src/modules/reservations/__tests__/pages/ReservationsPage.test.tsx
npm test
npm run docs:drift
```

Manual smoke: open `/operations/reservations/add` at 360px, 768px, and 1440px; verify the Event default, name-only closed
field, `Name — DD-MM-YYYY` menu labels (name only for malformed/missing dates), clearing/validation, and that the created
reservation's `eventId` matches the choice. Then run `git status --short` and the mandatory `syncing-docs-to-diff` gate on
the implementation diff (`CLEARED` required before handoff).

## 13. Outstanding questions

NONE — all design questions were answered during brainstorming and user review.
