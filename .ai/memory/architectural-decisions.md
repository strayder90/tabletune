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

- **Status (2026-12-22)**: superseded for new forms, which use `@utils/zodResolver`; still describes the login form
- **Decision**: use `safeParse` inside submit flow (no `zodResolver`)
- **Why**: explicit validation flow and controlled server error mapping

## AD-005: Module Boundary Enforcement

- **Decision**: feature code must stay under `src/modules/<feature>/`
- **Why**: predictable ownership and scalability
- **Rule**: no cross-module internal imports

## AD-006: Centralized Dummy Data in `DB/` — **OBSOLETE**

- **Decision**: non-production data was moved from feature utils to `DB/`
- **Why**: kept modules focused on behavior/transformations, simplified future backend swap
- **Status (2026-08-09)**: `DB/` directory deleted and `@db/*` alias removed. The app is fully wired to Firestore via `src/services/*` + TanStack Query. AD-006 no longer applies.

## AD-007: Dark Operations-First Dashboard UX

- **Decision**: dashboard optimized as operational entry point, not table editor
- **Why**: match user flow (login -> overview -> event floor)
- **Impact**: event cards navigate to `/operations/events/:eventId/floors/:floorId`

## AD-008: Cross-Event Table Status Isolation

- **Decision**: Table operational status derived from reservation documents per event, not stored on reusable table docs
- **Why**: prevent cross-event contamination — Event A reservation should not mark table as "reserved" for Event B
- **Mechanism**: `deriveTableStatusMap()` in `tableUtils.ts`, shared via `useTableStatusMap()` hook
- **Impact**: `UpdateTableInput` no longer has `status`/`currentReservationId`; `getTablesByVenue` no longer filters by status; reservation mutations only write to `reservations/` collection
- **Table document fields `status`/`currentReservationId`**: removed entirely from the `Table` type (`src/types/firestore.ts`) — no longer present, not even for backward compat. Table documents are pure structural objects; status is derived from reservations per event.

## Pending Decisions / Future Upgrades


- Add route-level lazy loading
- Reduce remaining SASS anti-patterns (`!important` in some files)

## Done

- **Move `ImportMetaEnv` typings to `src/types`** — DONE: declared in `src/types/env.d.ts`; `src/firebase/types.ts` is an empty stub (`export {}`).
