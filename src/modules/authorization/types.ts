export interface AuthorizationGuardProps {
    redirectTo?: string;
}

export interface LocationState {
    from?: {
        pathname?: string;
    };
}

import type {Venue} from '@/types/firestore';

export interface UseOnboardingGateReturn {
    /** true = has venues, false = no venues, null = never resolved */
    hasVenues: boolean | null;
    /** Resolved venue list — undefined until the query resolves. */
    venues: Venue[] | undefined;
    isLoading: boolean;
    isError: boolean;
    error: Error | null;
    refetch: () => void;
}
