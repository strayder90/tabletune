import {describe, expect, test} from 'vitest';

import {
    selectAuthInitialized,
    selectIsAuthenticated,
    selectUser,
} from '@redux/authentication/authenticationSelectors';
import type {AuthenticationState, User} from '@redux/authentication/types';
import type {RootState} from '@redux/store';

const testUser: User = {
    uid: 'user-1',
    email: 'owner@tabletune.app',
    name: 'Owner',
};

/**
 * Builds a minimally-shaped RootState. A fresh object is created on every call so
 * the memoized selectors (createSelector caches by state reference) recompute
 * instead of serving a previously cached value from an earlier test.
 */
function createState(overrides: Partial<AuthenticationState> = {}): RootState {
    return {
        authentication: {
            user: null,
            isAuthenticated: false,
            authInitialized: false,
            ...overrides,
        },
    } as RootState;
}

describe('authenticationSelectors', () => {
    describe('selectUser', () => {
        test('returns the signed-in user when present', () => {
            const state: RootState = createState({user: testUser});

            expect(selectUser(state)).toEqual(testUser);
        });

        test('returns null when no user is signed in', () => {
            const state: RootState = createState({user: null});

            expect(selectUser(state)).toBeNull();
        });
    });

    describe('selectIsAuthenticated', () => {
        test('returns true when the user is authenticated', () => {
            const state: RootState = createState({isAuthenticated: true});

            expect(selectIsAuthenticated(state)).toBe(true);
        });

        test('returns false when the user is not authenticated', () => {
            const state: RootState = createState({isAuthenticated: false});

            expect(selectIsAuthenticated(state)).toBe(false);
        });
    });

    describe('selectAuthInitialized', () => {
        test('returns true after the auth state listener has synced', () => {
            const state: RootState = createState({authInitialized: true});

            expect(selectAuthInitialized(state)).toBe(true);
        });

        test('returns false before the auth state listener has synced', () => {
            const state: RootState = createState({authInitialized: false});

            expect(selectAuthInitialized(state)).toBe(false);
        });
    });

    test('recomputes memoized results for fresh state references', () => {
        const authenticatedState: RootState = createState({
            user: testUser,
            isAuthenticated: true,
            authInitialized: true,
        });
        const signedOutState: RootState = createState({
            user: null,
            isAuthenticated: false,
            authInitialized: true,
        });

        // Each selector must reflect the state it is given — never a stale
        // memoized value cached from a previously seen state reference.
        expect(selectUser(authenticatedState)).toEqual(testUser);
        expect(selectUser(signedOutState)).toBeNull();
        expect(selectIsAuthenticated(authenticatedState)).toBe(true);
        expect(selectIsAuthenticated(signedOutState)).toBe(false);
        expect(selectAuthInitialized(authenticatedState)).toBe(true);
        expect(selectAuthInitialized(signedOutState)).toBe(true);
    });
});