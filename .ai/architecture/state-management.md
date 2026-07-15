# State Management

## Architecture

Redux Toolkit with Redux Persist for **client state** (auth).
TanStack Query v5 with Firestore for **server state** (Firestore data).

## Store Configuration (src/redux/store.ts)

```ts
configureStore({
    reducer: rootReducer,             // persisted authentication reducer
    middleware: (gDM) =>
        gDM({
            serializableCheck: {
                ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
            },
        }),
});
```

## Root Reducer (src/redux/rootReducer.ts)

```ts
combineReducers({
    authentication: persistReducer(authenticationPersistConfig, AuthenticationReducer),
    venue: persistReducer(venuePersistConfig, VenueReducer),  // stores selectedVenueId, hasVenues, completedSteps
});
```

Both `authentication` (whitelist: user, isAuthenticated, authInitialized) and `venue` (whitelist: selectedVenueId, hasVenues, completedSteps) slices are persisted.

## Slice: AuthenticationSlice

**State shape:**
```ts
interface AuthenticationState {
    user: User | null;
    isAuthenticated: boolean;
    authInitialized: boolean;
}
```

**Reducers (synchronous):**
- `login(state, action: PayloadAction<User>)` — sets user + isAuthenticated + authInitialized
- `logout(state)` — clears user, sets isAuthenticated=false + authInitialized=true
- `setAuthInitialized(state, action: PayloadAction<boolean>)`

**User type:**
```ts
interface User {
    uid: string;
    email: string | null;
    name: string | null;
}
```

## Thunks (authenticationActions.ts)

Located in `@redux/authentication/authenticationActions.ts` (not in the slice):

| Thunk                       | Purpose                                     |
|-----------------------------|---------------------------------------------|
| `initializeAuthState`       | Subscribes to Firebase `onAuthStateChanged` |
| `loginWithEmailThunk`       | Signs in with email/password                |
| `logoutThunk`               | Signs out current user                      |
| `teardownAuthStateListener` | Cleans up listener (not a thunk)            |

## Selectors (authenticationSelectors.ts)

All memoized with `createSelector`:

| Selector                | Returns        | Purpose                        |
|-------------------------|----------------|--------------------------------|
| `selectUser`            | `User \| null` | Current authenticated user     |
| `selectIsAuthenticated` | `boolean`      | Whether user is logged in      |
| `selectAuthInitialized` | `boolean`      | Whether Firebase has responded |

## Typed Hooks (src/redux/hooks.ts)

```ts
export function useAppDispatch(): AppDispatch {
    return useDispatch<AppDispatch>();
}

export function useAppSelector<TSelected>(
    selector: (state: RootState) => TSelected
): TSelected {
    return useSelector(selector);
}
```

## Persistence

- Engine: `redux-persist/es/storage` (localStorage)
- Key: `authentication`
- Whitelist: user, isAuthenticated, authInitialized
- PersistGate in `main.tsx` blocks rendering `App` until state is rehydrated

## TanStack Query Integration

TanStack Query v5 manages all **server state** — any data that originates from Firestore.

### Configuration (src/utils/react-query/queryClient.ts)

```ts
const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 5 * 60 * 1000,  // 5 min — Firestore data is relatively stable
            gcTime: 30 * 60 * 1000,     // 30 min — keep cache during navigation
            retry: 1,                    // Retry once on transient failure
            refetchOnWindowFocus: true,  // Refresh when user returns
        },
    },
});
```

### Provider Hierarchy

```
Provider (Redux) → QueryProvider (TanStack Query) → ThemeProvider → ...
```

### Hooks Provided by @tanstack-query-firebase/react

| Hook                                         | Purpose                                            |
|----------------------------------------------|----------------------------------------------------|
| `useDocumentQuery(docRef, options)`          | Fetch a single Firestore document                  |
| `useCollectionQuery(query, options)`         | Fetch a Firestore collection with optional filters |
| `useSetDocumentMutation(docRef, options)`    | Create or update a document                        |
| `useDeleteDocumentMutation(docRef, options)` | Delete a document                                  |

### Data Flow Pattern

```
Component/Page → Custom Hook → TanStack Query Hook → Firestore
```

See `.ai/skills/tanstack-query/SKILL.md` for full patterns.
See `.ai/architecture/tanstack-query-integration.md` for architecture details.

## State Location Rules

| State Type                   | Location                              |
|------------------------------|---------------------------------------|
| Auth (user, isAuthenticated) | Redux + Persist                       |
| UI (modals, sidebar, theme)  | Redux or local state                  |
| Form data                    | React Hook Form                       |
| Server/data cache            | **TanStack Query** (was Redux thunks) |
| Component-local UI toggle    | `useState`                            |
