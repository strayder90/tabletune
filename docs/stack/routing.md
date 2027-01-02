# Routing

## Overview

Uses React Router DOM 7 with `useRoutes()` via the `RoutesConfig` array in `src/modules/routes.tsx`. Routes are split
into protected groups and public pages for [login and recovery](../pages/AuthorizationPage.md),
[email actions](../pages/AuthorizationPage.md#email-actions) and [installation](../pages/welcome.md).
The catch-all redirects unknown paths to `/`.

**This guide is intentionally concise.** The verified, canonical route table — every path, page, and guard — is
[Documentation Index → Routes](../index.md#routes). The source of truth is `src/modules/routes.tsx`; do not duplicate
the full table here.

## Guard Order

Guard nesting is deliberate and must stay in this order (see the header comment in `routes.tsx`):

1. **`AuthorizationGuard`** — is anybody signed in? Uninitialized → renders `null`; unauthenticated → redirect to `/`.
2. **`OnboardingGuard` / `DashboardGuard`** — does this account belong on this side of the app?
   - `OnboardingGuard` is a pathless group around `/venues` only (`/onboarding` sits outside it to avoid a loop).
   - `DashboardGuard` wraps the dashboard subtree.
   - Both share `VenueAccessGate`: they first settle the Firestore profile read, bypass org-assigned staff (`manager` / `hostess` / `staff` via
     `isStaffRole`), and render a retryable `ErrorState` on a failed read instead of an endless spinner. For owners they
     also run the venue-existence gate (`useOnboardingGate`: `hasVenues === null` → spinner / retryable error). See
     [Authentication Flow → Route Guard Flow](auth-flow.md#route-guard-flow).
3. **`PermissionGuard`** — is this account allowed to do this? Resolves through `usePermissionGate` and fails closed.

### The `any` OR gate

`PermissionGuard` accepts either one `resource` + `action`, or one `capability`, or an `any` array of those expressions.
`any` is an **OR**: the route renders when *any* entry is satisfied. Mixing `any` with a single gate is misuse and
renders nothing (fail-closed, plus a DEV console error). The mechanism is **retained as a generic primitive** but has
**no current production consumer** (`/venues` was the only one; `venues.switch` was retired 2026-12-12 and `/venues` is
now gated on `venues` READ only). Nested create/edit `PermissionGuard`s still re-assert finer bits where used.
`/admin/roles` additionally narrows by `roles={['manager']}` so the app stays at least as strict as the rules' role enum.

### No-access handling

**No route passes `redirectTo` to `PermissionGuard`** anywhere in the tree: the prop exists, but every candidate bounce
target is itself gated, so a redirect would loop. A denied route renders an inline "No access" `ErrorState` with a
**Go to dashboard** action (navigates to `/dashboard`, replace); a failed permission read renders a retryable error. `isReady` / `isError` / `retry` / `isBypass` come from `usePermissionGate`
([details](auth-flow.md#permissionguard--usepermissiongate)).

### Layout notes

- `preloadEntryPage` fetches the code of the first page while Firebase restores the session, at every address: for somebody who is signed in
  the page at that address (at `/` the dashboard), for a guest the login form and then the dashboard.
  The public paths `/welcome` and `/auth/action` preload their own pages regardless of the session.
  The guards still control mounting. Each mount keeps the same component even if the preload finishes during rendering
  (`utils/preloadable.tsx`). It brings its own loader and does without `lazy` and `Suspense`: after such a loader React waits 300 ms before
  it shows the page, even if the code came after 20.
- Once somebody is signed in and nothing has been loading for two seconds, `TabletuneRouter` starts `preloadOtherPages`. It fetches the menu and
  other pages one at a time during idle periods, starting with the bottom bar destinations and finishing with analytics. It pauses while a page
  loads data, so that it never competes with the bookings on a slow connection, and stops on sign-out or when the browser reports Data Saver, slow 2G, 2G or 3G. The floor editor and administration
  pages load when requested.
- `index.html` holds a loader that looks like `LoadingSpinner`. It is on the screen until React draws for the first time.
- `DashboardLayout` provides `DrawerContext` and renders `<Outlet />`. It calls `useActiveVenue` on mount so staff
  can resolve their active venue even when a guard shows **No access** and the menu stays closed.
  It mounts `NavigationDrawer` on first open and keeps it for the closing animation, and it draws `MobileBottomNav` for
  [all of its pages](../pages/navigation-drawer.md#context).
- The `DashboardLayout` **index** route redirects to `/operations/events` and lives *inside* the `events` READ
  `PermissionGuard`, so a user without that bit lands on "No access" instead of bouncing.
- `/administration*` uses `AdministrationGuard` (`super_admin` only) and sits outside `DashboardGuard`.
- `/onboarding` is deliberately ungated — gating the entry ladder would deadlock a partially onboarded owner.
- `/floor-maps*` sits **outside** `DashboardGuard` (a first-time owner still needs to build a floor map).
- `/admin/settings{,/account,/security,/general}` are ungated siblings inside `DashboardGuard → DashboardLayout`
  (self-service); `/admin/venue` replace-redirects to `/admin/settings`.
- Only the main owner can open `/pricing` (`PermissionGuard mainOwnerOnly`). `/admin/settings/pricing` and `/admin/settings/billing` redirect there.
- Dialog URLs are sibling routes under their `PermissionGuard` groups (e.g. the event-floor
  `operations/events/:eventId/floors/:floorId/tables/:tableId/{add,details,edit}` routes), not in-page state.

### Schedule, event and reservation guards

`/operations/schedule` uses the dashboard and reservations READ guards inside `DashboardLayout`. Its shared page header opens the navigation drawer on desktop and mobile and provides a back action to the reservations list.

`/operations/reservations/floor/:floorId` and its table action routes use the same guards and open the
selected venue's operational floor. The floor route without an ID remains available for the active floor.
The reservation schedule and restaurant floor routes use `ReservationScheduleGuard`. It waits for the selected venue and lets a venue with Day to day operations through at once. Any other venue also waits for its events and needs an active one. Restaurant floor links redirect to the schedule while an event is active. The reservation list resolves its mode from the same venue setting and event context.

Event and reservation direct routes additionally use centralized visibility guards. `EventVisibilityGuard` redirects every
role away from a `draft` event once the event was read (a failed read shows Retry instead), while `ReservationVisibilityGuard` resolves the linked event before admitting a reservation
route. These guards use the same centralized hook projection and do not change Firestore ACLs.

Reservations are guarded by **one shared pathless `ReservationVisibilityGuard`** inside the `reservations` READ
`PermissionGuard`, wrapping both `operations/reservations` (list) and
`operations/reservations/:reservationId/details` (modal). Sharing the element position keeps the `ReservationsPage`
instance — and its local event/status-card/search/page state — alive across list↔details. The guard is
**non-blocking**: pending or unresolved reads render `<Outlet/>`, and only a settled hidden decision redirects to the list
(`replace`). `/edit` and `/assign/:reservationId` keep their own guard nested inside the UPDATE `PermissionGuard`; that
layer is pre-existing, so list↔edit still remounts `ReservationsPage`. `EventVisibilityGuard` shows a
spinner until its event is known: the pages behind it can't show anything without it.

## Placeholder Pages

Future-phase features use `PlaceholderPage` which shows a phase badge and coming-soon message:
```typescript
<PlaceholderPage title="Table Management" phase="2" />
```

This keeps routes defined without building features before their phase. When implementing a new phase, replace the `PlaceholderPage` with the real component — as was done for `/admin/roles`, which now renders `PermissionsPage` instead of `<PlaceholderPage title='Permissions & Roles' phase='4' />`. The `PlaceholderPage` component still exists in `src/modules/dashboard/pages/` but is no longer referenced by `RoutesConfig`.

## How to Add a New Route

1. Import the page component
2. Add a route object inside the appropriate guard/layout's `children` array in `src/modules/routes.tsx`
3. If it needs auth, place it inside `AuthorizationGuard`; add the appropriate `PermissionGuard` for the data/action it exposes
4. Update the canonical table in [Documentation Index → Routes](../index.md#routes)
5. Create page documentation in `docs/pages/`

## Rules

- `Navigate` always uses `replace` to avoid polluting history
- The catch-all `*` route must always be last
- Route paths use `kebab-case`
- Route params use `camelCase` (e.g., `:eventId`)
- No route passes `redirectTo` to `PermissionGuard` — denied routes render the inline "No access" state with a "Go to dashboard" action
- Every page is a file of its own (`preloadable()`); guards and layouts are imported normally. `TabletuneRouter`
  holds the `AppErrorBoundary`, which shows a Reload button when a page crashes or its code cannot be loaded
