# Repository Intelligence

## Snapshot

- Project: `tabletune`
- Type: Frontend SaaS web app (nightclub operations)
- Primary stack: React 19 + TypeScript 6 + Vite 8 + MUI 9 + Redux Toolkit + Firebase
- Package manager: `npm`

## Core Architecture

- Entry: `src/main.tsx`
- Provider flow: `StrictMode -> Provider -> ThemeProvider -> BrowserRouter -> AuthStateBootstrap -> PersistGate -> App`
- Routing: `src/modules/routes.tsx` via `useRoutes()` in `TabletuneRouter.tsx`
- State: single Redux `authentication` slice (persisted)
- Backend integration: Firebase through service layer only

## Feature Modules

### authorization
- components: `AuthorizationGuard`, `AuthStateBootstrap`
- forms: login schema + RHF hook
- hooks: login actions
- services: auth service (Firebase abstraction)
- layout: authorization shell

### dashboard
- productionized UI shell with reusable components
- event overview + timeline driven by DB dummy data
- event floor route handoff (`/events/:eventId/floor`)

## Data Source Layer

- `DB/` introduced as centralized non-production data source
- current splits:
  - `DB/events/upcomingEvents.ts`
  - `DB/dashboard/content.ts`
  - `DB/dashboard/timeline.ts`
- alias: `@db/*`

## Existing AI Knowledge System (must be reused)

- `.ai/architecture/` system design and data flow
- `.ai/context/` decisions, glossary, issues, design tokens
- `.ai/rules/` coding and architecture constraints
- `.ai/skills/` library- and role-specific implementation behavior
- `.ai/workflows/` deterministic execution steps

## Current Constraints and Debt


- Remaining SASS debt (`!important`, deep `.Mui*` selectors, token drift in some files)
- Route-level lazy loading not implemented
- `ImportMetaEnv` still under `src/firebase/types.ts`

## Security and Correctness Hotspots

- Auth guard behavior (`authInitialized` before `isAuthenticated`)
- Firebase listener lifecycle (`AuthStateBootstrap` + teardown)
- Redux persistence boundaries and stale state handling
- Route transitions and event floor handoff behavior

## Testing Status

- Existing tests: auth service + minimal utility tests
- Gaps: dashboard UI behavior, route guard edges, selector/slice breadth

## Tooling Standards

- Lint command fails on warnings (`--max-warnings 0`)
- Required checks before completion:
  - `npm run lint`
  - `npm run typecheck:prod`
  - `npm test` when behavior changes

## Technology Presence Matrix

- React: present
- TypeScript strict: present
- Redux Toolkit: present
- Firebase: present
- Material UI: present
- Docker config: present
- Zustand: **not present**
- Node/Express/Nest backend: **not present in this repo**

## Agent Usage Example

### Request
"Add occupancy trend indicator to dashboard event cards"

### Expected Context
- planner: dashboard architecture + known issues + UI/rules
- architect: module boundaries + state rules + design tokens
- coder: React/UI/TS skills + styling rules + add-component workflow
- reviewer: code-review skill + affected rules + diff
- tester: testing strategy + dashboard behavior matrix
- validator: original request + acceptance criteria + implementation evidence
