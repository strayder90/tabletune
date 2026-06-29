import {createAsyncThunk} from '@reduxjs/toolkit';

import {
    loginUser,
    logoutUser,
    mapFirebaseUserToAuthUser,
    subscribeToAuthState,
} from '@modules/authorization/services/authService';
import {login, logout, setAuthInitialized} from '@redux/authentication/AuthenticationSlice';
import {clearVenue} from '@redux/venue/VenueSlice';
import type {AppDispatch} from '@redux/store';
import type {LoginWithEmailPayload, User} from '@redux/authentication/types.ts';

let unsubscribeAuthStateListener: (() => void) | null = null;

/**
 * Starts a single Firebase auth state listener and syncs the state into Redux.
 */
export const initializeAuthState = createAsyncThunk<void, void>(
    'authentication/initializeAuthState',
    async (_, thunkApi) => {
        const dispatch: AppDispatch = thunkApi.dispatch as AppDispatch;

        if (unsubscribeAuthStateListener) {
            return;
        }

        unsubscribeAuthStateListener = await subscribeToAuthState((firebaseUser) => {
            if (firebaseUser) {
                dispatch(login(mapFirebaseUserToAuthUser(firebaseUser)));
            } else {
                dispatch(logout());
            }

            dispatch(setAuthInitialized(true));
        });
    }
);

/**
 * Stops Firebase auth state listener created by initializeAuthState.
 */
export function teardownAuthStateListener(): void {
    if (unsubscribeAuthStateListener) {
        unsubscribeAuthStateListener();
        unsubscribeAuthStateListener = null;
    }
}

/**
 * Logs in with email/password and stores the user in Redux.
 */
export const loginWithEmailThunk = createAsyncThunk<User, LoginWithEmailPayload, {rejectValue: string}>(
    'authentication/loginWithEmail',
    async (payload, thunkApi) => {
        try {
            const credentials: Awaited<ReturnType<typeof loginUser>> = await loginUser(payload.email, payload.password);
            const mappedUser: User = mapFirebaseUserToAuthUser(credentials.user);
            thunkApi.dispatch(login(mappedUser));

            return mappedUser;
        } catch (error: unknown) {
            const message: string = error instanceof Error ? error.message : 'Unable to sign in. Please try again.';

            return thunkApi.rejectWithValue(message);
        }
    }
);

/**
 * Logs out the current user and clears Redux auth state.
 */
export const logoutThunk = createAsyncThunk<void, void, {rejectValue: string}>(
    'authentication/logout',
    async (_, thunkApi) => {
        try {
            await logoutUser();
            thunkApi.dispatch(logout());
            thunkApi.dispatch(clearVenue());
        } catch (error: unknown) {
            const message: string = error instanceof Error ? error.message : 'Unable to log out. Please try again.';

            return thunkApi.rejectWithValue(message);
        }
    }
);
