import {beforeEach, describe, expect, test, vi} from 'vitest';
import {configureStore} from '@reduxjs/toolkit';

import {AuthorizationServiceError} from '@modules/authorization/services/authService';
import AuthenticationReducer, {login} from '@redux/authentication/AuthenticationSlice';
import {
    initializeAuthState,
    loginWithEmailThunk,
    logoutThunk,
    teardownAuthStateListener,
} from '@redux/authentication/authenticationActions';
import VenueReducer, {selectVenue} from '@redux/venue/VenueSlice';
import type {User} from '@redux/authentication/types';

const authServiceMocks = vi.hoisted(() => ({
    loginUser: vi.fn(),
    logoutUser: vi.fn(),
    mapFirebaseUserToAuthUser: vi.fn(),
    subscribeToAuthState: vi.fn(),
}));

vi.mock('@modules/authorization/services/authService', async (importOriginal) => ({
    ...await importOriginal<typeof import('@modules/authorization/services/authService')>(),
    loginUser: authServiceMocks.loginUser,
    logoutUser: authServiceMocks.logoutUser,
    mapFirebaseUserToAuthUser: authServiceMocks.mapFirebaseUserToAuthUser,
    subscribeToAuthState: authServiceMocks.subscribeToAuthState,
}));

const mappedUser: User = {
    uid: 'user-1',
    email: 'owner@tabletune.app',
    name: 'Owner',
};

const firebaseUser = {
    uid: 'user-1',
    email: 'owner@tabletune.app',
    displayName: 'Owner',
};

function createTestStore() {
    return configureStore({
        reducer: {
            authentication: AuthenticationReducer,
            venue: VenueReducer,
        },
    });
}

describe('authenticationActions', () => {
    beforeEach(() => {
        authServiceMocks.loginUser.mockReset();
        authServiceMocks.logoutUser.mockReset();
        authServiceMocks.mapFirebaseUserToAuthUser.mockReset();
        authServiceMocks.subscribeToAuthState.mockReset();
        // Reset the module-level unsubscribe guard so every test starts with a clean
        // listener state (initializeAuthState must subscribe only once).
        teardownAuthStateListener();
    });

    describe('initializeAuthState', () => {
        test('subscribes once and syncs a signed-in Firebase user into Redux', async () => {
            const store = createTestStore();
            authServiceMocks.mapFirebaseUserToAuthUser.mockReturnValue(mappedUser);
            authServiceMocks.subscribeToAuthState.mockImplementation(
                (callback: (user: unknown) => void) => {
                    callback(firebaseUser);

                    return vi.fn();
                }
            );

            const action = await store.dispatch(initializeAuthState());

            expect(initializeAuthState.fulfilled.match(action)).toBe(true);
            expect(authServiceMocks.subscribeToAuthState).toHaveBeenCalledTimes(1);
            expect(authServiceMocks.mapFirebaseUserToAuthUser).toHaveBeenCalledWith(firebaseUser);
            expect(store.getState().authentication).toEqual({
                user: mappedUser,
                isAuthenticated: true,
                authInitialized: true,
            });
        });

        test('syncs a signed-out Firebase state by clearing the auth user', async () => {
            const store = createTestStore();
            store.dispatch(login(mappedUser));
            authServiceMocks.subscribeToAuthState.mockImplementation(
                (callback: (user: unknown) => void) => {
                    callback(null);

                    return vi.fn();
                }
            );

            const action = await store.dispatch(initializeAuthState());

            expect(initializeAuthState.fulfilled.match(action)).toBe(true);
            expect(store.getState().authentication).toEqual({
                user: null,
                isAuthenticated: false,
                authInitialized: true,
            });
        });

        test('does not subscribe again while a listener is already active', async () => {
            const store = createTestStore();
            authServiceMocks.subscribeToAuthState.mockReturnValue(vi.fn());

            await store.dispatch(initializeAuthState());
            await store.dispatch(initializeAuthState());

            expect(authServiceMocks.subscribeToAuthState).toHaveBeenCalledTimes(1);
        });

        test('teardown unsubscribes and allows a fresh subscription', async () => {
            const store = createTestStore();
            const unsubscribe = vi.fn();
            authServiceMocks.subscribeToAuthState.mockReturnValue(unsubscribe);

            await store.dispatch(initializeAuthState());
            expect(authServiceMocks.subscribeToAuthState).toHaveBeenCalledTimes(1);

            teardownAuthStateListener();
            expect(unsubscribe).toHaveBeenCalledOnce();

            authServiceMocks.subscribeToAuthState.mockReturnValue(vi.fn());
            await store.dispatch(initializeAuthState());
            expect(authServiceMocks.subscribeToAuthState).toHaveBeenCalledTimes(2);
        });

        test('teardown is a no-op when no listener is active', () => {
            teardownAuthStateListener();
        });
    });

    describe('loginWithEmailThunk', () => {
        test('resolves with the mapped user and signs the user in', async () => {
            const store = createTestStore();
            authServiceMocks.loginUser.mockResolvedValue({user: firebaseUser});
            authServiceMocks.mapFirebaseUserToAuthUser.mockReturnValue(mappedUser);

            const action = await store.dispatch(
                loginWithEmailThunk({email: 'owner@tabletune.app', password: 'password123'})
            );

            expect(loginWithEmailThunk.fulfilled.match(action)).toBe(true);
            expect(action.payload).toEqual(mappedUser);
            expect(authServiceMocks.loginUser).toHaveBeenCalledWith('owner@tabletune.app', 'password123');
            expect(authServiceMocks.mapFirebaseUserToAuthUser).toHaveBeenCalledWith(firebaseUser);
            expect(store.getState().authentication.user).toEqual(mappedUser);
            expect(store.getState().authentication.isAuthenticated).toBe(true);
            expect(store.getState().authentication.authInitialized).toBe(true);
        });

        test('a failure reaches the page as its code, without the words of Firebase', async () => {
            const store = createTestStore();
            authServiceMocks.loginUser.mockRejectedValue(new AuthorizationServiceError('auth/wrong-password', 'bad credentials'));

            const action = await store.dispatch(
                loginWithEmailThunk({email: 'owner@tabletune.app', password: 'wrong-password'})
            );

            expect(loginWithEmailThunk.rejected.match(action)).toBe(true);
            expect(action.payload).toBe('auth/wrong-password');
            expect(store.getState().authentication.user).toBeNull();
        });

        test('something that is not one of our errors has a code too', async () => {
            const store = createTestStore();
            authServiceMocks.loginUser.mockRejectedValue('raw string rejection');

            const action = await store.dispatch(
                loginWithEmailThunk({email: 'owner@tabletune.app', password: 'wrong-password'})
            );

            expect(loginWithEmailThunk.rejected.match(action)).toBe(true);
            expect(action.payload).toBe('auth/unknown');
        });
    });

    describe('logoutThunk', () => {
        test('logs out the user and clears the selected venue', async () => {
            const store = createTestStore();
            store.dispatch(login(mappedUser));
            store.dispatch(selectVenue('venue-1'));
            authServiceMocks.logoutUser.mockResolvedValue(undefined);

            const action = await store.dispatch(logoutThunk());

            expect(logoutThunk.fulfilled.match(action)).toBe(true);
            expect(authServiceMocks.logoutUser).toHaveBeenCalledTimes(1);
            expect(store.getState().authentication).toEqual({
                user: null,
                isAuthenticated: false,
                authInitialized: true,
            });
            expect(store.getState().venue.selectedVenueId).toBeNull();
        });

        test('a failure reaches the page as its code, without the words of Firebase', async () => {
            const store = createTestStore();
            authServiceMocks.logoutUser.mockRejectedValue(new AuthorizationServiceError('auth/network-request-failed', 'sign out failed'));

            const action = await store.dispatch(logoutThunk());

            expect(logoutThunk.rejected.match(action)).toBe(true);
            expect(action.payload).toBe('auth/network-request-failed');
        });

        test('something that is not one of our errors has a code too', async () => {
            const store = createTestStore();
            authServiceMocks.logoutUser.mockRejectedValue('raw string rejection');

            const action = await store.dispatch(logoutThunk());

            expect(logoutThunk.rejected.match(action)).toBe(true);
            expect(action.payload).toBe('auth/unknown');
        });
    });
});
