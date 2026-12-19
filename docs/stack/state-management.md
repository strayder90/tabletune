# State Management (Redux Toolkit)

## Overview

Redux Toolkit manages **client-only global state** (authentication, venue selection, and the reservation and event tabs). Server data from Firestore belongs in TanStack Query (see `tanstack-query.md`).

## Store Configuration

File: `src/redux/store.ts`

```typescript
import {configureStore} from '@reduxjs/toolkit';
import {persistStore} from 'redux-persist';
import rootReducer from '@redux/rootReducer';

const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware({
            serializableCheck: {
                ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
            },
        }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
```

### Key points
- `persist/PERSIST` and `persist/REHYDRATE` are ignored from the serializable check because redux-persist uses non-serializable values internally
- `RootState` and `AppDispatch` are inferred from the store, not manually typed
- The store is created once and exported as a singleton

## Persistence

### Root reducer (`src/redux/rootReducer.ts`)
The auth and venue reducers are wrapped with `persistReducer`. The reservations UI slice stays in memory.
```typescript
const persistedAuthenticationReducer = persistReducer(
    authenticationPersistConfig,
    AuthenticationReducer
);

const persistedVenueReducer = persistReducer(
    venuePersistConfig,
    VenueReducer
);

const rootReducer = combineReducers({
    authentication: persistedAuthenticationReducer,
    venue: persistedVenueReducer,
    reservations: ReservationsReducer,
    events: EventsReducer,
});
```

### Persist configs

`src/redux/authentication/persistedObject.ts`:
```typescript
const authenticationPersistConfig = {
    key: 'authentication',
    storage,                          // localStorage
    whitelist: ['user', 'isAuthenticated', 'authInitialized'],
};
```

`src/redux/venue/persistedObject.ts`:
```typescript
const venuePersistConfig = {
    key: 'venue',
    storage,                          // localStorage
    whitelist: ['selectedVenueId', 'hasVenues', 'completedSteps'],
};
```

- Auth: only `user`, `isAuthenticated`, and `authInitialized` are persisted
- Venue: only `selectedVenueId`, `hasVenues`, and `completedSteps` are persisted (venue selection survives page
  refresh; cleared on logout via `clearVenue()`)
- Reservations: the active status card is held in the unpersisted `reservations` slice and defaults to Pending on refresh.
- Events: the selected tab is held in the unpersisted `events` slice and defaults to Active on refresh.
- On rehydrate, Firebase `onAuthStateChanged` in `AuthStateBootstrap` overrides stale state
- The PersistGate in `main.tsx` delays rendering until state is restored

## Typed Hooks

File: `src/redux/hooks.ts`

```typescript
export function useAppDispatch(): AppDispatch {
    return useDispatch<AppDispatch>();
}

export function useAppSelector<TSelected>(
    selector: (state: RootState) => TSelected
): TSelected {
    return useSelector(selector);
}
```

**Always use these instead of raw `useDispatch`/`useSelector`** — they're pre-typed with the store's types.

## Slice Pattern

File: `src/redux/authentication/AuthenticationSlice.ts`

```typescript
const AuthenticationSlice = createSlice({
    name: 'authentication',
    initialState,
    reducers: {
        login(state, action: PayloadAction<User>) {
            state.user = action.payload;
            state.isAuthenticated = true;
            state.authInitialized = true;
        },
        logout(state) {
            state.user = null;
            state.isAuthenticated = false;
            state.authInitialized = true;
        },
        setAuthInitialized(state, action: PayloadAction<boolean>) {
            state.authInitialized = action.payload;
        },
    },
});
```

### Rules
- Slices use **Immer** — mutate state directly in reducers
- Actions are exported as destructured named exports: `const { login, logout } = AuthenticationSlice.actions`
- The reducer is exported as default
- Server state (Firestore data) NEVER goes in Redux — use TanStack Query

## Selectors

File: `src/redux/authentication/authenticationSelectors.ts`

```typescript
const selectUserMemoized = createSelector(
    [selectAuthenticationState],
    (authentication): User | null => authentication.user
);

export function selectUser(state: RootState): User | null {
    return selectUserMemoized(state);
}
```

### Rules
- Use `createSelector` for memoization
- Wrap memoized selectors in plain functions for the public API
- This keeps internals flexible while exposing stable selectors
- Selectors always take `RootState` as their first parameter

## Async Thunks

File: `src/redux/authentication/authenticationActions.ts`

Three thunks:
- **`initializeAuthState`** — Subscribes to Firebase `onAuthStateChanged` once on app boot. Dispatches `login` or `logout` when auth state changes.
- **`loginWithEmailThunk`** — Calls `authService.loginUser()`, maps the Firebase user to the app `User` type, dispatches `login`.
- **`logoutThunk`** — Calls `authService.logoutUser()`, dispatches `logout`.

### Error handling pattern
```typescript
export const loginWithEmailThunk = createAsyncThunk<User, LoginWithEmailPayload, {rejectValue: string}>(
    'authentication/loginWithEmail',
    async (payload, thunkApi) => {
        try {
            const credentials = await loginUser(payload.email, payload.password);
            const mappedUser = mapFirebaseUserToAuthUser(credentials.user);
            thunkApi.dispatch(login(mappedUser));
            return mappedUser;
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : 'Unable to sign in. Please try again.';
            return thunkApi.rejectWithValue(message);
        }
    }
);
```

- All async work goes through `createAsyncThunk`
- Errors are caught and returned as `rejectWithValue` strings
- Components consume errors via `result.payload` when `thunk.rejected.match(result)`

## State shape

```typescript
interface AuthenticationState {
    user: User | null;           // { uid, email, name }
    isAuthenticated: boolean;    // true when user is logged in
    authInitialized: boolean;    // true after first Firebase auth check completes
}
```

## Rules Summary

- Redux is for **client-only state** (auth + venue selection). Firestore data goes in TanStack Query.
- Always use `useAppDispatch` and `useAppSelector` from `@redux/hooks`
- Always use `createSelector` for memoized selectors
- Always use `createAsyncThunk` for async operations
- Never store Firebase user objects in Redux — map them to the app `User` type first
- Never store form state in Redux — React Hook Form manages field state locally
