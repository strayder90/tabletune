# Table Tune Known Issues & Technical Debt

## Critical (0)
None. Architecture sound, no security or data-flow issues.

## High Priority
1. **Build artifacts committed**: src/sass/style.css, src/sass/style.css.map tracked in git
2. **Unused `router` dependency**: server-side package in frontend package.json
3. **ImportMetaEnv in wrong location**: src/firebase/types.ts instead of global @types/
4. **Missing tests**: useTableStatusMap, users.hooks.ts, queryKeys.ts
5. **Duplicate constants**: STATUS_STYLE and ROLE_AVATAR_COLORS duplicated across StaffCard.tsx and StaffDetailsModal.tsx

## Medium Priority
6. **File extensions in imports**: 8 files import with .ts extension (violates "never include extensions" rule)
7. **Relative imports**: 47 instances in staff, floorEditor, venues modules — should use @modules/ path aliases
8. **console.warn in production**: snapUtils.ts (invalid gridStep), useReservationsPage.ts (missing orgId)
9. **console.error in production**: ErrorState.tsx logs on every error render
10. **React.FC in TabletuneRouter**: should be function declaration
11. **Hardcoded hex colors**: 60+ instances across events, staff, floors modules
12. **ErrorDialog type import**: interface imported as value instead of `import type`
13. **Redundant login dispatch**: loginWithEmailThunk dispatches login() AND onAuthStateChanged listener also dispatches it

## Low Priority
14. **Unused babel-loader**: webpack loader in Vite project
15. **SASS layer dead**: all imports commented out, values stale vs MUI theme
16. **No route-level code splitting**: should add React.lazy() + Suspense
17. **No loading spinner in AuthorizationGuard**: returns null instead of CircularProgress

## SASS vs Theme Mismatches
- SASS font: 'Roboto' vs theme: 'Inter' first
- SASS breakpoints: 480/768/1024/1200px vs MUI: 0/600/900/1200/1536px
- SASS $space-1: 4px vs theme.spacing(1): 8px (scale shifted by 1)
- All SASS imports commented out — effectively dead code

## Architectural Notes
- Redux stores ONLY client state (auth, venue selection). NO Firestore data in Redux.
- All Firestore data goes through TanStack Query hooks (src/hooks/*.hooks.ts)
- Firebase SDK only used in src/services/ — never directly in components
- TanStack Query config: staleTime 5min, gcTime 30min, retry 1, refetchOnWindowFocus true
- Table status derived per-event from reservations (not stored on table doc)
