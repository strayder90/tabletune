import type {CreateVenueFormValues} from '@modules/venues/forms/createVenueSchema';
import type {CreateAppUserInput, Venue} from '@/types/firestore';

export interface VenuesTableProps {
    venues: Venue[];
    onVenueClick: (id: string) => void;
    isLoading: boolean;
    error: Error | null;
    selectedVenueId?: string;
    onEditVenue?: (venue: Venue) => void;
    /**
     * Per-row predicate deciding whether `onEditVenue` is offered for a venue.
     *
     * The `venues` UPDATE bit is not the whole story: the Firestore rules also
     * require `resource.data.ownerId == request.auth.uid`, so a manager granted
     * the bit can still not edit another owner's venue. Omitting the predicate
     * keeps every row editable (the pre-ownership behaviour).
     */
    canEditVenue?: (venue: Venue) => boolean;
}

export interface VenueCardProps {
    venue: Venue;
    onSelectClick: (id: string) => void;
    isSelecting?: boolean;
    onEditVenue?: (venue: Venue) => void;
    /** See `VenuesTableProps.canEditVenue` — per-row ownership predicate. */
    canEditVenue?: (venue: Venue) => boolean;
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

/**
 * Owner-bootstrap payload: the uid is the users/{uid} document id AND part of
 * the written document (the `users` self-create rules require `uid == userId`).
 * Only the focused `createUserIfAbsent` helper consumes this payload — other
 * `createUser` callers are unchanged.
 */
export type OwnerBootstrapUserInput = CreateAppUserInput & {uid: string};

/**
 * Outcome of one owner-bootstrap decision:
 * - `present`: profile exists; nothing was written.
 * - `create-attempted`: a create-if-absent write was dispatched (it may still
 *   resolve as "already existed" or fail — no success is claimed here).
 * - `unresolved`: the profile read did not settle; nothing was written.
 */
export type EnsureOwnerUserDocStatus = 'present' | 'create-attempted' | 'unresolved';

/** Synchronous decision status — write outcomes stay with the mutation. */
export type EnsureOwnerUserDocReturn = () => EnsureOwnerUserDocStatus;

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
    submitError: string | null;
    isEditMode: boolean;
    isSubmittingVenue: boolean;   // createVenue.isPending || updateVenue.isPending
    isDeletingVenue: boolean;     // deleteVenue.isPending
    openCreateDialog: () => void;
    openEditDialog: (venue: Venue) => void;
    handleCloseDialog: () => void;
    handleSubmitVenue: (values: CreateVenueFormValues) => void;
    handleDeleteVenue: () => void;
}
