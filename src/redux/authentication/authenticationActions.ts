import {createAsyncThunk} from '@reduxjs/toolkit';

import {
    AuthorizationServiceError,
    loginUser,
    logoutUser,
    mapFirebaseUserToAuthUser,
    subscribeToAuthState,
} from '@modules/authorization/services/authService';
import {login, logout, setAuthInitialized} from '@redux/authentication/AuthenticationSlice';
import {clearVenue} from '@redux/venue/VenueSlice';
import type {AppDispatch} from '@redux/store';
import type {LoginWithEmailPayload, User} from '@redux/authentication/types';

/** Redux holds plain values only, so the page gets the code and finds the words for it. */
function readErrorCode(error: unknown): string {
    return error instanceof AuthorizationServiceError ? error.code : 'auth/unknown';
}

let unsubscribeAuthStateListener: (() => void) | null = null;

/**
 * Starts a single Firebase auth state listener and syncs the state into Redux.
 */
export const initializeAuthState = createAsyncThunk<void>(
    'authentication/initializeAuthState',
    (_, thunkApi) => {
        const dispatch: AppDispatch = thunkApi.dispatch as AppDispatch;

        if (unsubscribeAuthStateListener) {
            return;
        }

        unsubscribeAuthStateListener = subscribeToAuthState((firebaseUser) => {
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
            return thunkApi.rejectWithValue(readErrorCode(error));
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
            return thunkApi.rejectWithValue(readErrorCode(error));
        }
    }
);
