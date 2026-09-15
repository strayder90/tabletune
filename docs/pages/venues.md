# Page: Venues

> Last verified: 2026-08-24

## Purpose

Venue selection hub. Authenticated owners who finished onboarding land here to pick which venue they want to manage.
Enforces multi-tenant isolation — all subsequent operations are scoped to the selected venue. The page is **table-only**:
the onboarding wizard that used to live here moved to the dedicated `/onboarding` route (see
[Onboarding](onboarding.md)).

**Route configuration:** `src/modules/routes.tsx:42-61`

## Route

- **URLs:** `/venues` (venue list) · `/venues/add` (create-venue dialog open) · `/venues/:venueId/edit` (edit-venue
  dialog open) — all three render `VenuesPage`, guarded by `AuthorizationGuard` + the pathless `OnboardingGuard` wrap
- **Guard:** `AuthorizationGuard` — redirects to `/` if not authenticated; then the venue-existence gate inside
  `OnboardingGuard` (`useOnboardingGate`) — while `hasVenues === null` it shows `LoadingSpinner` (or `ErrorState` +
  retry on first-run query failure), and once resolved, `OnboardingGuard` (pathless wrapper group) — redirects to
  `/onboarding` while `selectIsOnboardingComplete` is false
- **State:** Mounted after `authInitialized === true`, `isAuthenticated === true`, the venue-existence gate resolved
  (`hasVenues !== null`), and all four onboarding steps are complete (finished normally or force-completed via Go to
  Venues)

> Entry routing: fresh logins land here only when the venue-existence gate resolved (`hasVenues !== null` →
> spinner/ErrorState first) and `selectIsOnboardingComplete` is true; otherwise the login effect, `DashboardGuard`,
> and now the route-level `OnboardingGuard` all route to `/onboarding`. See [Onboarding](onboarding.md).

## User

Club owners (1–4 venues) who need to select which venue to operate. Staff assigned to a single venue may still pass
through this page (future role enforcement).

## Data Flow

### Inputs

- **Firestore query:** `venues` collection filtered by `ownerId` (current user's `uid`)
- **TanStack Query hook:** `useVenuesByOwner(ownerId)` in `src/hooks/venues.hooks.ts` (wrapped by module-level
  `useVenuesQuery`, which also dispatches the `setHasVenues` migration flag)
- **Redux selector:** `selectUser` — provides `user.uid` for the owner query

### Outputs

- **Redux action:** `selectVenue(id)` — sets `selectedVenueId` in venue slice
- **Navigation:** `navigate('/dashboard', {replace: true})` after venue selection (`useSelectVenue`)
- **Error retry:** `refetch()` from the query hook

### Dependencies

- `useVenueCrudDialogs` — create/edit/delete venue dialog state machine shared with `/onboarding`; its create-success
  path dispatches `completeStep(1)` and silently seeds the owner's Firestore user doc
- `useEnsureOwnerDoc` — one-shot owner-doc bootstrap (shared with `/onboarding`)
- `Venue` — Firestore type with `id`, `name`, `type`, `address`, `ownerId`, `createdAt`, `updatedAt`

## UI Sections

Page shell uses the shared components from `@modules/app/components`: `PageShell` (height fallback pair) →
`VenuesHeader` → `PageScrollArea withNavReserve={false}` (no bottom nav on `/venues`, so no `MOBILE_NAV_LIFT`
reserve).

### Page Header (`VenuesHeader`)

Rendered via the shared `PageHeader` component (`@modules/app/components/PageHeader`) using its `title`, `helper`,
and `tools` props — no `onBack` is passed.

- **Left:** "Venues" title (`h4`, `fontWeight=700`, `fontSize: {xs: '1.35rem', md: '1.75rem'}`) standing alone — no
  back arrow on any breakpoint (`/venues` is a post-login landing page with no parent route to return to)
- **Helper text:** "{n} venue(s) — select one to manage" — `body1`, `rgba(255, 255, 255, 0.25)`
- **Header rhythm (from PageHeader):** title mb 5px → helper mb 5px → divider mb 10px (canonical list-page pattern); divider below helper
- **Below divider (`tools` prop):** right-aligned tools row with "+ Add Venue" button — gradient contained, opens
  `CreateVenueDialog` through `useVenueCrudDialogs.openCreateDialog`

### Desktop: Venue Table (`VenuesTable`)

- MUI `TableContainer` with `Paper` wrapper
- Columns: Venue Name, Type, Address, Created Date (+ per-row edit action when `onEditVenue` provided)
- Hover effect on rows (`'&:hover': {bgcolor: 'backgroundSurfaceLight'}`)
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

- Single dialog instance driven by `useVenueCrudDialogs`: create mode ("+ Add Venue") and edit mode (table/card edit
  actions, with delete capability)
- Submitting while `isSubmittingVenue`/`isDeletingVenue` reflects mutation pending flags; failures surface through
  `submitError` with the dialog kept open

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
8. **Owner doc bootstrap:** `useEnsureOwnerDoc` writes the owner's user doc once per mount when ≥1 venue exists —
   required by security rules

## Edge Cases

- **Gate unresolved (`hasVenues === null`):** `LoadingSpinner` renders while `useOnboardingGate` resolves; on
  first-run query failure an `ErrorState` with retry (refetch) replaces the spinner — no infinite spinner
- **Loading:** `LoadingSpinner` renders centered CircularProgress (size 40)
- **Empty (no venues):** empty table shell — no onboarding copy on this page; new owners are routed to `/onboarding`
- **Error (Firestore):** `VenuesErrorState` with retry (refetch)
- **Error (null error object):** Falls back to "Unable to fetch venue data. Please try again."
- **Auth — not authenticated:** `AuthorizationGuard` shows nothing until `authInitialized`, then redirects to `/`
- **Auth — user null:** `useVenuesQuery` returns `undefined` venues; query stays disabled
- **Background refetch error:** `isError` with resolved `hasVenues` falls through to normal routing — the live page
  is never replaced by an error state
- **Direct URL access while onboarding incomplete:** `OnboardingGuard` (pathless wrapper around this route) redirects
  to `/onboarding` with `state={{from}}`; the venues table never renders for incomplete users
- **Mutation in progress:** `LinearProgress` replaces the list while submitting/deleting/refetching with data present

## Routing Flow

```
Login (/)
  → AuthorizationGuard (authenticated)
    → authed-user effect: complete ? /venues : /onboarding
      → OnboardingGuard (all four steps done — normal completion or Go-to-Venues skip)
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
| Hooks      | `useVenuesQuery.ts`                 | Fetches venues for current user (+ `setHasVenues` migration)                                      |
| Hooks      | `useSelectVenue.ts`                 | Selects venue + navigates to dashboard                                                           |
| Hooks      | `useVenueCrudDialogs.ts`            | Venue CRUD dialog state machine (shared with `/onboarding`)                                       |
| Hooks      | `useEnsureOwnerDoc.ts`              | Owner user-doc bootstrap (shared with `/onboarding`)                                              |
| Hooks      | `src/hooks/venues.hooks.ts`         | Shared TanStack Query hooks (useVenuesByOwner)                                                   |
| Services   | `src/services/venues.ts`            | Firestore CRUD for venues collection                                                             |
| Types      | `types.ts`                          | Component props, hook return types (`UseVenueCrudDialogsReturn`)                                  |
| Types      | `src/types/firestore.ts`            | `Venue` type definition                                                                          |
| Redux      | `src/redux/venue/VenueSlice.ts`     | `selectVenue`, `clearVenue`, `setHasVenues`, `completeStep`, `setCompletedSteps`                 |
| Redux      | `src/redux/venue/venueSelectors.ts` | `selectSelectedVenueId`, `selectHasVenues`, `selectCompletedSteps`, `selectIsOnboardingComplete` |
| Redux      | `src/redux/rootReducer.ts`          | `venue` slice (persisted via `venuePersistConfig`)                                               |

The onboarding wizard components (`VenuesOnboarding`, `VenuesOnboardingStep`) are documented in
[Onboarding](onboarding.md) — they render on `/onboarding`, not here.
