import type {Venue} from '@/types/firestore';

export interface VenuesTableProps {
    venues: Venue[];
    onVenueClick: (id: string) => void; // eslint-disable-line no-unused-vars
    isLoading: boolean;
    error: Error | null;
    selectedVenueId?: string;
    onEditVenue?: (venue: Venue) => void; // eslint-disable-line no-unused-vars
}

export interface VenueCardProps {
    venue: Venue;
    onSelectClick: (id: string) => void; // eslint-disable-line no-unused-vars
    isSelecting?: boolean;
    onEditVenue?: (venue: Venue) => void; // eslint-disable-line no-unused-vars
}

export interface VenuesEmptyStateProps {
    onCreateClick: () => void;
}

export interface VenuesLoadingStateProps {
    count?: number; // default 3
}

export interface VenuesErrorStateProps {
    error: Error | null;
    onRetry: () => void;
    onBack?: () => void;
}

export interface VenuesHeaderProps {
    onCreateClick: () => void;
    venueCount: number;
}

// Hook returns
export interface UseVenuesQueryReturn {
    venues: Venue[] | undefined;
    isLoading: boolean;
    isFetching: boolean;
    error: Error | null;
    refetch: () => void;
}
