# Page: Venues

> Last verified: 2026-08-23

## Purpose

Venue selection hub. After login, authenticated users land here to pick which venue they want to manage. Enforces
multi-tenant isolation — all subsequent operations are scoped to the selected venue.

**Route configuration:** `src/modules/routes.tsx:31-33`

## Route

- **URL:** `/venues`
- **Guard:** `AuthorizationGuard` — redirects to `/` if not authenticated
- **State:** Mounted after `authInitialized === true` and `isAuthenticated === true`

## User

Club owners (1–4 venues) who need to select which venue to operate. Staff assigned to a single venue may still pass
through this page (future role enforcement).

## Data Flow

### Inputs

- **Firestore query:** `venues` collection filtered by `ownerId` (current user's `uid`)
- **TanStack Query hook:** `useVenuesByOwner(ownerId)` in `src/hooks/venues.hooks.ts`
- **Redux selector:** `selectUser` — provides `user.uid` for the owner query

### Outputs

- **Redux action:** `selectVenue(id)` — sets `selectedVenueId` in venue slice
- **Navigation:** `navigate('/dashboard', {replace: true})` after venue selection
- **Navigation:** `window.location.reload()` on retry (error state)

### Dependencies

- `useVenuesQuery` — module-level hook wrapping `useVenuesByOwner`
- `useSelectVenue` — dispatches `selectVenue` + navigates to dashboard
- `Venue` — Firestore type with `id`, `name`, `type`, `address`, `ownerId`, `createdAt`, `updatedAt`

## UI Sections

Page shell uses the shared components from `@modules/app/components`: `PageShell` (height fallback pair) →
`VenuesHeader` → `PageScrollArea withNavReserve={false}` (no bottom nav on `/venues`, so no `MOBILE_NAV_LIFT`
reserve).

### Page Header (`VenuesHeader`)

Rendered via the shared `PageHeader` component (`@modules/app/components/PageHeader`) using its `title`, `helper`,
and `tools` props — no `onBack` is passed.

- **Left:** "Venues" title (`h4`, `fontWeight=700`, `fontSize: {xs: '1.35rem', md: '1.75rem'}`) standing alone — no
  back arrow on any breakpoint (`/venues` is the post-login landing page with no parent route to return to)
- **Helper text:** "{n} venue(s) — select one to manage" — `body1`, `rgba(255, 255, 255, 0.25)`
- **Header rhythm (from PageHeader):** title mb 5px → helper mb 5px → divider mb 10px (canonical list-page pattern); divider below helper
- **Below divider (`tools` prop):** right-aligned tools row with "+ Add Venue" button — gradient contained, opens `CreateVenueDialog`

### Desktop: Venue Table (`VenuesTable`)

- MUI `TableContainer` with `Paper` wrapper
- 4 columns: Venue Name, Type, Address (hidden on mobile), Created Date
- Address column hidden below `md` breakpoint via `display: {xs: 'none', md: 'table-cell'}`
- Hover effect on rows (`'&:hover': {bgcolor: 'backgroundSurfaceLight'}`)
- Clicking a row calls `onVenueClick(venue.id)` — selects venue and navigates to dashboard
- Created date formatted via `formatDateTime` from `@utils/date-utils` (e.g. "Aug 19, 2026 - 14:08")

### Mobile: Venue Cards (`VenueCard`)

- Full-width MUI `Card` stacking vertically in a `Grid` container (`size={{xs: 12}}`)
- Premium styling: resting shadow `0 8px 24px rgba(0, 0, 0, 0.28)` with deepened hover shadow + slight scale-up
  (`scale(1.015)`); 2px top gradient accent edge via `::after` (`#5B8CFF → #7C5CFC`)
- Each card shows:
    - Header row: `Apartment` icon in gradient-tinted box, venue name (h6, bold), type chip (color-coded by venue
      type, capitalized), chevron-right affordance
    - Details rows: address, created date, updated date (shown only when it differs from created date),
      Active/Inactive status with pulsing green / static red dot
    - `Divider` between the status details section and the action button row (`my: 2.5`,
      `borderColor: rgba(255, 255, 255, 0.06)`)
    - "Choose Venue" button (gradient contained, full-width, 44px min-height) — calls `onSelectClick(venue.id)`
    - Optional edit `IconButton` (44px, outlined, tooltip "Edit venue") when `onEditVenue` is provided
- Tapping anywhere on the card also selects the venue
- Cards shown below `md` breakpoint (mobile); the table renders on `md` and up

### Onboarding State (`VenuesOnboarding`)

Shown while onboarding is incomplete (`selectIsOnboardingComplete` false — any of the 4 steps outstanding). Premium
SaaS-style welcome screen: full-width dark atmospheric backdrop (radial primary/secondary glows, two large rings,
scattered beige/gold particles — all decorative layers wrapped in one `aria-hidden`, pointer-events-none overlay) with
content in a `Container maxWidth='lg'` (section min-height 70vh).

**Structure:**

- Badge pill above the heading: "🎉 Let's get your venue ready!" (glass background, primary border, beige text)
- "Welcome to TableTune!" heading (`h1`, `fontWeight=700`, centered, responsive 2rem → 3.5rem) with gradient text clip
  on "TableTune!"
- Dynamic subtitle: "Complete steps to start managing reservations" (0 steps done) or "Great start! Keep going to
  finish setting up your venue." (1+ steps done)
- Progress block (centered, max-width 640px):
    - Pill "{n} of 4 steps completed"
    - Custom progress bar replacing MUI LinearProgress — plain Box with `role='progressbar'` (`aria-valuemin=0`,
      `aria-valuemax=4`, `aria-valuenow=n`, aria-label "Onboarding progress"); gradient fill animates width to
      `completedCount / 4 * 100%`; width transition disabled under `prefers-reduced-motion: reduce`
    - Helper line under the bar: "Continue with the remaining steps to unlock full venue management." (1–3 steps),
      "All set! Your venue is ready to go." (4 of 4); hidden at 0
- 4 step cards in a `Grid container spacing={{xs: 2, md: 3}}`
- Tip panel below the cards (see below)

**Step cards (`VenuesOnboardingStep`):**

- `size={{xs: 12, sm: 6, md: 3}}` — single column mobile, 2x2 grid tablet, one horizontal row desktop
- **State priority:** `isCompleted > isActive > locked`; first non-completed step is the active one
- **Completed (green):** success-tinted bg (`alpha(success.main, 0.05)`), soft green glow border + outer glow shadow,
  solid green "Done" chip, green `CheckCircle` circle icon, green drop-shadow on the icon tile; card body is inert
  (no click/hover/transform) but shows a green per-step footer action when applicable — card 1 "View Venue" via
  optional `onViewVenue`, card 2 "View Floor" via optional `onViewFloor` (green `contained` buttons with arrow
  end-icon), card 3 a non-clickable green "Completed" pill, card 4 the same "Completed" pill beside a quiet
  text-style "Skip for now" exit hatch (flex row, gap 1)
- **Available (active step):** per-step accent — step 1 blue (primary), step 2 purple (secondary), step 3 cyan (info),
  step 4 gold/beige; accent-tinted "STEP {n}" chip; whole card clickable (`role='button'`, `tabIndex=0`,
  focus-visible outline, Enter/Space activation target-guarded so the inner button click does not double-fire, hover
  lift `translateY(-3px)` + accent shadow, disabled under reduced-motion); footer action is a single "Start step"
  button (contained, arrow end-icon) for steps 1–3, while step 4 renders a two-button GROUP in a flex row —
  gradient "Start step" CTA + text-style "Skip for now"
- **Locked:** default bg, `divider` border, muted "STEP {n}" chip (`action.disabledBackground`), small `Lock` icon
  top-right, muted `text.disabled` color, `aria-disabled=true`
- **Color rule:** green ONLY ever means completed — never available or locked
- Each card: `height: 100%`, flex column layout, `p: {xs: 2.5, md: 3}`, crisp card radius (sx multiplier `borderRadius: 1` = 8px via theme shape radius),
  subtle white gradient sheen overlay

**Actions (wired in `VenuesPage`):**

| Step                          | Trigger                                                                                 |
|-------------------------------|------------------------------------------------------------------------------------------|
| 1 — Create your first Venue   | Opens `CreateVenueDialog`; successful creation dispatches `completeStep(1)`             |
| 2 — Design your floor layout  | Opens the same `CreateFloorMapDialog` as `/floor-maps` "Add Floor"; the onboarding floor is created as the venue's ACTIVE floor map (`activeMap: true`), so it appears in the event scheduler's floor selector; successful floor creation dispatches `completeStep(2)` |
| 3 — Add your team members     | Opens `CreateStaffDialog`; successful creation dispatches `completeStep(3)`             |
| 4 — Schedule your first event | Card body / "Start step" opens `EventFormDialog` (create mode) scoped to the first venue A-Z via the dialog's optional `venueId` prop (overrides its `useActiveVenue` lookup, which is empty on this page); successful event creation dispatches `completeStep(4)` — NO redirect |
| 4 — "Skip for now"            | Dispatches `completeStep(4)` + navigates to `/venues`                                   |

**Completed cards — per-step action buttons:**

Each completed (green) card renders at most ONE success-colored footer action, chosen by step number (wired buttons
render only when the corresponding optional prop is provided; without it the card renders no button) — card 4
additionally keeps its quiet "Skip for now" text button beside the pill:

| Completed step | Action        | Wiring |
|----------------|---------------|--------|
| 1              | "View Venue"  | `onViewVenue` → reopens `CreateVenueDialog` in edit mode with the first venue A-Z (`openEditDialog(sortedVenues[0])`) — full edit capability including delete; create-mode fallback when no venue exists |
| 2              | "View Floor"  | `onViewFloor` → opens `CreateFloorMapDialog` prefilled with the venue's floor (`floorMap={activeFloorMap}`) and submits through `useUpdateFloorMap`; falls back to CREATE mode when no floor document exists — legacy users may have persisted `completedSteps` containing 2 without any floor (old behavior completed the step on click), and the create path still dispatches `completeStep(2)` (dedupe-safe in the reducer) |
| 3              | "Completed"   | non-clickable pill — disabled MUI Button with `CheckCircle` start-icon kept full-green via an `'&.Mui-disabled'` override (`bgcolor: success.main`, `color: success.contrastText`); no handler wired |
| 4              | "Completed" + "Skip for now" | same disabled success pill as card 3 inside a flex row with a text-style "Skip for now" button wired to optional `onSkipStep(4)` (`completeStep(4)` + navigate `/venues`) — the only route back to `/venues` after completion |

The card body itself stays inert when completed.

**Tip panel (below cards):**

- Purple lightbulb circle (secondary-tinted) beside "Tip: Add a Venue to unlock your Dashboard."
  and "You can always complete the remaining steps later - your progress is automatically saved."
- Gradient "Go to Venues" button (Business icon) → navigates `/venues`; `disabled` until step 1
  (first venue created) is completed — unlocks once `completedSteps` contains 1
- Clicking it ALSO dismisses the onboarding view for the current visit: `VenuesPage` keeps a session-scoped
  `onboardingDismissed` flag (`onGoToVenues` prop), so the normal venues table renders even with steps pending.
  Session-scoped only — refreshing or returning to the route before all 4 steps complete re-shows onboarding.
  Completing all steps remains the permanent path past onboarding.

**Step state is tracked in Redux (`VenueSlice.completedSteps`):**

- `completedSteps: number[]` — persisted via `redux-persist` (whitelist)
- `completeStep(n)` action pushes step to array (no duplicates)
- `setHasVenues(true)` auto-completes all 4 steps for existing venue owners (migration)
- `selectIsOnboardingComplete` is true when `completedSteps.length >= 4`
- The first non-completed step is the active (clickable) step; steps after it are locked

**Components:**
| Component | Role |
|-----------|------|
| `VenuesOnboarding` | Container — Redux-connected, renders badge, heading, progress, step grid, tip panel |
| `VenuesOnboardingStep` | Individual step card — completed/active/locked state |

**Responsive behavior:**

- Mobile (<600px): 1 card per row (full-width)
- Tablet (600–1024px): 2 cards per row (2x2 grid)
- Desktop (>1024px): all 4 cards in a single horizontal row

### Loading State (`VenuesLoadingState`)

- **Non-empty (default):** Desktop skeleton table rows (4 columns), mobile skeleton cards
- **Empty (`isEmpty=true`):** Onboarding-style skeleton — 4 skeleton cards in responsive grid mimicking
  `VenuesOnboarding` layout
- Default count: 3 skeletons per viewport (non-empty mode)

### Error State (`VenuesErrorState`)

- Centered layout (60vh min-height)
- `Error` icon (48–64px, error color)
- "Error loading venues" heading
- Error message from Firestore or generic fallback
- "Retry" button (contained) — calls `window.location.reload()`
- "Go Back" button (outlined, optional) — navigates back

## Business Rules

1. **Post-login redirect:** Login (`/`) navigates to `/venues` (not `/dashboard`) on successful auth
2. **Multi-tenant isolation:** `selectedVenueId` in Redux scopes all subsequent dashboard/operations data
3. **Venue selection persists across refresh:** `selectedVenueId` IS persisted in `redux-persist` (whitelist in
   `venuePersistConfig`: `selectedVenueId`, `hasVenues`, `completedSteps`) — survives page refresh; cleared on logout
   via `clearVenue()`
4. **Dashboard guard:** Accessing `/dashboard` without `selectedVenueId` redirects to `/venues`
5. **Logout clears venue:** `logoutThunk` dispatches `clearVenue()` to reset venue selection
6. **Query disabled without user:** `useVenuesByOwner` is disabled (`enabled: !!ownerId`) when user is `null`/
   `undefined`
7. **Venue creation:** "+ Add Venue" opens `CreateVenueDialog` — saves to Firestore and dispatches `completeStep(1)`

## Edge Cases

- **Loading:** `VenuesLoadingState` renders 3 skeleton rows (desktop) or 3 skeleton cards (mobile); both visible
  simultaneously per breakpoint
- **Empty (no venues):** `VenuesOnboarding` shows 4-step onboarding card grid; clicking Step 1 opens venue creation
  dialog
- **Error (Firestore):** `VenuesErrorState` with retry (reloads page) and optional back button
- **Error (null error object):** Falls back to "Unable to fetch venue data. Please try again."
- **Auth — not authenticated:** `AuthorizationGuard` shows nothing until `authInitialized`, then redirects to `/`
- **Auth — user null:** `useVenuesQuery` returns `undefined` venues; query stays disabled
- **Direct `/dashboard` access without venue:** `DashboardGuard` redirects to `/venues`
- **Venue creation:** Creates Firestore doc, dispatches `completeStep(1)`, closes dialog, stays on onboarding page
- **`isSelecting` on VenueCard:** Prop wired but always `false` (no mutation in progress)

## Routing Flow

```
Login (/)
  → AuthorizationGuard (authenticated)
    → /venues (VenuesPage)
      → User selects venue
        → dispatch(selectVenue(id))
        → navigate('/dashboard', { replace: true })
          → AuthorizationGuard → DashboardGuard (checks selectedVenueId)
            → /dashboard renders
```

## Dependencies

| Type       | File                                | Purpose                                                                                          |
|------------|-------------------------------------|--------------------------------------------------------------------------------------------------|
| Page       | `VenuesPage.tsx`                    | Route-level component, state orchestration                                                       |
| Components | `VenuesHeader.tsx`                  | Page title, venue count, add button                                                              |
| Components | `VenuesTable.tsx`                   | Desktop venue list table                                                                         |
| Components | `VenueCard.tsx`                     | Mobile venue selection card                                                                      |
| Components | `VenuesOnboarding.tsx`              | Onboarding flow when no venues exist                                                             |
| Components | `VenuesOnboardingStep.tsx`          | Individual onboarding step card                                                                  |
| Components | `VenuesLoadingState.tsx`            | Skeleton loaders (table + cards)                                                                 |
| Components | `VenuesErrorState.tsx`              | Error display with retry/back                                                                    |
| Hooks      | `useVenuesQuery.ts`                 | Fetches venues for current user                                                                  |
| Hooks      | `useSelectVenue.ts`                 | Selects venue + navigates to dashboard                                                           |
| Hooks      | `src/hooks/venues.hooks.ts`         | Shared TanStack Query hooks (useVenuesByOwner)                                                   |
| Services   | `src/services/venues.ts`            | Firestore CRUD for venues collection                                                             |
| Types      | `types.ts`                          | Component props, hook return types                                                               |
| Types      | `src/types/firestore.ts`            | `Venue` type definition                                                                          |
| Redux      | `src/redux/venue/VenueSlice.ts`     | `selectVenue`, `clearVenue`, `setHasVenues`, `completeStep`, `setCompletedSteps`                 |
| Redux      | `src/redux/venue/venueSelectors.ts` | `selectSelectedVenueId`, `selectHasVenues`, `selectCompletedSteps`, `selectIsOnboardingComplete` |
| Redux      | `src/redux/rootReducer.ts`          | `venue` slice (persisted via `venuePersistConfig`)                                               |
