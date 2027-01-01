import {useCallback, useState} from 'react';

import {
    useEventsByVenue,
    useCreateEvent,
    useUpdateEvent,
    useDeleteEvent,
} from '@/hooks/events.hooks';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import type {Event} from '@/types/firestore';
import type {EventFormValues} from '@modules/events/validation/eventFormSchema';
import {formValuesToCreate, formValuesToUpdate} from '@modules/events/utils/eventMapper';
import type {EventsCrudReturn, EventsQueryResult} from '@modules/events/types';
import {toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';

export function useEventsCrud(): EventsCrudReturn {
    const {id: activeVenueId, organizationId, venuesError, venuesFailure, venuesResolved, refetchVenues} = useActiveVenue();
    const venueId = activeVenueId ?? '';

    // ORG SCOPE (ISSUE-1 fix — never substitute the signed-in user's uid).
    //
    // The rules gate the event read on `resource.data.organizationId`, and the
    // organization is the ACTIVE VENUE's owner uid. For an org-assigned team
    // member (manager / hostess / staff) that owner uid is NOT `user.uid`, so
    // falling back to the operator's own uid issued a cross-tenant org-scoped
    // query on a cold load (hard refresh on /operations/events/add), before
    // `useActiveVenue()` had resolved — and Firestore DENIED it. Client-side
    // navigation only appeared to work because the query was already cached.
    //
    // `organizationId` is therefore `undefined` until the venue resolves; the
    // underlying query is `enabled: !!venueId && !!organizationId`, so it waits.
    //
    // "No org yet" is NOT the same as "still resolving", and `venuesError` is not
    // the settled sentinel: a staff member whose `venueIds` is empty leaves
    // `useVenuesByIds` DISABLED, and a disabled v5 query reports BOTH
    // `isLoading === false` and `isError === false` — so `venuesError` stayed
    // false and this page spun on `<LoadingSpinner/>` forever, with no error, no
    // retry and no escape. `venuesResolved` is the settled-successfully flag that
    // separates that (legitimate, empty) answer from the unresolved window, and
    // `venuesError` still short-circuits a FAILED read — which is settled too and
    // must reach the page as a retryable state, not a loader.
    const isOrgPending = !organizationId && !venuesResolved && !venuesError;

    // ── Queries ──
    const eventsQueryRaw = useEventsByVenue(venueId, organizationId, {includeDraftEvents: true});

    // TanStack Query v5 reports `isLoading === false` for a DISABLED query
    // (`isLoading = isPending && isFetching`), so the org-resolution window
    // would otherwise render as the EMPTY state (or a stale error). Folding the
    // pending condition into `isLoading` keeps `EventsPage`'s single loader gate
    // authoritative — and, as a bonus, stops its `/edit` not-found guard from
    // redirecting while the org is still resolving.
    const eventsQuery: EventsQueryResult = {
        data: eventsQueryRaw.data,
        isLoading: isOrgPending || eventsQueryRaw.isLoading,
        isError: eventsQueryRaw.isError,
        error: eventsQueryRaw.error ?? null,
        refetch: () => {
            void eventsQueryRaw.refetch();
        },
    };

    /**
     * Retries whichever read failed: a denied/timed-out VENUE read (the event
     * query is disabled in that state, so retrying it would be a no-op that left
     * the user stuck on the error state) or the event read itself.
     */
    const handleRetry = useCallback(() => {
        if (venuesError) {
            refetchVenues();

            return;
        }

        void eventsQueryRaw.refetch();
    }, [venuesError, refetchVenues, eventsQueryRaw]);

    // ── Mutations ──
    const createMutation = useCreateEvent();
    const updateMutation = useUpdateEvent();
    const categoryMutation = useUpdateEvent();
    const deleteMutation = useDeleteEvent();

    // ── Dialog state ──
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingEvent, setEditingEvent] = useState<Event | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<Event | null>(null);

    // ── Error state ──
    const [createError, setCreateError] = useState<ShownError | null>(null);
    const [deleteError, setDeleteError] = useState<ShownError | null>(null);

    // ── Success feedback ──
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    const clearSuccessMessage = useCallback(() => setSuccessMessage(null), []);
    const clearCreateError = useCallback(() => setCreateError(null), []);

    // ── Dialog handlers ──

    const openCreateForm = useCallback(() => {
        setCreateError(null);
        setEditingEvent(null);
        setIsFormOpen(true);
    }, []);

    const openEditForm = useCallback((event: Event) => {
        setCreateError(null);
        setEditingEvent(event);
        setIsFormOpen(true);
    }, []);

    const closeForm = useCallback(() => {
        setIsFormOpen(false);
        // Keep editingEvent during exit animation — prevents create-form
        // flash (title/button switching to "Create") while MUI Dialog
        // is still visible during its close transition.
        setCreateError(null);
    }, []);

    // ── Submit handler ──

    const handleSubmit = useCallback(
        (values: EventFormValues, eventOverride?: Event | null, onSuccess?: () => void) => {
            setCreateError(null);

            // eventOverride allows URL-derived state to drive create vs update
            // When provided (from page), use it; otherwise fall back to hook state
            const editEvent = eventOverride !== undefined ? eventOverride : editingEvent;

            if (editEvent) {
                // Update mode — no floor map change for now
                const data = formValuesToUpdate(values);
                updateMutation.mutate(
                    {eventId: editEvent.id, data},
                    {
                        onSuccess: () => {
                            setIsFormOpen(false);
                            setEditingEvent(null);
                            setSuccessMessage('Event updated successfully');
                            onSuccess?.();
                        },
                        onError: (error) => {
                            setCreateError(toShownError(error, 'save-event'));
                        },
                    }
                );
            } else {
                // Create mode
                if (!organizationId) return;

                const data = formValuesToCreate(values, organizationId, venueId);
                createMutation.mutate(data, {
                    onSuccess: () => {
                        setIsFormOpen(false);
                        setSuccessMessage(data.floorMapSnapshotId ? 'Event created with floor map' : 'Event created successfully');
                        onSuccess?.();
                    },
                    onError: (error) => {
                        setCreateError(toShownError(error, 'create-event'));
                    },
                });
            }
        },
        [editingEvent, updateMutation, createMutation, organizationId, venueId]
    );

    const {mutate: saveCategory} = categoryMutation;
    const handleCategoryChange = useCallback((eventId: string, category: string) => {
        setCreateError(null);
        saveCategory({eventId, data: {category}}, {
            onSuccess: () => setSuccessMessage('Category updated'),
            onError: (error) => setCreateError(toShownError(error, 'save-event')),
        });
    }, [saveCategory]);

    // ── Delete handlers ──

    const openDeleteDialog = useCallback((event: Event) => {
        setDeleteError(null);
        setDeleteTarget(event);
    }, []);

    const closeDeleteDialog = useCallback(() => {
        setDeleteTarget(null);
        setDeleteError(null);
    }, []);

    const handleDeleteConfirm = useCallback(() => {
        if (!deleteTarget) return;

        setDeleteError(null);
        deleteMutation.mutate(deleteTarget.id, {
            onSuccess: () => {
                setDeleteTarget(null);
                setSuccessMessage('Event deleted successfully');
            },
            onError: (error) => {
                setDeleteError(toShownError(error, 'delete-event'));
            },
        });
    }, [deleteTarget, deleteMutation]);

    return {
        eventsQuery,
        venuesError,
        venuesFailure,
        handleRetry,
        isFormOpen,
        editingEvent,
        isSubmitting: createMutation.isPending || updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
        deleteTarget,
        createError,
        deleteError,
        successMessage,
        openCreateForm,
        openEditForm,
        closeForm,
        handleSubmit,
        openDeleteDialog,
        closeDeleteDialog,
        handleDeleteConfirm,
        handleCategoryChange,
        savingCategoryId: categoryMutation.isPending ? categoryMutation.variables.eventId : null,
        clearCreateError,
        clearSuccessMessage,
    };
}
