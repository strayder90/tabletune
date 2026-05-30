export interface User {
    uid: string;
    email: string | null;
    name: string | null;
}

export interface AuthenticationState {
    user: User | null;
    isAuthenticated: boolean;
    authInitialized: boolean;
}

export interface LoginWithEmailPayload {
    email: string;
    password: string;
}
