import type {User} from 'firebase/auth';
import type {vi} from 'vitest';
import type {Venue} from '@/types/firestore';

export interface MockedAuthModule {
    signInWithEmailAndPasswordMock: ReturnType<typeof vi.fn>;
    signOutMock: ReturnType<typeof vi.fn>;
    onAuthStateChangedMock: ReturnType<typeof vi.fn>;
    reauthenticateWithCredentialMock: ReturnType<typeof vi.fn>;
    emailAuthProviderCredentialMock: ReturnType<typeof vi.fn>;
    updatePasswordMock: ReturnType<typeof vi.fn>;
}

export interface MockedFirebaseInstance {
    authMock: {currentUser: User | null};
}

/** Mock return shape for `useOnboardingGate` — mirrors `UseOnboardingGateReturn`. */
export interface GateReturn {
    hasVenues: boolean | null;
    venues: Venue[] | undefined;
    isLoading: boolean;
    isError: boolean;
    error: Error | null;
    refetch: () => void;
}
