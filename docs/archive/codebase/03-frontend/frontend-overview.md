# Frontend Architecture

## Purpose
Answers what the client-side application is made of and how its layers fit together. Audience: developers and reviewers working on UI, state, routing, or forms.

## Overview
Table Tune is a React 19 + TypeScript single-page application built by Vite 8 and rendered with MUI 9. The client owns presentation, routing, client state, and Firestore access through a service and hook layer; there are no server-rendered pages.

| Layer | Primary location | Responsibility |
|---|---|---|
| Entry / routing | `src/main.tsx`, `src/modules/routes.tsx` | Bootstrap, providers, route table |
| Layouts / pages | `src/modules/*/layout`, `src/modules/*/pages` | Screen structure and guards |
| Components | `src/modules/*/components` | Reusable UI, shared app components |
| Hooks | `src/hooks/`, `src/modules/*/hooks` | TanStack Query wrappers, derived state |
| Services | `src/services/`, `src/modules/authorization/services` | Firestore and auth data access |

## Architecture
The entry chain is `src/main.tsx` → `src/App.tsx` → `src/TabletuneRouter.tsx`, which calls `useRoutes` over `RoutesConfig` in `src/modules/routes.tsx`. Providers nest from Redux outward to the router, with `AuthStateBootstrap` and `RoleSeedBootstrap` mounted as siblings under `BrowserRouter` before `PersistGate`, and `LocalizationProvider(AdapterDayjs)` inside `PersistGate`. Feature code lives under `src/modules/` and follows a one-way dependency direction: pages → components → hooks → services → utils. Redux holds only authentication and the selected venue; all Firestore data lives in TanStack Query under hierarchical query keys. Components and pages never import the Firebase SDK directly. "Live" views use 30-second polling rather than `onSnapshot`, and there is no route-level `React.lazy()`/Suspense.

## Implementation Details
The frontend is covered by child documents:

- [Application Entry Points](application-entry-points.md) — bootstrap sequence and provider stack.
- [Routing](routing.md) — route table, guard chain, redirects.
- [Layouts and Navigation](layouts-and-navigation.md) — shell, drawer, mobile navigation, gating.
- [Component Architecture](component-architecture.md) — module layout, shared components, boundaries.
- [State Management](state-management.md) — Redux slices versus TanStack Query cache.
- [Hooks](hooks.md) — query wrappers, mutation hooks, derived hooks.
- [Styling and Design System](styling-and-design-system.md) — MUI theme, SASS, responsive rules.
- [Forms and Validation](forms-and-validation.md) — React Hook Form and Zod usage.
- [Frontend Error Handling](error-handling.md) — user-facing error UI.
- [Frontend Service Access](frontend-services.md) — how the client reaches data.
- [Analytics & Reports](../../../pages/analytics-reports.md) — the `/analytics` module composes existing hooks and derives its view model in memory; its route is gated on `analytics.view`.

## Source Code References
- `src/main.tsx` — client bootstrap and provider stack.
- `src/App.tsx` — application root component.
- `src/TabletuneRouter.tsx` — route rendering via `useRoutes`.
- `src/modules/routes.tsx` (`RoutesConfig`) — route table and guards.
- `src/redux/store.ts` (`store`) — client state store.

## Dependencies and Relationships
The frontend consumes the service layer described in [Service Layer](../../../codebase/04-backend/service-layer.md) and the data model in [Firestore Architecture](../../../codebase/04-backend/firestore-architecture.md). Continue with the adjacent [Backend and Server-Side Architecture](../../../codebase/04-backend/backend-overview.md) hub. Section siblings are linked from [Implementation Details](#implementation-details).

## Important Considerations
Mobile-first responsive layout is mandatory: operations occur on phones in dark, high-pressure settings. Redux must not hold Firestore documents; TanStack Query with hierarchical keys is the only server-state cache. Do not import Firebase SDK modules from components or pages. No React error boundary exists, so unexpected render errors are not caught by a dedicated component. No route-level `React.lazy()` is present. The provider hierarchy in `AGENTS.md` omits `RoleSeedBootstrap`, which `src/main.tsx` mounts at startup; source is authoritative.

## Related Documentation
- [README](../../../codebase/README.md) and [Documentation Maintenance](../DOCUMENTATION-MAINTENANCE.md) — codebase guide index and conventions.
- [Project documentation index](../../../index.md) and [Architecture overview](../../../architecture/overview.md).
- [Root agent instructions](../../../../AGENTS.md) and [Routing stack guide](../../../stack/routing.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Client layers, bootstrap, routing, state, UI, and error presentation.
> **Verified against:** `src/main.tsx`, `src/App.tsx`, `src/TabletuneRouter.tsx`
> **Not covered / gaps:** No React error boundary; no route-level lazy loading; `AGENTS.md` omits `RoleSeedBootstrap`.
