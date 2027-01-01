import {useCallback, useState} from 'react';

import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {completeStep} from '@redux/venue/VenueSlice';
import {useCreateAssignedVenue, useCreateVenue, useUpdateVenue, useDeleteVenue} from '@/hooks/venues.hooks';
import {useUser, useUsersByOrganization} from '@/hooks/users.hooks';
import {isStaffRole} from '@utils/roleUtils';
import type {UseVenueCrudDialogsReturn} from '@modules/venues/types';
import type {CreateVenueFormValues} from '@modules/venues/forms/createVenueSchema';
import type {CreateVenueInput, UpdateVenueInput, Venue} from '@/types/firestore';
import {toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';

function venueDetails(values: CreateVenueFormValues): Omit<CreateVenueInput, 'ownerId' | 'organizationId'> {
    return {
        name: values.name,
        type: values.type,
        address: values.address,
        active: values.active,
        dayToDayBusiness: values.dayToDayBusiness,
        ...(values.defaultFloorCount ? {defaultFloorCount: values.defaultFloorCount} : {}),
        ...(values.timeZone ? {timeZone: values.timeZone} : {}),
        ...(values.serviceHours ? {serviceHours: values.serviceHours} : {}),
    };
}

/**
 * Owns the create/edit venue dialog state and its CRUD mutations.
 * Extracted verbatim from VenuesPage so both /venues and /onboarding
 * share one dialog implementation.
 */
export function useVenueCrudDialogs(): UseVenueCrudDialogsReturn {
    const dispatch = useAppDispatch();
    const user = useAppSelector(selectUser);
    const createVenue = useCreateVenue();
    const createAssignedVenue = useCreateAssignedVenue();
    const updateVenue = useUpdateVenue();
    const deleteVenue = useDeleteVenue();

    // A team member adds venues for the owner of their organization.
    const {data: profile} = useUser(user?.uid);
    const memberOrgId = profile && isStaffRole(profile.role) ? profile.organizationId : null;
    const {data: orgUsers} = useUsersByOrganization(memberOrgId);
    const owners = (orgUsers ?? []).filter(({role}) => role === 'venue_owner');
    const orgOwnerId = (owners.find(({id}) => id === memberOrgId) ?? owners[0])?.id;

    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingVenue, setEditingVenue] = useState<Venue | undefined>(undefined);
    const [submitError, setSubmitError] = useState<ShownError | null>(null);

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

            const onError = (err: Error) => setSubmitError(toShownError(err, 'create-venue'));

            if (memberOrgId) {
                if (!orgOwnerId) {
                    setSubmitError('The venue owner could not be loaded. Please try again.');

                    return;
                }

                createAssignedVenue.mutate(
                    {data: {ownerId: orgOwnerId, organizationId: memberOrgId, ...venueDetails(values)}, userId: user.uid},
                    {onSuccess: handleCloseDialog, onError}
                );

                return;
            }

            const input: CreateVenueInput = {
                ownerId: user.uid,
                organizationId: user.uid,
                ...venueDetails(values),
            };

            createVenue.mutate(input, {
                onSuccess: () => {
                    dispatch(completeStep(1));
                    handleCloseDialog();
                },
                onError,
            });
        },
        [user, memberOrgId, orgOwnerId, createVenue, createAssignedVenue, handleCloseDialog, dispatch]
    );

    const handleUpdateVenue = useCallback(
        (values: CreateVenueFormValues) => {
            if (!editingVenue) return;

            const input: UpdateVenueInput = {
                ...venueDetails(values),
            };

            updateVenue.mutate(
                {venueId: editingVenue.id, data: input},
                {
                    onSuccess: () => {
                        handleCloseDialog();
                    },
                    onError: (err) => {
                        setSubmitError(toShownError(err, 'save-venue'));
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
                setSubmitError(toShownError(err, 'delete-venue'));
            },
        });
    }, [editingVenue, deleteVenue, handleCloseDialog]);

    return {
        dialogOpen,
        editingVenue,
        submitError,
        isEditMode,
        isSubmittingVenue: createVenue.isPending || createAssignedVenue.isPending || updateVenue.isPending,
        isDeletingVenue: deleteVenue.isPending,
        openCreateDialog,
        openEditDialog,
        handleCloseDialog,
        handleSubmitVenue: isEditMode ? handleUpdateVenue : handleCreateVenue,
        handleDeleteVenue,
    };
}
