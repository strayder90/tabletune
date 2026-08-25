import {useCallback, useEffect, useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {Box} from '@mui/material';

import CreateVenueDialog from '@modules/venues/components/CreateVenueDialog';
import VenuesOnboarding from '@modules/venues/components/VenuesOnboarding';
import VenuesLoadingState from '@modules/venues/components/VenuesLoadingState';
import VenuesErrorState from '@modules/venues/components/VenuesErrorState';
import CreateStaffDialog from '@modules/staff/components/CreateStaffDialog';
import CreateFloorMapDialog from '@modules/floors/components/CreateFloorMapDialog';
import EventFormDialog from '@modules/events/components/EventFormDialog';
import ErrorDialog from '@modules/app/components/ErrorDialog';
import {getErrorMessage} from '@modules/app/utils/errorMessages';
import {formValuesToCreate} from '@modules/events/utils/eventMapper';
import {useVenueCrudDialogs} from '@modules/venues/hooks/useVenueCrudDialogs';
import {useEnsureOwnerDoc} from '@modules/venues/hooks/useEnsureOwnerDoc';
import {useVenuesQuery} from '@modules/venues/hooks/useVenuesQuery';
import {useCreateFloorMap, useFloorMapsByVenue, useUpdateFloorMap} from '@/hooks/floorMaps.hooks';
import {useCreateEvent} from '@/hooks/events.hooks';
import {useCreateUserAutoId} from '@/hooks/users.hooks';
import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {selectIsOnboardingComplete} from '@redux/venue/venueSelectors';
import {completeStep, setCompletedSteps} from '@redux/venue/VenueSlice';
import type {CreateFloorMapFormValues} from '@modules/floors/types';
import type {CreateStaffInput} from '@modules/staff/types';
import type {EventFormValues} from '@modules/events/validation/eventFormSchema';
import type {CreateAppUserInput, UserRole} from '@/types/firestore';

function VenuesOnboardingPage() {
    const {venues, isLoading, error, refetch} = useVenuesQuery();
    const dispatch = useAppDispatch();
    const user = useAppSelector(selectUser);
    const isOnboardingComplete = useAppSelector(selectIsOnboardingComplete);
    const createFloorMap = useCreateFloorMap();
    const updateFloorMap = useUpdateFloorMap();
    const createEvent = useCreateEvent();

    // Sort venues A-Z by name (case-insensitive, locale-aware)
    const sortedVenues = useMemo(() => {
        if (!venues) return [];

        return [...venues].sort((a, b) => a.name.localeCompare(b.name, undefined, {sensitivity: 'base'}));
    }, [venues]);

    const navigate = useNavigate();
    const createUser = useCreateUserAutoId();

    const venueDialogs = useVenueCrudDialogs();
    const {
        openCreateDialog,
        openEditDialog,
        dialogOpen,
        editingVenue,
        submitError,
        isEditMode,
        isSubmittingVenue,
        isDeletingVenue,
        handleCloseDialog,
        handleSubmitVenue,
        handleDeleteVenue,
    } = venueDialogs;

    useEnsureOwnerDoc(sortedVenues);

    const [staffDialogOpen, setStaffDialogOpen] = useState(false);
    const [staffErrorDialog, setStaffErrorDialog] = useState<{message: string} | null>(null);
    const [floorDialogOpen, setFloorDialogOpen] = useState(false);
    const [floorSubmitError, setFloorSubmitError] = useState<string | null>(null);
    const [eventDialogOpen, setEventDialogOpen] = useState(false);
    const [eventSubmitError, setEventSubmitError] = useState<string | null>(null);

    const {data: venueFloorMaps} = useFloorMapsByVenue(sortedVenues[0]?.id ?? '');
    const activeFloorMap = venueFloorMaps?.[0];

    // Onboarding finished elsewhere (e.g. all steps completed via dialogs) — leave
    useEffect(() => {
        if (isOnboardingComplete) {
            navigate('/venues', {replace: true});
        }
    }, [isOnboardingComplete, navigate]);

    const handleStepClick = useCallback((stepNumber: number) => {
        if (stepNumber === 2) {
            // Step 2 — open the same create-floor dialog as /floor-maps 'Add Floor';
            // step completes only after a successful floor creation (see handleFloorDialogSubmit)
            if (sortedVenues[0]) {
                setFloorSubmitError(null);
                setFloorDialogOpen(true);
            }
        } else if (stepNumber === 3) {
            setStaffDialogOpen(true);
        } else if (stepNumber === 4) {
            // Step 4 — open the same event creation dialog as the events module
            if (sortedVenues[0]) {
                setEventSubmitError(null);
                setEventDialogOpen(true);
            }
        }
    }, [sortedVenues]);

    const handleSkipStep = useCallback(
        (stepNumber: number) => {
            if (stepNumber === 4) {
                dispatch(completeStep(4));
                navigate('/venues');
            }
        },
        [dispatch, navigate]
    );

    // Go to Venues = explicit skip: force-complete remaining steps so the
    // /venues guard admits the user (persisted — survives refresh).
    const handleGoToVenues = useCallback(() => {
        dispatch(setCompletedSteps([1, 2, 3, 4]));
    }, [dispatch]);

    const handleViewVenue = useCallback(() => {
        const firstVenue = sortedVenues[0];

        if (firstVenue) {
            openEditDialog(firstVenue);
        } else {
            openCreateDialog();
        }
    }, [sortedVenues, openEditDialog, openCreateDialog]);

    const handleViewFloor = useCallback(() => {
        if (!sortedVenues[0]) return;

        setFloorSubmitError(null);
        setFloorDialogOpen(true);
    }, [sortedVenues]);

    const handleCloseStaffDialog = useCallback(() => {
        setStaffDialogOpen(false);
        setStaffErrorDialog(null);
    }, []);

    const handleFloorDialogSubmit = useCallback(
        (data: CreateFloorMapFormValues) => {
            const firstVenue = sortedVenues[0];

            if (!firstVenue || !user?.uid) return;

            setFloorSubmitError(null);

            // Existing floor → edit mode: update in place (legacy users who completed step 2
            // without a floor fall through to the create branch below)
            if (activeFloorMap) {
                updateFloorMap.mutate(
                    {
                        mapId: activeFloorMap.id,
                        data: {
                            name: data.name.trim(),
                            canvasWidth: data.canvasWidth,
                            canvasHeight: data.canvasHeight,
                            gridStep: data.gridStep,
                            backgroundColor: data.backgroundColor,
                        },
                    },
                    {
                        onSuccess: () => setFloorDialogOpen(false),
                        onError: (err) => {
                            setFloorSubmitError(err.message);
                        },
                    }
                );

                return;
            }

            createFloorMap.mutate(
                {
                    venueId: firstVenue.id,
                    organizationId: firstVenue.organizationId,
                    name: data.name.trim(),
                    activeMap: true,
                    canvasWidth: data.canvasWidth,
                    canvasHeight: data.canvasHeight,
                    gridStep: data.gridStep,
                    backgroundColor: data.backgroundColor || '#333333',
                    createdBy: user.uid,
                },
                {
                    onSuccess: () => {
                        dispatch(completeStep(2));
                        setFloorDialogOpen(false);
                    },
                    onError: (err) => {
                        setFloorSubmitError(err.message);
                    },
                }
            );
        },
        [sortedVenues, user, activeFloorMap, updateFloorMap, createFloorMap, dispatch]
    );

    // Step 4 — create the event through the shared events-module dialog.
    // Success completes the step but does NOT navigate: only Skip routes to /venues.
    const handleCreateEvent = useCallback(
        (values: EventFormValues) => {
            const firstVenue = sortedVenues[0];

            if (!firstVenue || !user?.uid) return;

            setEventSubmitError(null);

            createEvent.mutate(formValuesToCreate(values, user.uid, firstVenue.id), {
                onSuccess: () => {
                    dispatch(completeStep(4));
                    setEventDialogOpen(false);
                },
                onError: (err) => {
                    setEventSubmitError(err.message);
                },
            });
        },
        [sortedVenues, user, createEvent, dispatch]
    );

    const handleCreateStaff = useCallback(
        (data: CreateStaffInput) => {
            if (!user?.uid) return;

            const input: CreateAppUserInput = {
                organizationId: user.uid,
                firstName: data.firstName,
                lastName: data.lastName,
                email: data.email,
                role: data.role as UserRole,
                venueIds: [data.venueId],
            };

            createUser.mutate(input, {
                onSuccess: () => {
                    dispatch(completeStep(3));
                    handleCloseStaffDialog();
                },
                onError: (err) => {
                    setStaffErrorDialog({message: getErrorMessage(err)});
                },
            });
        },
        [user, createUser, dispatch, handleCloseStaffDialog]
    );

    const handleRetry = useCallback(() => {
        refetch();
    }, [refetch]);

    // Loading state — new users get the onboarding skeleton
    if (isLoading) {
        return <VenuesLoadingState count={3} isEmpty />;
    }

    // Error state
    if (error) {
        return (
            <Box sx={{p: {xs: 2, md: 3}}}>
                <VenuesErrorState error={error} onRetry={handleRetry} />
            </Box>
        );
    }

    // Render: onboarding wizard + its step dialogs
    return (
        <>
            <VenuesOnboarding
                onCreateClick={openCreateDialog}
                onStepClick={handleStepClick}
                onSkipStep={handleSkipStep}
                onViewVenue={handleViewVenue}
                onViewFloor={handleViewFloor}
                onGoToVenues={handleGoToVenues}
            />
            <CreateVenueDialog
                key={editingVenue?.id ?? 'create'}
                open={dialogOpen}
                onClose={handleCloseDialog}
                onSubmit={handleSubmitVenue}
                isSubmitting={isSubmittingVenue}
                submitError={submitError}
                venue={isEditMode ? editingVenue : undefined}
                onDelete={isEditMode ? handleDeleteVenue : undefined}
                isDeleting={isDeletingVenue}
            />
            <CreateStaffDialog
                open={staffDialogOpen}
                onClose={handleCloseStaffDialog}
                onSubmit={handleCreateStaff}
                isSubmitting={createUser.isPending}
                venues={sortedVenues?.map(v => ({id: v.id, name: v.name}))}
            />
            <CreateFloorMapDialog
                open={floorDialogOpen}
                onClose={() => setFloorDialogOpen(false)}
                onSubmit={handleFloorDialogSubmit}
                isSubmitting={createFloorMap.isPending || updateFloorMap.isPending}
                submitError={floorSubmitError}
                floorMap={activeFloorMap ?? undefined}
            />
            <EventFormDialog
                open={eventDialogOpen}
                event={null}
                venueId={sortedVenues[0]?.id}
                isSubmitting={createEvent.isPending}
                onSubmit={handleCreateEvent}
                onClose={() => setEventDialogOpen(false)}
                submitError={eventSubmitError}
            />
            <ErrorDialog
                open={staffErrorDialog !== null}
                message={staffErrorDialog?.message ?? ''}
                onCancel={() => setStaffErrorDialog(null)}
                onBackToPage={() => {
                    setStaffErrorDialog(null);
                    navigate('/');
                }}
            />
        </>
    );
}

export default VenuesOnboardingPage;
