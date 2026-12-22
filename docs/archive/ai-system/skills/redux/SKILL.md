# Redux Skill

> Redux Toolkit 2 patterns for this project.

## Slice Definition

Slices in `@redux/<feature>/<FeatureName>Slice.ts`. Keep pure — no async logic:

```ts
import {createSlice, type PayloadAction} from '@reduxjs/toolkit';

const initialState: AuthenticationState = {
    user: null,
    isAuthenticated: false,
    authInitialized: false,
};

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
    },
});

export const {login, logout} = AuthenticationSlice.actions;
export default AuthenticationSlice.reducer;
```

## Async Thunks

Thunks in a **separate file** from the slice (e.g., `authenticationActions.ts`):

```ts
export const loginWithEmailThunk = createAsyncThunk<User, LoginWithEmailPayload, {rejectValue: string}>(
    'authentication/loginWithEmail',
    async (payload, thunkApi) => {
        try {
            const credentials = await loginUser(payload.email, payload.password);
            const mappedUser = mapFirebaseUserToAuthUser(credentials.user);
            thunkApi.dispatch(login(mappedUser));
            return mappedUser;
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : 'Unable to sign in.';
            return thunkApi.rejectWithValue(message);
        }
    }
);
```

## Selectors

Memoized with `createSelector`. Exported as named functions:

```ts
import {createSelector} from '@reduxjs/toolkit';
import type {RootState} from '@redux/store';

const selectAuthState = (state: RootState) => state.authentication;

const selectUserMemoized = createSelector(
    [selectAuthState],
    (auth): User | null => auth.user
);

export function selectUser(state: RootState): User | null {
    return selectUserMemoized(state);
}
```

## Typed Hooks

Always use these — never raw `useDispatch`/`useSelector`:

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

## Store Config

```ts
configureStore({
    reducer: rootReducer,
    middleware: (gDM) =>
        gDM({
            serializableCheck: {
                ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
            },
        }),
});
```

## State Location Rules

| State Type                   | Location             |
|------------------------------|----------------------|
| Auth (user, isAuthenticated) | Redux + Persist      |
| UI (modals, sidebar, theme)  | Redux or local state |
| Form data                    | React Hook Form      |
| Component-local toggle       | `useState`           |
