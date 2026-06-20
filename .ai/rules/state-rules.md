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
- **Server state** → TanStack Query: all Firestore data (venues, events, users, reservations)
- Never store Firestore data in Redux — it belongs in TanStack Query's cache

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
