import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {Box, Container, Grid, LinearProgress} from '@mui/material';

import CreateVenueDialog from '@modules/venues/components/CreateVenueDialog';
import VenuesHeader from '@modules/venues/components/VenuesHeader';
import VenuesTable from '@modules/venues/components/VenuesTable';
import VenueCard from '@modules/venues/components/VenueCard';
import VenuesOnboarding from '@modules/venues/components/VenuesOnboarding';
import VenuesLoadingState from '@modules/venues/components/VenuesLoadingState';
import VenuesErrorState from '@modules/venues/components/VenuesErrorState';
import CreateStaffDialog from '@modules/staff/components/CreateStaffDialog';
import {useVenuesQuery} from '@modules/venues/hooks/useVenuesQuery';
import {useSelectVenue} from '@modules/venues/hooks/useSelectVenue';
import {useCreateVenue, useUpdateVenue, useDeleteVenue} from '@/hooks/venues.hooks';
import {useCreateUser, useCreateUserAutoId} from '@/hooks/users.hooks';
import ErrorDialog from '@modules/app/components/ErrorDialog';
import {getErrorMessage} from '@modules/app/utils/errorMessages';
import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {selectHasVenues, selectIsOnboardingComplete} from '@redux/venue/venueSelectors';
import {completeStep} from '@redux/venue/VenueSlice';
import type {CreateVenueFormValues} from '@modules/venues/forms/createVenueSchema';
import type {CreateStaffInput} from '@modules/staff/types';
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
            // Step 2 (floor map creation) — handled in the new floors module at /floor-maps
            dispatch(completeStep(2));
        } else if (stepNumber === 3) {
            setStaffDialogOpen(true);
        }
    }, [dispatch]);

    const handleSkipStep = useCallback(
        (stepNumber: number) => {
            if (stepNumber === 4) {
                dispatch(completeStep(4));
                navigate('/venues');
            }
        },
        [dispatch, navigate]
    );

    const handleCloseStaffDialog = useCallback(() => {
        setStaffDialogOpen(false);
        setStaffErrorDialog(null);
    }, []);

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

    // Onboarding — show until all steps are completed (even if venues exist)
    if (!isOnboardingComplete) {
        return (
            <>
                <VenuesOnboarding onCreateClick={openCreateDialog} onStepClick={handleStepClick} onSkipStep={handleSkipStep} />
                <CreateVenueDialog
                    open={dialogOpen}
                    onClose={handleCloseDialog}
                    onSubmit={dialogSubmitHandler}
                    isSubmitting={createVenue.isPending}
                    submitError={submitError}
                />
                <CreateStaffDialog
                    open={staffDialogOpen}
                    onClose={handleCloseStaffDialog}
                    onSubmit={handleCreateStaff}
                    isSubmitting={createUser.isPending}
                    venues={sortedVenues?.map(v => ({id: v.id, name: v.name}))}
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
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']},
                overflow: 'hidden',
                background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
            }}
        >
            {/* Fixed header */}
            <Box sx={{flexShrink: 0, overflow: 'visible'}}>
                <Container maxWidth='lg' sx={[{pt: {xs: 2, md: 3}}, {pt: {xs: 'calc(16px + env(safe-area-inset-top))', md: 3}}]}>
                    <VenuesHeader onCreateClick={openCreateDialog} venueCount={sortedVenues.length} />
                </Container>
            </Box>
            {/* Scrollable content — no bottom nav on /venues, so no MOBILE_NAV_LIFT reserve */}
            <Box sx={{flex: 1, overflowY: 'auto'}}>
                <Container maxWidth='lg' sx={{pb: {xs: 3, md: 4}}}>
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
                </Container>
            </Box>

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
        </Box>
    );
}

export default VenuesPage;
