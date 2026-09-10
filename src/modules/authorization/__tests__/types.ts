import type {User} from 'firebase/auth';
import type {vi} from 'vitest';

export interface MockedAuthModule {
    createUserWithEmailAndPasswordMock: ReturnType<typeof vi.fn>;
    signInWithEmailAndPasswordMock: ReturnType<typeof vi.fn>;
    signOutMock: ReturnType<typeof vi.fn>;
    onAuthStateChangedMock: ReturnType<typeof vi.fn>;
}

export interface MockedFirestoreModule {
    docMock: ReturnType<typeof vi.fn>;
    setDocMock: ReturnType<typeof vi.fn>;
    serverTimestampMock: ReturnType<typeof vi.fn>;
}

export interface MockedFirebaseInstance {
    authMock: {currentUser: User | null};
    dbMock: {kind: string};
}

/** Mock return shape for `useOnboardingGate` — mirrors `UseOnboardingGateReturn`. */
export interface GateReturn {
    hasVenues: boolean | null;
    isLoading: boolean;
    isError: boolean;
    error: Error | null;
    refetch: () => void;
}
