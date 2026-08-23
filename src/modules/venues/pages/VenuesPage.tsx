import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {Box, Grid, LinearProgress} from '@mui/material';

import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import CreateVenueDialog from '@modules/venues/components/CreateVenueDialog';
import VenuesHeader from '@modules/venues/components/VenuesHeader';
import VenuesTable from '@modules/venues/components/VenuesTable';
import VenueCard from '@modules/venues/components/VenueCard';
import VenuesOnboarding from '@modules/venues/components/VenuesOnboarding';
import VenuesLoadingState from '@modules/venues/components/VenuesLoadingState';
import VenuesErrorState from '@modules/venues/components/VenuesErrorState';
import CreateStaffDialog from '@modules/staff/components/CreateStaffDialog';
import CreateFloorMapDialog from '@modules/floors/components/CreateFloorMapDialog';
import EventFormDialog from '@modules/events/components/EventFormDialog';
import {useVenuesQuery} from '@modules/venues/hooks/useVenuesQuery';
import {useSelectVenue} from '@modules/venues/hooks/useSelectVenue';
import {useCreateVenue, useUpdateVenue, useDeleteVenue} from '@/hooks/venues.hooks';
import {useCreateFloorMap, useFloorMapsByVenue, useUpdateFloorMap} from '@/hooks/floorMaps.hooks';
import {useCreateEvent} from '@/hooks/events.hooks';
import {useCreateUser, useCreateUserAutoId} from '@/hooks/users.hooks';
import ErrorDialog from '@modules/app/components/ErrorDialog';
import {getErrorMessage} from '@modules/app/utils/errorMessages';
import {formValuesToCreate} from '@modules/events/utils/eventMapper';
import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {selectHasVenues, selectIsOnboardingComplete} from '@redux/venue/venueSelectors';
import {completeStep} from '@redux/venue/VenueSlice';
import type {CreateVenueFormValues} from '@modules/venues/forms/createVenueSchema';
import type {CreateFloorMapFormValues} from '@modules/floors/types';
import type {CreateStaffInput} from '@modules/staff/types';
import type {EventFormValues} from '@modules/events/validation/eventFormSchema';
import type {CreateAppUserInput, CreateVenueInput, UpdateVenueInput, UserRole, Venue, VenueType} from '@/types/firestore';

function VenuesPage() {
    const {venues, isLoading, isFetching, error, refetch} = useVenuesQuery();
    const selectVenue = useSelectVenue();
    const dispatch = useAppDispatch();
    const user = useAppSelector(selectUser);
    const hasVenues = useAppSelector(selectHasVenues);
    const isOnboardingComplete = useAppSelector(selectIsOnboardingComplete);
    const createVenue = useCreateVenue();
    const updateVenue = useUpdateVenue();
    const deleteVenue = useDeleteVenue();
    const createFloorMap = useCreateFloorMap();
    const updateFloorMap = useUpdateFloorMap();
    const createEvent = useCreateEvent();

    const isTableBusy = (createVenue.isPending || updateVenue.isPending || deleteVenue.isPending) || (isFetching && !!venues);

    // Sort venues A-Z by name (case-insensitive, locale-aware)
    const sortedVenues = useMemo(() => {
        if (!venues) return [];

        return [...venues].sort((a, b) => a.name.localeCompare(b.name, undefined, {sensitivity: 'base'}));
    }, [venues]);

    const navigate = useNavigate();
    const createUser = useCreateUserAutoId();
    const createOwnerUser = useCreateUser();
    const ownerDocAttempted = useRef(false);

    // Ensure the venue owner has a user doc in Firestore.
    // Without this, rules cannot resolve getUserRole() / getUserOrgId().
    useEffect(() => {
        if (user?.uid && sortedVenues.length > 0 && !ownerDocAttempted.current) {
            ownerDocAttempted.current = true;

            const ownerInput: CreateAppUserInput = {
                organizationId: user.uid,
                firstName: 'Venue',
                lastName: 'Owner',
                email: user.email ?? '',
                role: 'venue_owner',
            };
            createOwnerUser.mutate({userId: user.uid, data: ownerInput});
        }
    }, [user, sortedVenues, createOwnerUser]);

    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingVenue, setEditingVenue] = useState<Venue | undefined>(undefined);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [staffDialogOpen, setStaffDialogOpen] = useState(false);
    const [staffErrorDialog, setStaffErrorDialog] = useState<{message: string} | null>(null);
    const [onboardingDismissed, setOnboardingDismissed] = useState(false);
    const [floorDialogOpen, setFloorDialogOpen] = useState(false);
    const [floorSubmitError, setFloorSubmitError] = useState<string | null>(null);
    const [eventDialogOpen, setEventDialogOpen] = useState(false);
    const [eventSubmitError, setEventSubmitError] = useState<string | null>(null);

    const {data: venueFloorMaps} = useFloorMapsByVenue(sortedVenues[0]?.id ?? '');
    const activeFloorMap = venueFloorMaps?.[0];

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

    const handleRetry = useCallback(() => {
        refetch();
    }, [refetch]);

    const dialogSubmitHandler = isEditMode ? handleUpdateVenue : handleCreateVenue;

    // Loading state — show skeleton based on known user status
    if (isLoading) {
        // Existing users (hasVenues persisted as true) get table skeleton immediately
        // New users get onboarding skeleton; handles brief migration window
        const showOnboardingSkeleton = !isOnboardingComplete && hasVenues !== true;

        return <VenuesLoadingState count={3} isEmpty={showOnboardingSkeleton} />;
    }

    // Error state
    if (error) {
        return (
            <Box sx={{p: {xs: 2, md: 3}}}>
                <VenuesErrorState error={error} onRetry={handleRetry} />
            </Box>
        );
    }

    // Onboarding — show until all steps are completed OR the user explicitly opted out
    // via the welcome page's "Go to Venues" button (session-scoped: refresh resets it)
    if (!isOnboardingComplete && !onboardingDismissed) {
        return (
            <>
                <VenuesOnboarding
                    onCreateClick={openCreateDialog}
                    onStepClick={handleStepClick}
                    onSkipStep={handleSkipStep}
                    onViewVenue={handleViewVenue}
                    onViewFloor={handleViewFloor}
                    onGoToVenues={() => setOnboardingDismissed(true)}
                />
                <CreateVenueDialog
                    key={isEditMode ? editingVenue.id : 'create'}
                    open={dialogOpen}
                    onClose={handleCloseDialog}
                    onSubmit={dialogSubmitHandler}
                    isSubmitting={createVenue.isPending || updateVenue.isPending}
                    submitError={submitError}
                    venue={isEditMode ? editingVenue : undefined}
                    onDelete={isEditMode ? handleDeleteVenue : undefined}
                    isDeleting={deleteVenue.isPending}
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

    // Render: Desktop table + Mobile cards
    return (
        <PageShell>
            <VenuesHeader onCreateClick={openCreateDialog} venueCount={sortedVenues.length} />
            {/* Scrollable content — no bottom nav on /venues, so no MOBILE_NAV_LIFT reserve */}
            <PageScrollArea withNavReserve={false} containerSx={{pb: {xs: 3, md: 4}}}>
                    {isTableBusy ? (
                        <LinearProgress sx={{borderRadius: 1}} />
                    ) : (
                        <>
                            {/* Desktop/Tablet: Table */}
                            <Box sx={{display: {xs: 'none', md: 'block'}}}>
                                <VenuesTable
                                    venues={sortedVenues}
                                    onVenueClick={selectVenue}
                                    isLoading={false}
                                    error={null}
                                    selectedVenueId={editingVenue?.id}
                                    onEditVenue={openEditDialog}
                                />
                            </Box>

                            {/* Mobile: Card Grid */}
                            <Grid container spacing={2} sx={{display: {xs: 'flex', md: 'none'}}}>
                                {sortedVenues.map(venue => (
                                    <Grid key={venue.id} size={{xs: 12}}>
                                        <VenueCard
                                            venue={venue}
                                            onSelectClick={selectVenue}
                                            isSelecting={false}
                                            onEditVenue={openEditDialog}
                                        />
                                    </Grid>
                                ))}
                            </Grid>
                        </>
                    )}
                </PageScrollArea>

            <CreateVenueDialog
                key={isEditMode ? editingVenue.id : 'create'}
                open={dialogOpen}
                onClose={handleCloseDialog}
                onSubmit={dialogSubmitHandler}
                isSubmitting={createVenue.isPending || updateVenue.isPending}
                submitError={submitError}
                venue={isEditMode ? editingVenue : undefined}
                onDelete={isEditMode ? handleDeleteVenue : undefined}
                isDeleting={deleteVenue.isPending}
            />
        </PageShell>
    );
}

export default VenuesPage;
