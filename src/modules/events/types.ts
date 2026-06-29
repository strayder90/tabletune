import type {UseQueryResult} from '@tanstack/react-query';

import type {Event} from '@/types/firestore';
import type {FirestoreServiceError} from '@/services/errors';
import type {EventFormValues} from '@modules/events/validation/eventFormSchema';

// ── Tab types ──

export type EventTab = 'upcoming' | 'all' | 'past';

// ── Display accent colors ──

export type EventAccentColor = 'blue' | 'orange' | 'green' | 'purple';

// ── Display category ──

export type EventDisplayCategory = 'entertainment' | 'business' | 'food_drink' | 'special_event';

// ── Display status ──

export type EventDisplayStatus = 'confirmed' | 'planning' | 'cancelled' | 'completed';

// ── Display data model ──

export interface EventDateBlock {
    month: string;
    day: string;
    accent: EventAccentColor;
}

export interface EventDisplayData {
    id: string;
    name: string;
    category: EventDisplayCategory;
    dateIso: string;
    startTime: string;
    endTime: string;
    date: EventDateBlock;
    dateTime: string;
    venue: string;
    status: EventDisplayStatus;
    guestsConfirmed: number;
    guestsTotal: number;
    hasFloorMap: boolean;
}

// ── Filter state ──

export interface FilterState {
    statusFilters: EventDisplayStatus[];
    categoryFilters: EventDisplayCategory[];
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
    onClick?: () => void;
    onEdit?: () => void;
    onDelete?: () => void;
}

export interface LoadMoreButtonProps {
    onClick: () => void;
}

// ── Dialog props ──

export interface EventFormDialogProps {
    open: boolean;
    event: Event | null; // null = create mode, Event = edit mode
    isSubmitting: boolean;
    venues: {id: string; name: string}[];
    ownerId: string | undefined;
    onSubmit: (values: EventFormValues) => void;
    onClose: () => void;
    onDelete?: () => void;
    isDeleting?: boolean;
}

export interface DeleteEventDialogProps {
    open: boolean;
    eventName: string;
    isSubmitting: boolean;
    submitError: string | null;
    onClose: () => void;
    onConfirm: () => void;
}

// ── Event CRUD dialog state ──

export interface EventsCrudReturn {
    eventsQuery: UseQueryResult<Event[], FirestoreServiceError>;
    isFormOpen: boolean;
    editingEvent: Event | null;
    isSubmitting: boolean;
    isDeleting: boolean;
    deleteTarget: Event | null;
    createError: string | null;
    deleteError: string | null;
    successMessage: string | null;
    openCreateForm: () => void;
    openEditForm: (event: Event) => void;
    closeForm: () => void;
    handleSubmit: (values: EventFormValues) => void;
    openDeleteDialog: (event: Event) => void;
    closeDeleteDialog: () => void;
    handleDeleteConfirm: () => void;
    clearSuccessMessage: () => void;
}
