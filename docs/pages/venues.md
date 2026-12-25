# Page: Venues

## Purpose

Venue selection hub. Authenticated owners who finished onboarding land here to pick which venue they want to manage.
It also remains the active-venue selection surface for any role that is granted `venues` READ (e.g. a manager whose
role carries READ). Enforces multi-tenant isolation — all subsequent operations are scoped to the selected venue. The
page is **table-only**: the onboarding wizard that used to live here moved to the dedicated `/onboarding` route (see
[Onboarding](onboarding.md)).

**Route configuration:** `src/modules/routes.tsx`

The venue type dropdown offers Nightclub, Restaurant, Catering, Bar, and Lounge. Existing venues saved as Other retain that value until a different type is selected.

In the add and edit dialog, search the **Venue timezone** dropdown by city, IANA timezone, or supported country keywords. The dropdown excludes Asia, India, Pacific, Atlantic, Australia, Africa, Antarctica, and Arctic. An existing timezone from an excluded region remains saved until you choose another. Choose the venue's location so daylight saving changes follow its timezone. [Settings — General](settings-general.md) offers the same list. Open the **Configure working hours** panel to see the weekly editor. Each day can be opened or closed and can contain multiple time periods. Closing the panel keeps changes in the form.

**Day to day operations** appears below Active and defaults to off for new and existing venues. Turn it on to show Configure working hours. Switching it off preserves saved hours and unsaved hours edits. Save the venue to retain the setting.
The fields scroll between a fixed header and button row, by keyboard, touch or mouse. A failed save shows a banner under the
header.

## Route

- **URLs:** `/venues` (venue list) · `/venues/add` (create-venue dialog open) · `/venues/:venueId/edit` (edit-venue
  dialog open) — all three render `VenuesPage`, guarded by `AuthorizationGuard` + the pathless `OnboardingGuard` wrap
  + a `PermissionGuard` on the group
- **Guard:** `AuthorizationGuard` — redirects to `/` if not authenticated; then `OnboardingGuard` (pathless wrapper
  group) — org-assigned team members (manager / hostess / staff) render straight through to the outlet, everyone else
  runs the venue-existence gate (`useOnboardingGate`: `LoadingSpinner` while `hasVenues === null`, `ErrorState` +
  retry on first-run query failure) and is redirected to `/onboarding` while `selectIsOnboardingComplete` is false;
  finally `PermissionGuard` gates the group on `venues` READ
- **State:** Mounted after `authInitialized === true`, `isAuthenticated === true`, the venue-existence gate resolved
  (`hasVenues !== null`, or a team member, who skips it), and all four onboarding steps are complete (finished
  normally or force-completed via Go to Venues)

> Entry routing: fresh logins land here only when the venue-existence gate resolved (`hasVenues !== null` →
> spinner/ErrorState first) and `selectIsOnboardingComplete` is true; otherwise the login effect, `DashboardGuard`,
> and now the route-level `OnboardingGuard` all route to `/onboarding`. See [Onboarding](onboarding.md).

### Permissions (Phase 2 RBAC)

| Route                  | Requires        | Denied behavior                                   |
|------------------------|-----------------|--------------------------------------------------|
| `/venues`              | `venues` READ   | Inline "No access" state (no `redirectTo` — every candidate target is itself gated, so a redirect would loop) |
| `/venues/add`          | `venues` CREATE | Same, on the nested `PermissionGuard`             |
| `/venues/:venueId/edit`| `venues` UPDATE | Same, on the nested `PermissionGuard`             |

- **Single gate (2026-12-12):** `/venues` requires the `venues` READ bit only. The `venues.switch` capability was retired
  (no catalog/default/route/nav consumer; active-venue switching is a client-side selection on this page). The generic
  `PermissionGuard any` OR mechanism is used by the restaurant floor and assign-table routes.
- **Access impact (intended):** hostess/staff do not reach `/venues` by default (`venues: 0`). Manager reaches it via
  READ. `venue_owner` bypass is unchanged.
- **In-page controls:** the "Add Venue" button in `VenuesHeader` is wrapped in `Can resource='venues' action={CREATE}`;
  the per-row Edit affordance is omitted when `venues` UPDATE is absent and the dialog's Delete action when DELETE is
  absent. Controls are **hidden, not disabled** — a greyed-out "Add Venue" would still advertise an action the operator
  may never perform.
- **Server side:** `venues` create is mask-gated on the organization-scoped branch (`can('venues', 2)`) — the
  owner-bootstrap branch that creates a new org's first venue is deliberately untouched — update requires
  `can('venues', 4)` and delete requires `can('venues', 8)`, each on a venue the caller owns **or is assigned to**
  (`users.venueIds`). A team member can never change a venue's owner or organization.
- **Team members and venues:** no default role may create, update or delete venues; the owner can allow it per role (see
  [Permissions](permissions.md)). A venue created by a team member belongs to the owner and their organization
  (`createAssignedVenue`), and the same commit assigns it to its creator, who could not see it otherwise. The rules let
  someone add only a venue created in that commit to their own `venueIds`.
- **Deleting a venue deletes everything in it:** its events, saved event floors, floors, tables, reservations and table
  locks (`deleteVenueWithContents` in `src/services/cascadeDelete.ts`). The venue goes last, so after a lost connection
  deleting it again finishes the job. Guests, users and the activity log belong to the organization and stay; the venue
  is taken off the users who were assigned to it. Delete is offered only to someone who may also delete events, floors,
  tables and reservations (`canDeleteVenue`). For a team member the saved event floors and table locks stay behind,
  because the rules let only the owner delete those. If a team member loses the permission while the dialog is open, the
  contents can go before the venue itself is refused; the owner can then delete the rest.
- `/onboarding` remains **ungated** on purpose: gating it would deadlock a partially onboarded owner.
- Full enforcement story: [Phase 2 RBAC summary](../phase-2-rbac-summary.md).

## User

Club owners (1–4 venues) who need to select which venue to operate. Org-assigned team members (manager / hostess /
staff) also land here only when their role carries `venues` READ (to switch between venues in their user doc `venueIds`).
The shipped Hostess and Staff roles carry `venues: 0`, so the route stays closed to them and the "Venues" drawer entry
stays hidden unless the organization re-permissions the role (role enforcement is live, not future). Manager keeps READ
by default. The `venues.switch` capability was retired 2026-12-12; active-venue selection is a client-side action on
this page and needs no capability flag.

## Data Flow

### Inputs

- **Firestore query (owner):** `venues` collection filtered by `ownerId` (current user's `uid`)
- **Firestore query (team member):** `venues` collection resolved from the user document's `venueIds` by document id
- **TanStack Query hooks:** `useVenuesByOwner(ownerId)` / `useVenuesByIds(venueIds)` in `src/hooks/venues.hooks.ts`,
  selected by role inside the module-level `useVenuesQuery` (which also dispatches the `setHasVenues` migration flag).
  Both are mounted unconditionally and self-disable on a `null`/empty input, so hook order is stable while the profile
  read settles
- **Profile read:** `useUser(uid)` + `isStaffRole(profile.role)` decide which of the two queries is authoritative
- **Redux selector:** `selectUser` — provides `user.uid` for the owner query and the profile read

### Outputs

- **Redux action:** `selectVenue(id)` — sets `selectedVenueId` in venue slice
- **Navigation:** `navigate('/dashboard', {replace: true})` after venue selection (`useSelectVenue`)
- **Error retry:** `refetch()` from the query hook

### Dependencies

- `useVenueCrudDialogs` — create/edit/delete venue dialog state machine shared with `/onboarding`; its create-success
  path dispatches `completeStep(1)` and calls the same idempotent owner bootstrap as the page
- `useEnsureOwnerDoc` — venue-gated trigger for the shared owner bootstrap (shared with `/onboarding`); locks only on
  a resolved status and re-arms on a uid switch
- `useEnsureOwnerUserDoc` — module-local shared guard returning `'present'`, `'create-attempted'`, or `'unresolved'`;
  an existing profile is a strict no-op, while a missing doc is attempted once through `createUserIfAbsent`
- `Venue` — Firestore type with `id`, `name`, `type`, `address`, `ownerId`, `createdAt`, `updatedAt`

## UI Sections

Page shell uses [Shared Page Shell](../features/shared-page-shell.md): `PageShell` → `VenuesHeader` →
`PageScrollArea withNavReserve={false}` (no bottom nav on `/venues`, so no `MOBILE_NAV_LIFT` reserve).

### Page Header (`VenuesHeader`)

Rendered via the shared `PageHeader` component (`@modules/app/components/PageHeader`) using its `title`, `helper`,
and `tools` props — no `onBack` is passed.

- **Left:** "Venues" title (`h4`, `fontWeight=700`, `fontSize: {xs: '1.35rem', md: '1.75rem'}`) standing alone — no
  back arrow on any breakpoint (`/venues` is a post-login landing page with no parent route to return to)
- **Helper text:** "{n} venue(s) — select one to manage" — `body1`, `rgba(255, 255, 255, 0.25)`
- **Below divider (`tools` prop):** right-aligned tools row with "+ Add Venue" button — gradient contained, opens
  `CreateVenueDialog` through `useVenueCrudDialogs.openCreateDialog`

### Desktop: Venue Table (`VenuesTable`)

- Built on the shared `DataTable`, with the number of venues below it (`ListPagination`)
- Columns: Venue Name, Type, Address, Created at, Updated at ("—" when never changed), Status (Active / Inactive, also the
  colour of the row's left edge), then the edit button (when `onEditVenue` is provided and the venue may be edited) and an arrow
- Clicking a row calls `onVenueClick(venue.id)` — selects venue and navigates to dashboard
- Created date formatted via `formatDateTime` from `@utils/date-utils` (e.g. "Aug 19, 2026 - 14:08")
- Rendered at `md` and up (`display: {xs: 'none', md: 'block'}`)

### Mobile: Venue Cards (`VenueCard`)

- Full-width MUI `Card` stacking vertically in a `Grid` container (`size={{xs: 12}}`)
- Premium styling: resting shadow with deepened hover shadow + slight scale-up; gradient accent edge
- Each card shows venue name, type chip, address, created/updated dates, Active/Inactive status dot, and a
  full-width "Choose Venue" button (44px min-height); optional edit `IconButton` (tooltip "Edit venue") wired to
  `useVenueCrudDialogs.openEditDialog`
- Tapping anywhere on the card also selects the venue
- Cards shown below `md` breakpoint; the table renders on `md` and up

### Loading State (`LoadingSpinner`)

- Uses the shared `<LoadingSpinner />` component (centered flex Box + CircularProgress, no props) — app-wide standard
  for content/page loading

### Error State (`VenuesErrorState`)

- Centered layout, error icon, "Error loading venues" heading, message from Firestore or generic fallback
- "Retry" button (contained) — calls `refetch()`

### Dialog (`CreateVenueDialog`)

Built from the shared form parts in `src/modules/app/components/` (`FormDialog`, `FormField`, `FormSwitch`, `FloorCountField`,
`EntityFormActions`, `ConfirmDeleteDialog`).

**Floors** sets a default of one or two floors for new maps. Existing venues start with one unless configured.
Changing this preference leaves saved maps untouched. To add an upstairs layout, edit the [floor map](floor-maps.md).

- Single dialog instance driven by `useVenueCrudDialogs`: create mode ("+ Add Venue") and edit mode (table/card edit
  actions, with delete capability)
- Submitting while `isSubmittingVenue`/`isDeletingVenue` reflects mutation pending flags; failures surface through
  `submitError` with the dialog kept open
- **Create** and **Save** need a name, an address, a time zone and complete working hours. A name with characters that are not
  allowed is explained at the field after pressing the button

## Business Rules

1. **Entry routing:** login lands on `/venues` only when all four onboarding steps are complete; otherwise the
   authenticated-user effect sends the user to `/onboarding` (see [Onboarding](onboarding.md))
2. **Multi-tenant isolation:** `selectedVenueId` in Redux scopes all subsequent dashboard/operations data
3. **Venue selection persists across refresh:** `selectedVenueId` IS persisted in `redux-persist` (whitelist in
   `venuePersistConfig`: `selectedVenueId`, `hasVenues`, `completedSteps`) — survives page refresh; cleared on logout
   via `clearVenue()`
4. **Dashboard guard:** the venue-existence gate (`hasVenues === null` → spinner, or `ErrorState` + retry on
   first-run query failure) resolves before onboarding checks; while onboarding is incomplete, accessing ANY
   dashboard route redirects to `/onboarding` — a selected venue does NOT bypass the onboarding gate. Once
   onboarding is complete, a missing `selectedVenueId` redirects to `/venues` (branch order pinned by
   `DashboardGuard` tests)
5. **Logout clears venue:** `logoutThunk` dispatches `clearVenue()` to reset venue selection
6. **Query disabled without user:** `useVenuesByOwner` is disabled (`enabled: !!ownerId`) when user is `null`/
   `undefined`
7. **Venue creation:** "+ Add Venue" opens `CreateVenueDialog` — saves to Firestore and dispatches `completeStep(1)`
   (dedupe-safe; onboarding is always complete by the time this page renders, since `OnboardingGuard` admits only
   4/4-step users)
8. **Owner doc bootstrap is idempotent and non-destructive:** `useEnsureOwnerDoc` fires when a signed-in user has ≥1
   venue and delegates to `useEnsureOwnerUserDoc`, which returns `EnsureOwnerUserDocStatus`:
   `'present'` for a resolved existing profile (including Account names) = strict no-op — no create, no update, no role
   seed, no `updatedAt` stamp; `'unresolved'` for a failed/pending read = no write and no decision lock; and
   `'create-attempted'` when a resolved-absent doc is dispatched once to `createUserIfAbsent`. That transaction
   re-reads `users/{uid}`, enforces the uid-keyed owner payload `{organizationId: uid, firstName: 'Venue',
   lastName: 'Owner', email: user.email ?? '', role: 'venue_owner'}` with `uid` applied last, and writes only when the
   doc is still absent. Only `created === true` seeds default org roles and invalidates `roleKeys.all`; venue creation
   uses the same guard. `useEnsureOwnerDoc` locks only on `'present'`/`'create-attempted'`, and a uid switch re-arms it.
   Names overwritten by earlier bootstrap runs are not restored automatically — re-enter them once on
   [Account](settings-account.md).
9. **The list is role-aware, never owner-only:** "my venues" has two meanings. An org-assigned team member is bound
   to venues through `venueIds` and never owns one, so the owner-scoped query returns nothing for them; the list is
   therefore resolved from `venueIds` for those roles and from `ownerId` for an owner. A team member reaching an empty
   list is a permission/assignment problem, not an empty account.
10. **`venues.switch` retired (2026-12-12):** venue switching needs no capability flag. `/venues` is gated on `venues`
    READ; the list/selection behavior on this page is unchanged for roles that can reach it.

## Edge Cases

- **Gate unresolved (`hasVenues === null`):** `LoadingSpinner` renders while `useOnboardingGate` resolves; on
  first-run query failure an `ErrorState` with retry (refetch) replaces the spinner — no infinite spinner
- **Loading:** `LoadingSpinner` renders centered CircularProgress (size 40)
- **Empty (no venues):** empty table shell — no onboarding copy on this page; new owners are routed to `/onboarding`.
  For an org-assigned team member this also covers "assigned no venues yet" (`venueIds` empty)
- **Error (Firestore):** `VenuesErrorState` with retry (refetch)
- **Error (null error object):** Falls back to "Unable to fetch venue data. Please try again."
- **Auth — not authenticated:** `AuthorizationGuard` shows nothing until `authInitialized`, then redirects to `/`
- **Auth — user null:** `useVenuesQuery` returns `undefined` venues; both queries stay disabled
- **Team member without `venues` READ:** the group's `PermissionGuard` denies and renders the inline
  "No access" state — `OnboardingGuard` passes them through, so the denial comes from the permission gate alone
- **Background refetch error:** `isError` with resolved `hasVenues` falls through to normal routing — the live page
  is never replaced by an error state
- **Direct URL access while onboarding incomplete:** `OnboardingGuard` (pathless wrapper around this route) redirects
  to `/onboarding` with `state={{from}}`; the venues table never renders for incomplete users
- **Mutation in progress:** `LinearProgress` replaces the list while submitting or deleting; a background refresh keeps the loaded list

## Routing Flow

```
Login (/)
  → AuthorizationGuard (authenticated)
    → authed-user effect: complete ? /venues : /onboarding
      → OnboardingGuard (all four steps done — normal completion or Go-to-Venues skip;
         an org-assigned team member skips the onboarding check entirely)
        → PermissionGuard (venues READ)
          → /venues (VenuesPage, table-only)
            → User selects venue
              → dispatch(selectVenue(id))
              → navigate('/dashboard', { replace: true })
                → AuthorizationGuard → DashboardGuard (venue/onboarding checks)
                  → /dashboard renders
```

## Dependencies

| Type       | File                                | Purpose                                                                                          |
|------------|-------------------------------------|--------------------------------------------------------------------------------------------------|
| Page       | `VenuesPage.tsx`                    | Route-level component (~119 lines), state orchestration                                          |
| Components | `VenuesHeader.tsx`                  | Page title, venue count, add button                                                              |
| Components | `VenuesTable.tsx`                   | Desktop venue list table                                                                         |
| Components | `VenueCard.tsx`                     | Mobile venue selection card                                                                      |
| Components | `CreateVenueDialog.tsx`             | Create/edit venue dialog                                                                         |
| Components | `@appComponents/LoadingSpinner`     | Shared centered spinner (content/page loading)                                                    |
| Components | `VenuesErrorState.tsx`              | Error display with retry                                                                        |
| Hooks      | `useVenuesQuery.ts`                 | Role-aware venue fetch (owner-scoped vs `venueIds`) + `setHasVenues` migration                   |
| Hooks      | `useSelectVenue.ts`                 | Selects venue + navigates to dashboard                                                           |
| Hooks      | `useVenueCrudDialogs.ts`            | Venue CRUD dialog state machine (shared with `/onboarding`)                                       |
| Hooks      | `useEnsureOwnerDoc.ts`              | Venue-gated trigger for owner bootstrap (shared with `/onboarding`)                               |
| Hooks      | `useEnsureOwnerUserDoc.ts`          | Shared status-returning guard over atomic create-if-absent (both pages + venue create)            |
| Hooks      | `src/hooks/venues.hooks.ts`         | Shared TanStack Query hooks (`useVenuesByOwner`, `useVenuesByIds`)                               |
| Hooks      | `src/hooks/users.hooks.ts`          | `useUser` + `useCreateUserIfAbsent` (invalidates user caches only when a create happened)         |
| Services   | `src/services/venues.ts`            | Firestore CRUD for venues collection                                                             |
| Services   | `src/services/users.ts`             | `createUserIfAbsent` — transactional owner bootstrap, no write for an existing profile            |
| Types      | `types.ts`                          | Component props, `EnsureOwnerUserDocStatus` / `EnsureOwnerUserDocReturn`, `UseVenueCrudDialogsReturn` |
| Types      | `src/types/firestore.ts`            | `Venue` type definition                                                                          |
| Redux      | `src/redux/venue/VenueSlice.ts`     | `selectVenue`, `clearVenue`, `setHasVenues`, `completeStep`, `setCompletedSteps`                 |
| Redux      | `src/redux/venue/venueSelectors.ts` | `selectSelectedVenueId`, `selectHasVenues`, `selectCompletedSteps`, `selectIsOnboardingComplete` |
| Redux      | `src/redux/rootReducer.ts`          | `venue` slice (persisted via `venuePersistConfig`)                                               |

The onboarding wizard components (`VenuesOnboarding`, `VenuesOnboardingStep`) are documented in
[Onboarding](onboarding.md) — they render on `/onboarding`, not here.

Day to day operations turns on restaurant bookings next to events, during the working hours and in the timezone set here. The dashboard, Scheduler and Reservations then switch between the two by the clock: see [Which mode applies](restaurant-schedule.md#which-mode-applies). When disabled or missing on an older venue, reservations remain event-based.
