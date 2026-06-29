import {createSelector} from '@reduxjs/toolkit';

import type {RootState} from '@redux/store';
import type {User} from '@redux/authentication/types.ts';

function selectAuthenticationState(state: RootState) {
    return state.authentication;
}

const selectUserMemoized = createSelector(
    [selectAuthenticationState],
    (authentication): User | null => authentication.user
);

const selectIsAuthenticatedMemoized = createSelector(
    [selectAuthenticationState],
    (authentication): boolean => authentication.isAuthenticated
);

const selectAuthInitializedMemoized = createSelector(
    [selectAuthenticationState],
    (authentication): boolean => authentication.authInitialized
);

export function selectUser(state: RootState): User | null {
    return selectUserMemoized(state);
}

export function selectIsAuthenticated(state: RootState): boolean {
    return selectIsAuthenticatedMemoized(state);
}

export function selectAuthInitialized(state: RootState): boolean {
    return selectAuthInitializedMemoized(state);
}
