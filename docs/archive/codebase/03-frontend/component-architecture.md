# Component Architecture

## Purpose
Describes how UI code is organized into modules and shared components. Audience: developers adding features or refactoring UI.

## Overview
Components live under `src/modules/<feature>/components/`, with cross-cutting UI in `src/modules/app/components/`. Functional components are the norm, and modules expose stable surfaces through barrel files. Dependencies flow one way: pages → components → hooks → services → utils.

| Area | Location | Notes |
|---|---|---|
| Shared app UI | `src/modules/app/components/` | Error and page primitives |
| Feature UI | `src/modules/<feature>/components/` | Domain-specific dialogs, cards, tables |
| Module entry points | `src/modules/permissions/index.ts` (one example of the module barrel pattern) | Barrel re-exports for cross-module use |
| Cross-cutting helpers | `src/utils/`, `src/hooks/` | Permissions, dates, query utilities |

## Architecture
Each module owns its pages, components, hooks, forms, and styles. Cross-module access goes through barrel files such as `@modules/venues`, `@modules/staff`, and `@modules/permissions`, or through shared `src/utils/*`, `src/hooks/*`, and `src/redux/*`. Components never import the Firebase SDK; data access is delegated to hooks and services. A few source-internal reach-throughs exist, such as `useTableStatusMap` importing `deriveTableStatusMap` from the floor editor utilities; these are consistency notes rather than build violations.

## Implementation Details
Shared components in `src/modules/app/components/` are `ErrorState`, `ErrorDialog`, `GlobalErrorModal`, `LoadingSpinner`, `PageShell`, `PageHeader`, `PageScrollArea`, and `AppUpdateNotification`. Dialogs follow the pattern in `src/modules/app/constants/index.ts`, which exports `dialogPaperSx` and `dialogSlotProps`. Feature examples include event dialogs under `src/modules/events/components/`, settings cards under `src/modules/settings/components/`, and the react-konva canvas under `src/modules/floorEditor/components/`. There is no React error boundary component in the repository; render errors are not caught by a dedicated boundary.

## Source Code References
- `src/modules/app/components/ErrorState.tsx` (`ErrorState`) — shared error display.
- `src/modules/app/components/PageShell.tsx` (`PageShell`) — shared page shell.
- `src/modules/app/constants/index.ts` (`dialogPaperSx`) — shared dialog styling.
- `src/hooks/useTableStatusMap.ts` (`useTableStatusMap`) — derived cross-module state.
- `src/modules/floorEditor/components/FloorCanvas.tsx` (`FloorCanvas`) — canvas component.

## Dependencies and Relationships
Component structure is exercised by [Layouts and Navigation](layouts-and-navigation.md) and relies on [State Management](state-management.md) and [Hooks](hooks.md). Styling conventions live in [Styling and Design System](styling-and-design-system.md). Adjacent hub: [Backend and Server-Side Architecture](../../../codebase/04-backend/backend-overview.md).

## Important Considerations
Preserve module boundaries: never import another module's internals directly. All layouts must remain responsive across mobile, tablet, and desktop. No Firebase SDK import belongs in components or pages. No error boundary and no route-level `React.lazy()` exist, so there is no component-level error containment or chunk splitting.

## Related Documentation
- [Section hub](frontend-overview.md) and [Component architecture context notes](../../../../.ai/context/component-architecture.md).
- [Project documentation index](../../../index.md) and [Shared page shell guide](../../../features/shared-page-shell.md).
- [Root agent instructions](../../../../AGENTS.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Module layout, shared components, and dependency direction.
> **Verified against:** `src/modules/app/components/ErrorState.tsx`, `src/modules/app/components/PageShell.tsx`
> **Not covered / gaps:** No React error boundary; a few cross-module util reach-throughs.
