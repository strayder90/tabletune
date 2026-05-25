# State Management

## Architecture

Redux Toolkit with Redux Persist. Single `authentication` slice.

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
});
```

Only the `authentication` slice is persisted (whitelist: user, isAuthenticated, authInitialized).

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

## State Location Rules

| State Type                   | Location                   |
|------------------------------|----------------------------|
| Auth (user, isAuthenticated) | Redux + Persist            |
| UI (modals, sidebar, theme)  | Redux or local state       |
| Form data                    | React Hook Form            |
| Server/data cache            | Redux (not RTK Query yet)  |
| Component-local UI toggle    | `useState`                 |
