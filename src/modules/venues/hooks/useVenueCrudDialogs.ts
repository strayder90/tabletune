import {useCallback, useState} from 'react';

import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {completeStep} from '@redux/venue/VenueSlice';
import {useCreateVenue, useUpdateVenue, useDeleteVenue} from '@/hooks/venues.hooks';
import {useCreateUser} from '@/hooks/users.hooks';
import type {UseVenueCrudDialogsReturn} from '@modules/venues/types';
import type {CreateVenueFormValues} from '@modules/venues/forms/createVenueSchema';
import type {CreateAppUserInput, CreateVenueInput, UpdateVenueInput, Venue, VenueType} from '@/types/firestore';

/**
 * Owns the create/edit venue dialog state and its CRUD mutations.
 * Extracted verbatim from VenuesPage so both /venues and /onboarding
 * share one dialog implementation.
 */
export function useVenueCrudDialogs(): UseVenueCrudDialogsReturn {
    const dispatch = useAppDispatch();
    const user = useAppSelector(selectUser);
    const createVenue = useCreateVenue();
    const updateVenue = useUpdateVenue();
    const deleteVenue = useDeleteVenue();

    // Create owner's user doc for rules consistency
    // (silent — no error surfaced to user)
    const createOwnerUser = useCreateUser();

    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingVenue, setEditingVenue] = useState<Venue | undefined>(undefined);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const isEditMode = editingVenue !== undefined;

    const openCreateDialog = useCallback(() => {
        setEditingVenue(undefined);
        setDialogOpen(true);
        setSubmitError(null);
    }, []);

    const openEditDialog = useCallback((venue: Venue) => {
        setEditingVenue(venue);
        setDialogOpen(true);
        setSubmitError(null);
    }, []);

    const handleCloseDialog = useCallback(() => {
        setDialogOpen(false);
        setEditingVenue(undefined);
        setSubmitError(null);
    }, []);

    const handleCreateVenue = useCallback(
        (values: CreateVenueFormValues) => {
            if (!user?.uid) {
                setSubmitError('You must be signed in to create a venue.');

                return;
            }

            const input: CreateVenueInput = {
                ownerId: user.uid,
                organizationId: user.uid,
                name: values.name,
                type: values.type as VenueType,
                address: values.address,
                active: values.active,
            };

            createVenue.mutate(input, {
                onSuccess: () => {
                    dispatch(completeStep(1));
                    handleCloseDialog();

                    // Create owner's user doc for rules consistency
                    // (silent — no error surfaced to user)
                    const ownerInput: CreateAppUserInput = {
                        organizationId: user.uid,
                        firstName: 'Venue',
                        lastName: 'Owner',
                        email: user.email ?? '',
                        role: 'venue_owner',
                    };
                    createOwnerUser.mutate({userId: user.uid, data: ownerInput});
                },
                onError: (err) => {
                    setSubmitError(err.message);
                },
            });
        },
        [user, createVenue, createOwnerUser, handleCloseDialog, dispatch]
    );

    const handleUpdateVenue = useCallback(
        (values: CreateVenueFormValues) => {
            if (!editingVenue) return;

            const input: UpdateVenueInput = {
                name: values.name,
                type: values.type as VenueType,
                address: values.address,
                active: values.active,
            };

            updateVenue.mutate(
                {venueId: editingVenue.id, data: input},
                {
                    onSuccess: () => {
                        handleCloseDialog();
                    },
                    onError: (err) => {
                        setSubmitError(err.message);
                    },
                }
            );
        },
        [editingVenue, updateVenue, handleCloseDialog]
    );

    const handleDeleteVenue = useCallback(() => {
        if (!editingVenue) return;

        deleteVenue.mutate(editingVenue.id, {
            onSuccess: () => {
                handleCloseDialog();
            },
            onError: (err) => {
                setSubmitError(err.message);
            },
        });
    }, [editingVenue, deleteVenue, handleCloseDialog]);

    return {
        dialogOpen,
        editingVenue,
        submitError,
        isEditMode,
        isSubmittingVenue: createVenue.isPending || updateVenue.isPending,
        isDeletingVenue: deleteVenue.isPending,
        openCreateDialog,
        openEditDialog,
        handleCloseDialog,
        handleSubmitVenue: isEditMode ? handleUpdateVenue : handleCreateVenue,
        handleDeleteVenue,
    };
}
