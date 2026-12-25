# Page: Venues Onboarding

> Last verified: 2026-11-27 (atomic, non-destructive owner bootstrap with explicit statuses)

## Purpose

First-run wizard for venue owners. Walks a new owner through the four setup steps — create a venue, design a floor
layout, add team members, schedule a first event — and routes them into the app once onboarding is complete. The
wizard used to render inside `VenuesPage`; it now has its own route, and `/venues` is the table-only selection hub.

**Route configuration:** `src/modules/routes.tsx:42-57`

## Route

| Property   | Value                                                            |
|------------|------------------------------------------------------------------|
| **URL**    | `/onboarding`                                                     |
| **Page**   | `VenuesOnboardingPage` (`src/modules/venues/pages/`)              |
| **Guard**  | `AuthorizationGuard` — redirects to `/` if not authenticated      |
| **Layout** | None (no `DashboardLayout`)                                       |
| **State**  | Mounted after `authInitialized === true && isAuthenticated === true` |

> `/onboarding` deliberately sits OUTSIDE the pathless `OnboardingGuard` group that wraps `/venues`
> (`routes.tsx:46-53`) — otherwise incomplete users would bounce between the two routes forever.

## Wizard Steps

Step state lives in Redux (`VenueSlice.completedSteps`, persisted via redux-persist whitelist). The first
non-completed step is the active (clickable) one; later steps are locked. `selectIsOnboardingComplete` is true when
`completedSteps.length >= 4`.

| Step                          | Trigger                                          | Dialog                                   | Completion                                                                 |
|-------------------------------|--------------------------------------------------|------------------------------------------|----------------------------------------------------------------------------|
| 1 — Create your first Venue   | Card body click → `onCreateClick`                | `CreateVenueDialog` (via `useVenueCrudDialogs`) | Create success dispatches `completeStep(1)` + the same idempotent owner bootstrap as `/venues` (existing profile is a no-op) |
| 2 — Design your floor layout  | "Start step" → `handleStepClick(2)` (no-op without a venue) | `CreateFloorMapDialog` (same dialog as `/floor-maps` "Add Floor") | Floor CREATE success dispatches `completeStep(2)`; the floor is created with `activeMap: true` so it appears in the event scheduler's floor selector. Edit path (`useUpdateFloorMap`) does NOT re-complete the step (dedupe-safe anyway) |
| 3 — Add your team members     | "Start step" → `handleStepClick(3)`               | `CreateStaffDialog` (staff module dialog) | Create success (`useCreateUserAccount` — Auth account + user doc at `users/<authUid>`) dispatches `completeStep(3)`; errors surface through the shared `ErrorDialog` |
| 4 — Schedule your first event | Card body / "Start step" → `handleStepClick(4)` (no-op without a venue) | `EventFormDialog` (create mode, scoped to first venue A-Z via its optional `venueId` prop) | Create success (`useCreateEvent`) dispatches `completeStep(4)` AND sets `isLeaving` — the whole page swaps to `<LoadingSpinner />` (no all-set flash) before the completion watcher handles the exit |
| 4 — "Skip for now"            | Text button on active or completed card 4 → `handleSkipStep(4)` | —                                        | Sets `isLeaving` (whole page swaps to `<LoadingSpinner />`) and force-completes the remaining steps via `setCompletedSteps([1, 2, 3, 4])` (NOT `completeStep(4)` — a NO-OP when step 4 is already completed); navigation is page-owned via the completion watcher |

**Completed card actions** (wired by the page): step 1 "View Venue" → reopens `CreateVenueDialog` in edit mode with the
first venue A-Z (create-mode fallback when none exists); step 2 "View Floor" → opens `CreateFloorMapDialog` prefilled
with the active floor map, edit mode submits through `useUpdateFloorMap`, falls back to CREATE mode when no floor doc
exists (legacy users may have persisted step 2 without a floor); steps 3/4 render non-clickable "Completed" pills.

### Completion watcher

While `/onboarding` is mounted, an effect watches `selectIsOnboardingComplete`; when it flips true (e.g. event created
at step 4), the page navigates to `/venues` with `{replace: true}`.

## Go to Venues (tip panel)

The tip panel below the step grid renders a gradient "Go to Venues" button (`Business` icon) with the copy
"Tip: Complete first two steps to unlock your Dashboard.":

- `disabled` until BOTH steps 1 AND 2 are completed (`completedSteps.includes(1) && completedSteps.includes(2)`
  in `VenuesOnboarding.tsx`) — creating only the venue is not enough
- Enabled click = **explicit skip**: the component only fires `onGoToVenues` (it no longer navigates itself); the page's
  handler dispatches `setCompletedSteps([1, 2, 3, 4])` (force-completing any remaining steps) and sets `isLeaving`,
  which swaps the whole page to a loader so no onboarding content (incl. the Tip card) flashes during the exit
- While leaving, the page early-returns `<LoadingSpinner />`; navigation is owned by the completion-watcher effect
  mentioned above, which routes to `/venues` with `{replace: true}`
- The force-complete is PERSISTED (`completedSteps` is in the redux-persist whitelist) — it survives refresh, so the
  `/venues` guard admits the user on every later visit

## Responsive Behavior

`VenuesOnboarding` switches layouts on `useMediaQuery(theme.breakpoints.down('sm'))` (`(max-width:599.95px)`).

### Mobile (<600px) — single-card wizard

Mobile renders ONE active-step card (the first incomplete step) instead of the four-card grid, followed by 4 progress
dots, then the shared tip card. The active card is keyed by the active step: when a step completes, the card remounts
with a 300ms enter animation (`onboardingStepEnter` keyframes, gated by `prefers-reduced-motion`) and smoothly
advances to the next step.

- Card slot + dots are centered as one wizard unit (`maxWidth: 420`, `mx: auto`); the tip card stays full width below
  it (its existing `mt: {xs: 2.5, md: 6}` — mobile tip compacted, desktop md:6 unchanged)
- The mobile step card renders a `compact` variant (`VenuesOnboardingStep` `compact` prop): padding `1.5`, gap `1`,
  icon container `48`px, icon `28`, title `1.15rem`, description `13` — desktop / non-compact cards are unaffected
- The mobile wizard wrapper stacks the card + dots vertically with `gap: 1.5` and `mt: {xs: 2.5}`; progress dots use
  fixed pixel geometry — base/pending dots `10`px, the current dot `16`px with a `16`px glow
  (`boxShadow: 0 0 16px alpha(primary, 0.5)`)
- Dots: `<ol aria-label="Onboarding step progress">` with 4 `<li>`s — completed = solid `success.main`, current
  (non-completed) = enlarged gradient-primary dot with glow, pending = outlined. Dots are non-interactive
  (`pointerEvents: 'none'`, no `tabIndex`/`role`/`onClick`). Labels: `Step N, completed|current step|upcoming`
- Active card actions reuse the same `buildActiveStepAction` builder as desktop — step 4 renders "Start step" +
  "Skip for now", earlier steps render a single "Start step"
- Card body activation matches desktop: step 1 → `onCreateClick`, steps 2/3 → `onStepClick(n)`, step 4 body →
  `onStepClick(4)` (START, never skip)

### Desktop (≥600px) — unchanged

The four-card Grid + tip layout is byte-identical to the pre-mobile wizard. Desktop `isActive && !isCompleted`
branches call the shared `buildActiveStepAction`; completed-card actions (View Venue / View Floor / Completed pill /
pill+Skip) stay inline.

### Mobile edge cases

- **All-complete** (`completedSteps` = `[1,2,3,4]`): no card renders; all 4 dots show completed with no
  `aria-current`; the tip panel + enabled "Go to Venues" remain — the existing "All set!" copy above covers it; no
  min-height placeholder is added
- **Out-of-order completion** (e.g. `[3]`): the first incomplete step is still the active card (step 1), while the
  dot for the completed later step renders completed
- **Step-4 skip on mobile**: "Skip for now" fires `onSkipStep(4)` exactly as on desktop
- **View Venue / View Floor intentionally absent on mobile**: the mobile wizard only ever shows the active card, so
  the completed-card actions never appear; the dialogs remain reachable through the desktop grid or via the venues
  flow

## Entry Routing (truth table)

Authenticated entry decisions gate on `useOnboardingGate` (`selectHasVenues` — `null` until the venues query
resolves). Both owner login paths converge on the same gate. **Org-assigned staff roles (`manager` / `hostess` /
`staff`, per `isStaffRole` in `@utils/roleUtils`) bypass the gate entirely:** their role resolves from the Firestore
profile (`useUser(uid)` — the Redux auth user holds only `{uid, email, name}`), and the guards/pages wait on that
profile (`undefined` → `<LoadingSpinner />`) before routing so staff never flash through onboarding while the role is
pending.

| Entry path                                   | Role / State                            | Landing                    |
|----------------------------------------------|-----------------------------------------|----------------------------|
| Authenticated user on `/` (post-login effect in `AuthorizationPage`) | staff role (profile resolved) | `/dashboard` (`replace`) — onboarding gate skipped entirely |
| Authenticated user on `/`                     | non-staff, `hasVenues === null` (venues query pending) | `<LoadingSpinner />` (keeps rendering until the redirect effect navigates and unmounts the component — no blank/logo-only frame) |
| Authenticated user on `/`                     | non-staff, `hasVenues === false`        | `/onboarding` (`replace`)  |
| Authenticated user on `/`                     | non-staff, `hasVenues === true`, 1 venue | `/dashboard` (`replace`) + venue auto-selected via `selectVenue` |
| Authenticated user on `/`                     | non-staff, `hasVenues === true`, >1 venue | `/venues` (`replace`)      |
| Dashboard subtree (`/dashboard`, `/operations/*`, `/admin/*`) | staff role | renders (`Outlet`) — admitted regardless of venue selection or onboarding state |
| Dashboard subtree                             | non-staff, `hasVenues === null`         | `<LoadingSpinner />` (guard renders outside `DashboardLayout`) |
| Dashboard subtree                             | non-staff, venue selected, onboarding complete | renders (`Outlet`)         |
| Dashboard subtree                             | non-staff, no venue, onboarding complete | `/venues` (`replace`)      |
| Dashboard subtree                             | non-staff, no venue, onboarding incomplete | `/onboarding` (`replace`, `state={{from}}`) |
| Direct URL to `/venues`                       | staff role                              | renders — `OnboardingGuard` admits staff instantly (they pick their active venue there via `venueIds`) |
| Direct URL to `/venues`                       | non-staff, `hasVenues === null`         | `<LoadingSpinner />` (`OnboardingGuard` gates before bouncing) |
| Direct URL to `/venues`                       | non-staff, onboarding incomplete        | `/onboarding` (`replace`, `state={{from}}`) — `OnboardingGuard` bounces back |

Query failure at the gate (`isError`) renders `ErrorState` with `onRetry={refetch}` in every gate consumer instead of
navigating — retry re-runs `useVenuesQuery` before any migration can fire.

Post-login mechanics: `useLoginActions.submitLogin` navigates to `location.state.from ?? '/dashboard'`; the venue gate
in `AuthorizationPage` (or the guards) then converges the landing to `/venues` or `/onboarding` — the race between the
submit navigation and the migration dispatch is absorbed by the `<LoadingSpinner />` render while `hasVenues === null`
at `/` (the spinner persists until the redirect effect navigates, so no onboarding flash and no blank/logo-only frame
occurs). Staff users bypass this convergence entirely: `AuthorizationPage` reads the profile role first and navigates
straight to `/dashboard` while the owner gate is still pending.

## Protection Model

- `selectIsOnboardingComplete` (`completedSteps.length >= 4`) is the single completion flag; it is Redux state
  persisted via redux-persist
- **Entry gate:** `useOnboardingGate` (authorization module) gates owner-flow authenticated entries —
  `selectHasVenues`, `null` until `useVenuesQuery` resolves. **Staff roles (`manager` / `hostess` / `staff`) are
  exempt**: `AuthorizationPage`, `DashboardGuard`, and `OnboardingGuard` check `isStaffRole(profile?.role)` (profile
  from `useUser(uid)`) before consulting the gate and short-circuit to their staff outcome. `hasVenues === null` renders
  a loading state for non-staff (guards and `AuthorizationPage`:
   `<LoadingSpinner />`, which persists until the redirect effect navigates — no blank/logo-only frame); the venues
   query's post-paint effect dispatches
  `setHasVenues`, which flips the gate to `true`/`false` and (for existing owners) auto-completes steps — the gate then
  admits the user with zero onboarding flash
- Consumers: `DashboardGuard`, `OnboardingGuard` (loading/error gate before any redirect), `AuthorizationPage` (authed
  user effect gate — renders `<LoadingSpinner />` while `hasVenues` is `null`, never routes to `/onboarding` on `null`)
- `/venues` is wrapped in a pathless `OnboardingGuard` group (`routes.tsx`): direct URL access while onboarding is
  incomplete redirects to `/onboarding` with `state={{from}}`
- Three ways to become complete: finish steps on `/onboarding` (each success dispatches `completeStep(n)`), the
  `setHasVenues(true)` migration — dispatched from `useVenuesQuery` when the venues query returns ≥1 venue, which
  auto-fills `[1, 2, 3, 4]` for pre-feature owners whose `completedSteps` are still empty — or clicking **Go to
  Venues** on the tip panel, which force-completes `[1, 2, 3, 4]` as an explicit skip
- Removing all venues (`setHasVenues(false)`) resets `completedSteps` to `[]`, returning the owner to the wizard
- There is no dismissal/opt-out state — finishing the steps (or the two shortcuts above) are the only ways onboarding
  completes

## Hooks Contracts

| Hook                   | Contract                                                                                                                                 |
|------------------------|------------------------------------------------------------------------------------------------------------------------------------------|
| `useVenueCrudDialogs`  | Owns create/edit venue dialog state + CRUD mutations. Shared by BOTH `/venues` and `/onboarding`. Create success → `completeStep(1)` + shared non-destructive owner bootstrap; update/delete close on success; failures surface via `submitError` with the dialog kept open. Returns `UseVenueCrudDialogsReturn` (defined in `venues/types.ts`) |
| `useEnsureOwnerDoc`    | Venue-gated trigger (rules need `getUserRole()`/`getUserOrgId()`). Fires when a signed-in user has ≥1 venue; locks only on `'present'`/`'create-attempted'`, so `'unresolved'` retries, and a uid switch re-arms it. Used by BOTH pages |
| `useEnsureOwnerUserDoc`| Shared module-local guard used by both pages and by venue creation. Returns `EnsureOwnerUserDocStatus`: `'present'` = strict no-op for an existing `AppUser`; `'unresolved'` = no write/no lock; `'create-attempted'` = dispatched once through `createUserIfAbsent`. Only `created === true` seeds default org roles and invalidates `roleKeys.all` |
| `useCreateUserIfAbsent`| Shared users hook wrapping the atomic service; returns a boolean mutation result and invalidates user caches only when a create actually happened |

## Loading / Error States

- Loading: `<LoadingSpinner />` — shared centered spinner (app-wide standard for content/page loading)
- Error: `VenuesErrorState` with Retry (refetch)

## Testing Summary

Suites covering this flow (test counts verified on disk, 2026-11-27):

| Suite                        | File                                                                  | Tests |
|------------------------------|-----------------------------------------------------------------------|-------|
| `VenuesOnboardingPage`       | `src/modules/venues/__tests__/pages/VenuesOnboardingPage.test.tsx`    | 33    |
| `useVenueCrudDialogs`        | `src/modules/venues/__tests__/hooks/useVenueCrudDialogs.test.ts`      | 16    |
| `useEnsureOwnerDoc`          | `src/modules/venues/__tests__/hooks/useEnsureOwnerDoc.test.ts`        | 7     |
| `useEnsureOwnerUserDoc`      | `src/modules/venues/__tests__/hooks/useEnsureOwnerUserDoc.test.ts`    | 16    |
| `VenuesOnboarding`           | `src/modules/venues/__tests__/components/VenuesOnboarding.test.tsx`   | 48    |
| `VenuesPage` (table-only)    | `src/modules/venues/__tests__/pages/VenuesPage.test.tsx`              | 25    |
| `OnboardingGuard`            | `src/modules/authorization/__tests__/components/OnboardingGuard.test.tsx` | 18 |
| `DashboardGuard`             | `src/modules/authorization/__tests__/components/DashboardGuard.test.tsx` | 15 |
| `AuthorizationPage`          | `src/modules/authorization/__tests__/pages/AuthorizationPage.test.tsx` | 25   |
| `useOnboardingGate`          | `src/modules/authorization/__tests__/hooks/useOnboardingGate.test.tsx` | 7   |

Full `src/modules/venues` suite inventory as of 2026-11-27 (15 files, 265 test cases); execution was not re-verified
in this docs-only sync.

## Business Rules

1. **Entry convergence:** every owner entry point lands on `/venues` (complete) or `/onboarding` (incomplete) — never
   straight to the dashboard; **org-assigned staff (`manager` / `hostess` / `staff`) land straight on `/dashboard`** and
   never see the wizard on login
2. **Completion is persisted:** `completedSteps` survives refresh (redux-persist whitelist); progress cannot be lost
   by reloading
3. **Step order enforced in UI:** first non-completed step is active; later steps locked; completed cards stay inert
   except their footer actions
4. **Dialogs are shared, not duplicated:** floor/staff/event dialogs come from the floors/staff/events modules;
   mutations run through the shared global hooks (`@/hooks/floorMaps.hooks`, `users.hooks`, `events.hooks`)
5. **Owner doc bootstrap is idempotent and non-destructive:** both pages and venue creation use the same shared guard;
   `'present'` is a strict no-op so custom first/last names survive logout/login, `'unresolved'` defers without a lock,
   and `'create-attempted'` dispatches the atomic create-if-absent write once. Default org roles and `roleKeys.all`
   invalidation happen only when that write reports `created === true`; a uid switch re-arms the trigger
6. **Roles and floors wait for the profile:** a new owner has none until the first venue exists, and the rules refuse both reads
   until then. A refused read would cover the page with the "Access denied" window

## Known Limitations

- **Client-side guards only:** onboarding state is redux-persisted client state; Firestore security rules remain the
  real enforcement boundary
- **Staff can still reach the wizard by URL:** `/onboarding` deliberately sits outside the `OnboardingGuard` group, so
  a staff member who types the URL renders the wizard; venue steps fail closed against the rules (only
  `venue_owner`/`super_admin` may create venues), and the owner-centric `setHasVenues(false)` dispatch has no routing
  effect on their dashboard. Not built — flagged for a future redirect

## Dependencies

| Type       | File                                              | Purpose                                                        |
|------------|---------------------------------------------------|----------------------------------------------------------------|
| Page       | `pages/VenuesOnboardingPage.tsx`                  | Route-level wizard orchestration                                |
| Components | `VenuesOnboarding.tsx`                            | Badge, heading, progress bar, step grid (desktop) / single-card wizard + dots (mobile), tip panel              |
| Components | `VenuesOnboardingStep.tsx`                        | Individual step card (completed/active/locked)                  |
| Components | `CreateVenueDialog.tsx`                           | Step 1 (+ View Venue edit mode)                                 |
| Component  | `@modules/staff/components/CreateStaffDialog`     | Step 3 (sanctioned cross-module import)                         |
| Component  | `@modules/floors/components/CreateFloorMapDialog` | Step 2 (+ View Floor) (sanctioned cross-module import)          |
| Component  | `@modules/events/components/EventFormDialog`      | Step 4 (sanctioned cross-module import)                         |
| Component  | `@modules/app/components/ErrorDialog`             | Staff creation failure surface                                  |
| Hooks      | `hooks/useVenueCrudDialogs.ts`                    | Venue dialog state machine (shared with `/venues`)              |
| Hooks      | `hooks/useEnsureOwnerDoc.ts`                      | Venue-gated owner bootstrap trigger; resolves/locks by status (shared with `/venues`) |
| Hooks      | `hooks/useEnsureOwnerUserDoc.ts`                  | Shared status-returning guard (both pages + venue create) over `createUserIfAbsent` |
| Hooks      | `hooks/useVenuesQuery.ts`                         | Venues query + `setHasVenues` migration dispatch                |
| Hooks      | `@/hooks/floorMaps.hooks.ts`                      | `useCreateFloorMap`, `useUpdateFloorMap`, `useFloorMapsByVenue` |
| Hooks      | `@/hooks/events.hooks.ts`                         | `useCreateEvent`                                                |
| Hooks      | `@/hooks/users.hooks.ts`                          | `useCreateUserAccount` (staff), `useUser` profile read, and `useCreateUserIfAbsent` for the atomic owner bootstrap |
| Redux      | `src/redux/venue/VenueSlice.ts`                   | `completeStep`, `setCompletedSteps`, `setHasVenues`             |
| Redux      | `src/redux/venue/venueSelectors.ts`               | `selectCompletedSteps`, `selectIsOnboardingComplete`            |
