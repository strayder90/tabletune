# Routing

> Last verified: 2026-11-21 (docs↔code audit — the frozen 2026-10-18 route snapshot was replaced by a canonical-table pointer)

## Overview

Uses React Router DOM 7 with `useRoutes()` via the `RoutesConfig` array in `src/modules/routes.tsx`. Routes are split
into a public login group and protected groups; the catch-all redirects unknown paths to `/`.

**This guide is intentionally concise.** The verified, canonical route table — every path, page, and guard — is
[Documentation Index → Routes](../index.md#routes). The source of truth is `src/modules/routes.tsx`; do not duplicate
the full table here.

## Guard Order

Guard nesting is deliberate and must stay in this order (see the header comment in `routes.tsx`):

1. **`AuthorizationGuard`** — is anybody signed in? Uninitialized → renders `null`; unauthenticated → redirect to `/`.
2. **`OnboardingGuard` / `DashboardGuard`** — does this account belong on this side of the app?
   - `OnboardingGuard` is a pathless group around `/venues` only (`/onboarding` sits outside it to avoid a loop).
   - `DashboardGuard` wraps the dashboard subtree.
   - Both first settle the Firestore profile read, bypass org-assigned staff (`manager` / `hostess` / `staff` via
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

- `DashboardLayout` provides `DrawerContext` + `DashboardViewContext` and renders `<Outlet />` with `NavigationDrawer`
  and `MobileBottomNav`. Dashboard routes nest as `AuthorizationGuard → DashboardGuard → PermissionGuard`.
- The `DashboardLayout` **index** route redirects to `/operations/events` and lives *inside* the `events` READ
  `PermissionGuard`, so a user without that bit lands on "No access" instead of bouncing.
- `/onboarding` is deliberately ungated — gating the entry ladder would deadlock a partially onboarded owner.
- `/floor-maps*` sits **outside** `DashboardGuard` (a first-time owner still needs to build a floor map).
- `/admin/settings{,/account,/security,/general}` are ungated siblings inside `DashboardGuard → DashboardLayout`
  (self-service); `/admin/venue` replace-redirects to `/admin/settings`.
- Dialog URLs are sibling routes under their `PermissionGuard` groups (e.g. the event-floor
  `operations/events/:eventId/floors/:floorId/tables/:tableId/{add,details,edit}` routes), not in-page state.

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
- Do NOT use `React.lazy()` for code splitting — not yet needed at MVP stage
