# Architectural Decisions (Consolidated Memory)

This file summarizes active architecture decisions from codebase reality + `.ai/context/decisions.md`.

## AD-001: Auth Listener Bootstrap Outside PersistGate

- **Decision**: `AuthStateBootstrap` renders before `PersistGate`
- **Why**: prevent route-guard flash before Firebase auth state resolves
- **Impact**: guards rely on `authInitialized`

## AD-002: Firebase Access Through Service Layer

- **Decision**: components/pages do not import Firebase SDK
- **Why**: isolate SDK coupling, centralize mapping/error handling
- **Impact**: all auth calls flow through `modules/authorization/services/authService.ts`

## AD-003: Redux Slice + Thunks Separation

- **Decision**: async thunks in `authenticationActions.ts`, sync reducers in slice
- **Why**: clear separation of orchestration vs state mutation

## AD-004: Manual Zod Validation in Submit Handler

- **Decision**: use `safeParse` inside submit flow (no `zodResolver`)
- **Why**: explicit validation flow and controlled server error mapping

## AD-005: Module Boundary Enforcement

- **Decision**: feature code must stay under `src/modules/<feature>/`
- **Why**: predictable ownership and scalability
- **Rule**: no cross-module internal imports

## AD-006: Centralized Dummy Data in `DB/`

- **Decision**: non-production data is moved from feature utils to `DB/`
- **Why**: keeps modules focused on behavior/transformations, simplifies future backend swap
- **Current**: dashboard content/events/timeline split across `DB/dashboard` and `DB/events`

## AD-007: Dark Operations-First Dashboard UX

- **Decision**: dashboard optimized as operational entry point, not table editor
- **Why**: match user flow (login -> overview -> event floor)
- **Impact**: event cards navigate to `/events/:eventId/floor`

## AD-008: Cross-Event Table Status Isolation

- **Decision**: Table operational status derived from reservation documents per event, not stored on reusable table docs
- **Why**: prevent cross-event contamination — Event A reservation should not mark table as "reserved" for Event B
- **Mechanism**: `deriveTableStatusMap()` in `tableUtils.ts`, shared via `useTableStatusMap()` hook
- **Impact**: `UpdateTableInput` no longer has `status`/`currentReservationId`; `getTablesByVenue` no longer filters by status; reservation mutations only write to `reservations/` collection
- **Table document fields `status`/`currentReservationId`**: retained on type for backward compat but NEVER written by reservation operations

## Pending Decisions / Future Upgrades


- Add route-level lazy loading
- Move `ImportMetaEnv` typings to `src/types`
- Reduce remaining SASS anti-patterns (`!important` in some files)
