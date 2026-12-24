import type {Event} from '@/types/firestore';
import type {FirestoreServiceError} from '@/services/errors';
import type {EventFormValues} from '@modules/events/validation/eventFormSchema';

// ── Tab types ──

export type {EventTab} from '@redux/events/EventsSlice';

// ── Display accent colors ──

export type EventAccentColor = 'blue' | 'orange' | 'green' | 'purple';

// ── Display status ──

export type EventDisplayStatus = 'draft' | 'confirmed' | 'cancelled' | 'completed';

// ── Display data model ──

export interface EventDateBlock {
    month: string;
    day: string;
    accent: EventAccentColor;
}

export interface EventDisplayData {
    id: string;
    name: string;
    categoryLabel: string;
    dateIso: string;
    startTime: string;
    endTime: string;
    date: EventDateBlock;
    dateTime: string;
    /** Ready to show, such as `0`, `10` or `12.50`. */
    entryPrice: string;
    venue: string;
    status: EventDisplayStatus;
    guestsConfirmed: number;
    guestsTotal: number;
    /** Part of `guestsTotal` that is on the wait list. */
    guestsWaiting: number;
    hasFloorMap: boolean;
    floorMapName: string;
    isActive: boolean;
}

// ── Component props ──

export interface SegmentedTabsProps {
    tabs: {value: string; label: string}[];
    value: string;
    onChange: (value: string) => void;
}

export interface FilterButtonProps {
    activeFilterCount: number;
    onClick: () => void;
}

export interface EventCardProps {
    event: EventDisplayData;
    savingCategory?: boolean;
    onClick?: () => void;
    onEdit?: () => void;
    onSetActive?: () => void;
    onDelete?: () => void;
    onCategoryChange?: (category: string) => void;
}

export interface LoadMoreButtonProps {
    onClick: () => void;
}

// ── Dialog props ──

export interface EventFormDialogProps {
    open: boolean;
    event: Event | null; // null = create mode, Event = edit mode
    venueId?: string; // overrides useActiveVenue lookup (e.g., venues-onboarding step 4)
    isSubmitting: boolean;
    onSubmit: (values: EventFormValues) => void;
    onClose: () => void;
    onDelete?: () => void;
    isDeleting?: boolean;
    submitError?: string | null;
}

export interface DeleteEventDialogProps {
    open: boolean;
    eventName: string;
    isSubmitting: boolean;
    submitError: string | null;
    onClose: () => void;
    onConfirm: () => void;
}

export interface ConfirmActivateDialogProps {
    open: boolean;
    activeEventName: string;
    newEventName: string;
    isSubmitting: boolean;
    onClose: () => void;
    onConfirm: () => void;
}

// ── Query Result ──

// Mirrors `FloorMapsQueryResult`: the hook deliberately narrows the TanStack
// Query result so the org-resolution window can fold `isLoading` without having
// to re-declare (or cast) the full discriminated-union `UseQueryResult`.
export interface EventsQueryResult {
    data: Event[] | undefined;
    isLoading: boolean;
    isError: boolean;
    error: FirestoreServiceError | null;
    /** Re-runs the event read — the retry behind the page's error state. */
    refetch: () => void;
}

// ── Event CRUD dialog state ──

export interface EventsCrudReturn {
    eventsQuery: EventsQueryResult;
    /**
     * The ACTIVE venue list read FAILED. Distinct from an empty event list: on
     * this path the page renders the retryable error state instead of "No events
     * found", whose Add Event CTA invites a write into a tenant we could not read.
     */
    venuesError: boolean;
    /**
     * Retries whichever read failed — the venue list when `venuesError`, else the
     * event read itself.
     */
    handleRetry: () => void;
    isFormOpen: boolean;
    editingEvent: Event | null;
    isSubmitting: boolean;
    isActivating: boolean;
    isDeleting: boolean;
    deleteTarget: Event | null;
    createError: string | null;
    deleteError: string | null;
    successMessage: string | null;
    openCreateForm: () => void;
    openEditForm: (event: Event) => void;
    closeForm: () => void;
    handleSubmit: (values: EventFormValues, eventOverride?: Event | null, onSuccess?: () => void) => void;
    openDeleteDialog: (event: Event) => void;
    closeDeleteDialog: () => void;
    handleDeleteConfirm: () => void;
    handleSetActive: (eventId: string) => void;
    handleCategoryChange: (eventId: string, category: string) => void;
    /** Event whose category is being saved from its card. */
    savingCategoryId: string | null;
    clearCreateError: () => void;
    pendingActivateEventId: string | null;
    activeEventToReplace: string;
    newEventToActivate: string;
    openActivateConfirm: (eventId: string, activeEventName: string, newEventName: string) => void;
    closeActivateConfirm: () => void;
    handleActivateConfirm: () => void;
    clearSuccessMessage: () => void;
}
