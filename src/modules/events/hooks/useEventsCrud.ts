import {useCallback, useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';

import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {
    useEventsByVenue,
    useCreateEvent,
    useUpdateEvent,
    useDeleteEvent,
    useSetActiveEvent,
} from '@/hooks/events.hooks';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {eventKeys} from '@/hooks/queryKeys';
import type {Event, EventStatus} from '@/types/firestore';
import type {EventFormValues} from '@modules/events/validation/eventFormSchema';
import {formValuesToCreate, formValuesToUpdate} from '@modules/events/utils/eventMapper';
import type {EventsCrudReturn} from '@modules/events/types';

export function useEventsCrud(): EventsCrudReturn {
    const user = useAppSelector(selectUser);
    const {id: activeVenueId} = useActiveVenue();
    const organizationId = user?.uid ?? '';
    const venueId = activeVenueId ?? '';

    // ── Queries ──
    const eventsQuery = useEventsByVenue(venueId);

    // ── Mutations ──
    const createMutation = useCreateEvent();
    const updateMutation = useUpdateEvent();
    const deleteMutation = useDeleteEvent();
    const setActiveMutation = useSetActiveEvent();
    const queryClient = useQueryClient();

    // ── Dialog state ──
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingEvent, setEditingEvent] = useState<Event | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<Event | null>(null);

    // ── Error state ──
    const [createError, setCreateError] = useState<string | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    // ── Success feedback ──
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    const clearSuccessMessage = useCallback(() => setSuccessMessage(null), []);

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
        (values: EventFormValues) => {
            setCreateError(null);

            if (editingEvent) {
                // Update mode — no floor map change for now
                const data = formValuesToUpdate(values);
                updateMutation.mutate(
                    {eventId: editingEvent.id, data},
                    {
                        onSuccess: () => {
                            setIsFormOpen(false);
                            setEditingEvent(null);
                            setSuccessMessage('Event updated successfully');
                        },
                        onError: (error) => {
                            setCreateError(error.message);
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
                    },
                    onError: (error) => {
                        setCreateError(error.message);
                    },
                });
            }
        },
        [editingEvent, updateMutation, createMutation, organizationId, venueId]
    );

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
                setDeleteError(error.message);
            },
        });
    }, [deleteTarget, deleteMutation]);

    const handleSetActive = useCallback(
        (eventId: string) => {
            setCreateError(null);

            const queryKey = eventKeys.byVenue(venueId);
            const previous = queryClient.getQueryData<Event[]>(queryKey);
            const targetEvent = previous?.find((e) => e.id === eventId);

            if (!targetEvent) return;

            const isBeingActivated = !targetEvent.isActive;

            // Safety check: don't activate past events
            if (isBeingActivated) {
                const today = new Date().toISOString().split('T')[0];
                const eventDay = targetEvent.startDate?.split('T')[0] ?? today;

                if (eventDay < today) {
                    setCreateError('Cannot activate past events');

                    return;
                }
            }

            // Optimistic update
            queryClient.setQueryData(queryKey, (old: Event[] | undefined) => {
                if (!old) return old;

                return old.map((evt) => {
                    if (evt.id === eventId) {
                        if (isBeingActivated) {
                            return {
                                ...evt,
                                isActive: true,
                                status: 'confirmed' as EventStatus,
                                previousStatus: evt.status,
                            };
                        }

                        return {
                            ...evt,
                            isActive: false,
                            status: (evt.previousStatus || 'draft') as EventStatus,
                            previousStatus: null,
                        };
                    }

                    // If activating, deactivate any other active event
                    if (isBeingActivated && evt.isActive) {
                        return {
                            ...evt,
                            isActive: false,
                            status: (evt.previousStatus || 'draft') as EventStatus,
                            previousStatus: null,
                        };
                    }

                    return evt;
                });
            });

            setActiveMutation.mutate(
                {venueId, eventId},
                {
                    onSuccess: () => {
                        setSuccessMessage('Event status updated');
                    },
                    onError: (error) => {
                        // Rollback to previous state
                        if (previous) {
                            queryClient.setQueryData(queryKey, previous);
                        }
                        setCreateError(error.message);
                    },
                }
            );
        },
        [setActiveMutation, venueId, queryClient]
    );

    return {
        eventsQuery,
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
        handleSetActive,
        clearSuccessMessage,
    };
}
