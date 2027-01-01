import type {CreateVenueFormValues} from '@modules/venues/forms/createVenueSchema';
import type {Venue} from '@/types/firestore';
import type {ShownError} from '@utils/errors/types';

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
    // Go to Venues = explicit skip: forces completion of remaining steps before navigating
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
    compact?: boolean;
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
    isError: boolean;
    error: Error | null;
    refetch: () => void;
}

export interface UseVenueCrudDialogsReturn {
    dialogOpen: boolean;
    editingVenue: Venue | undefined;
    submitError: ShownError | null;
    isEditMode: boolean;
    isSubmittingVenue: boolean;   // createVenue.isPending || updateVenue.isPending
    isDeletingVenue: boolean;     // deleteVenue.isPending
    openCreateDialog: () => void;
    openEditDialog: (venue: Venue) => void;
    handleCloseDialog: () => void;
    handleSubmitVenue: (values: CreateVenueFormValues) => void;
    handleDeleteVenue: () => void;
}
