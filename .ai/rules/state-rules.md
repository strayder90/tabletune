# State Management Rules

## Where State Lives

| State Type                   | Location                   |
|------------------------------|----------------------------|
| Auth (user, isAuthenticated) | Redux + Persist            |
| UI (modals, sidebar, theme)  | Redux or local state       |
| Form data                    | React Hook Form            |
| Server/data cache            | **TanStack Query**         |
| Component-local UI toggle    | `useState`                 |

## State Domain Boundaries

- **Client state** → Redux: auth, UI preferences, theme
- **Server state** → TanStack Query: all Firestore data (venues, events, users, tables, reservations)
- Never store Firestore data in Redux — it belongs in TanStack Query's cache

## Event-Specific Derived State vs Shared Document State

- **Reusable table documents** (`tables/` collection): contain ONLY physical layout data — label, capacity, shape, position, size, rotation. Shared across all events using the same floor map.
- **Event-specific operational state**: NEVER stored on table documents. Derived in-memory from reservations where `eventId == currentEventId`.
- **Derivation pattern**: `reservations → deriveTableStatusMap() → Record<tableId, TableStatus>` via shared `useTableStatusMap()` hook.
- **Why**: Reservations belong to a specific event. Writing operational state to shared table docs causes cross-event contamination.
- **Exception**: `table.status` field exists on the type for backward compat and potential manual "out of service" marking. Reservation operations NEVER write to it.

## Redux Slices
- Define slices in `@redux/<feature>/<FeatureName>Slice.ts`.
- Export actions via destructuring: `export const { login, logout } = slice.actions`.
- Use `PayloadAction<T>` with minimal required payload.
- NEVER put async logic in reducers. Use `createAsyncThunk`.
- Thunks live in a separate file (e.g. `authenticationActions.ts`), not in the slice file.

## Auth State
- NEVER read auth state from `localStorage` — always read from Redux selectors.
- Always check `authInitialized` alongside `isAuthenticated` in guards.
- Sync Firebase `onAuthStateChanged` to Redux via a single listener at startup.

## Redux Persist
- Scope `serializableCheck` to persist actions only:

  ```ts
  serializableCheck: { ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'] }
  ```
