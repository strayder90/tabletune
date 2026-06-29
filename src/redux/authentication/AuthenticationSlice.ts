import {createSlice, type PayloadAction} from '@reduxjs/toolkit';

import type {AuthenticationState, User} from '@redux/authentication/types.ts';

const initialState: AuthenticationState = {
    user: null,
    isAuthenticated: false,
    authInitialized: false,
};

const AuthenticationSlice = createSlice({
    name: 'authentication',
    initialState,
    reducers: {
        login(state: AuthenticationState, action: PayloadAction<User>): void {
            state.user = action.payload;
            state.isAuthenticated = true;
            state.authInitialized = true;
        },
        logout(state: AuthenticationState): void {
            state.user = null;
            state.isAuthenticated = false;
            state.authInitialized = true;
        },
        setAuthInitialized(state: AuthenticationState, action: PayloadAction<boolean>): void {
            state.authInitialized = action.payload;
        },
    },
});

export const {
    login,
    logout,
    setAuthInitialized,
}: typeof AuthenticationSlice.actions = AuthenticationSlice.actions;

export default AuthenticationSlice.reducer;
