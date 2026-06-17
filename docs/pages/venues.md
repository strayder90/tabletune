# Page: Venues

## Purpose

Venue selection hub. After login, authenticated users land here to pick which venue they want to manage. Enforces multi-tenant isolation — all subsequent operations are scoped to the selected venue.

**Route configuration:** `src/modules/routes.tsx:31-33`

## Route

- **URL:** `/venues`
- **Guard:** `AuthorizationGuard` — redirects to `/` if not authenticated
- **State:** Mounted after `authInitialized === true` and `isAuthenticated === true`

## User

Club owners (1–4 venues) who need to select which venue to operate. Staff assigned to a single venue may still pass through this page (future role enforcement).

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

### Page Header (`VenuesHeader`)
- **Left:** "Venues" title + subtitle showing count (e.g., "You have 2 venues")
- **Right:** "+ Add Venue" button (placeholder — venue creation is not yet implemented)

### Desktop: Venue Table (`VenuesTable`)
- MUI `TableContainer` with `Paper` wrapper
- 4 columns: Venue Name, Type, Address (hidden on mobile), Created Date
- Address column hidden below `md` breakpoint via `display: {xs: 'none', md: 'table-cell'}`
- Hover effect on rows (`'&:hover': {bgcolor: 'backgroundSurfaceLight'}`)
- Clicking a row calls `onVenueClick(venue.id)` — selects venue and navigates to dashboard
- Created date formatted via `timestamp.toDate().toLocaleDateString()`

### Mobile: Venue Cards (`VenueCard`)
- Full-width MUI `Card` stacking vertically in a `Grid` container
- Each card shows:
  - `Apartment` icon in primary color
  - Venue name (h6, bold) + type (body2, secondary)
  - Address label + value (or "No address" fallback)
  - Created date label + formatted date
- "SELECT VENUE" button (full-width, contained, 44px min-height) — calls `onSelectClick(venue.id)`
- Cards shown below `md` breakpoint; hidden on desktop/tablet

### Empty State (`VenuesEmptyState`)
- Centered layout (60vh min-height)
- `LocationCity` icon (64–80px, secondary color)
- "No venue created yet" heading
- Subtext: "Create your first venue to start managing floor maps, tables, and reservations."
- "+ Add new Venue" CTA button (placeholder — venue creation not yet implemented)

### Loading State (`VenuesLoadingState`)
- Desktop: `Skeleton` text rows in `Table` (4 columns, matching table structure)
- Mobile: `Skeleton` rectangles in `Card` components (120px height)
- Default count: 3 skeletons per viewport
- Both skeletons rendered simultaneously (one hidden per breakpoint via `display`)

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
3. **Venue selection is transient:** `selectedVenueId` is NOT persisted in `redux-persist` — cleared on page refresh or logout
4. **Dashboard guard:** Accessing `/dashboard` without `selectedVenueId` redirects to `/venues`
5. **Logout clears venue:** `logoutThunk` dispatches `clearVenue()` to reset venue selection
6. **Query disabled without user:** `useVenuesByOwner` is disabled (`enabled: !!ownerId`) when user is `null`/`undefined`
7. **Venue creation is future:** The "+ Add Venue" and "+ Add new Venue" buttons are placeholders — no creation flow exists yet

## Edge Cases

- **Loading:** `VenuesLoadingState` renders 3 skeleton rows (desktop) or 3 skeleton cards (mobile); both visible simultaneously per breakpoint
- **Empty (no venues):** `VenuesEmptyState` with CTA button; navigates to venue creation (future)
- **Error (Firestore):** `VenuesErrorState` with retry (reloads page) and optional back button
- **Error (null error object):** Falls back to "Unable to fetch venue data. Please try again."
- **Auth — not authenticated:** `AuthorizationGuard` shows nothing until `authInitialized`, then redirects to `/`
- **Auth — user null:** `useVenuesQuery` returns `undefined` venues; query stays disabled
- **Direct `/dashboard` access without venue:** `DashboardGuard` redirects to `/venues`
- **Venue creation click:** No-op (TODO placeholder) — feature not yet implemented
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

| Type       | File                            | Purpose                                        |
|------------|---------------------------------|------------------------------------------------|
| Page       | `VenuesPage.tsx`                | Route-level component, state orchestration     |
| Components | `VenuesHeader.tsx`              | Page title, venue count, add button            |
| Components | `VenuesTable.tsx`               | Desktop venue list table                       |
| Components | `VenueCard.tsx`                 | Mobile venue selection card                    |
| Components | `VenuesEmptyState.tsx`          | No-venues placeholder                          |
| Components | `VenuesLoadingState.tsx`        | Skeleton loaders (table + cards)               |
| Components | `VenuesErrorState.tsx`          | Error display with retry/back                  |
| Hooks      | `useVenuesQuery.ts`             | Fetches venues for current user                |
| Hooks      | `useSelectVenue.ts`             | Selects venue + navigates to dashboard         |
| Hooks      | `src/hooks/venues.hooks.ts`     | Shared TanStack Query hooks (useVenuesByOwner) |
| Services   | `src/services/venues.ts`        | Firestore CRUD for venues collection           |
| Types      | `types.ts`                      | Component props, hook return types             |
| Types      | `src/types/firestore.ts`        | `Venue` type definition                        |
| Redux      | `src/redux/venue/VenueSlice.ts` | `selectVenue`, `clearVenue` actions + reducer  |
| Redux      | `src/redux/venue/venueSelectors.ts` | `selectSelectedVenueId` selector           |
| Redux      | `src/redux/rootReducer.ts`      | `venue` slice registered (not persisted)       |
