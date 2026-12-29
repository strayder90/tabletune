---
name: permissions
description: Table Tune auth, guards, roles and Firestore security rules. Use when adding a route or gated control, changing roles, capabilities or login, editing firestore.rules, or debugging "No access", permission-denied or redirect loops.
---

# Permissions, guards and rules

`firestore.rules` is the security boundary; the UI only mirrors it. The app must never offer an action the rules refuse.

## Model

- `users.role`: `super_admin | venue_owner | manager | hostess | staff`. The first two bypass role checks in the app.
- Others get a role document through `users.roleId`, owned by their organisation, holding:
  - CRUD masks per resource (`venues`, `floors`, `tables`, `events`, `reservations`, `schedule`, `staff`): READ 1, CREATE 2,
    UPDATE 4, DELETE 8
  - capability flags: `dashboard.view`, `activityLogs.view`, `floorPreview.view`, `analytics.view`, `roles.manage`
- Write bits are enforced in the rules. READ bits and capabilities are enforced **in the app only**; reads in the rules
  are organisation-scoped. Don't describe a READ gate as data protection.

## Gate things

| What | How |
|---|---|
| Route | `<PermissionGuard resource='events' action={CREATE}>` or `capability='…'` in `routes.tsx` |
| Control | `<Can resource='events' action={…}>`, or `usePermissionGate().can(…)` when a wrapper doesn't fit |
| Navigation entry | its `gate` in `NavigationDrawer` |

- Never compare roles by hand. Unauthorised controls are **hidden**, not disabled.
- Gates **fail closed**: a missing, dangling or other-organisation role denies.
- Wait for `isReady` before trusting `can`. `isError` means a read failed: offer `retry`, don't say "no access".
- `PermissionGuard` shows an inline "No access" state instead of redirecting, which avoids loops.

## Routes and login

- Routes exist only in `src/modules/routes.tsx`. Guard order: `AuthorizationGuard` → `OnboardingGuard` or
  `DashboardGuard` → `PermissionGuard`. `/onboarding` stays ungated, or a new owner is locked out.
- Check `authInitialized` before `isAuthenticated`. Read auth from Redux selectors, never `localStorage`.
- One Firebase auth listener, in `startSession` (`src/session.ts`). The saved sign-in hint only chooses what to load; it never opens a page.
- Other state that decides a redirect must be persisted and settled.
- Account changes (password, email) go through `src/hooks/account.hooks.ts`.

## Changing the rules

1. Ask the user before loosening anything.
2. Keep the pattern: authenticated, same organisation, then `can('resource', bit)`. The root match denies everything.
3. A person can't change their own `role`, `roleId`, `organizationId` or `venueIds`, and nobody can create a
   `super_admin` from the app.
4. A list query must itself carry the filter that the rule checks.
5. Add allow **and** deny cases to `scripts/rules-tests/`: other organisation, missing bit, missing role document.
   Run `npm run test:rules` (needs Java 21 or later).
6. Keep the UI gate and the rule in step, and update `.ai/architecture/permissions-matrix.md` and
   `docs/pages/permissions.md`. Never deploy: the user does.

## Tests

Use `createPermissionGate`, `createDenyAllGate` or `createRoleGate` from `@/testing/permissionGate`. Cover denied, still
resolving and failed read, not only allowed. Past mistakes: search `.ai/memory/lessons/permissions-routing.md`.
