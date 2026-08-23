import type {Venue} from '@/types/firestore';

export interface VenuesTableProps {
    venues: Venue[];
    onVenueClick: (id: string) => void;
    isLoading: boolean;
    error: Error | null;
    selectedVenueId?: string;
    onEditVenue?: (venue: Venue) => void;
}

export interface VenueCardProps {
    venue: Venue;
    onSelectClick: (id: string) => void;
    isSelecting?: boolean;
    onEditVenue?: (venue: Venue) => void;
}

export interface VenuesOnboardingProps {
    onCreateClick: () => void;
    onStepClick?: (stepNumber: number) => void;
    onSkipStep?: (stepNumber: number) => void;
    onViewVenue?: () => void;
    onViewFloor?: () => void;
    onGoToVenues?: () => void;
}

export interface VenuesOnboardingStepProps {
    stepNumber: number;
    title: string;
    description: string;
    icon: React.ReactNode;
    isActive: boolean;
    isCompleted: boolean;
    onClick?: () => void;
    action?: React.ReactNode;
}

export interface VenuesLoadingStateProps {
    count?: number; // default 3
    isEmpty?: boolean; // show empty-state skeleton instead of table skeleton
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
