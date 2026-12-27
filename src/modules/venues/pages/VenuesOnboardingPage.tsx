import {useCallback, useEffect, useMemo, useState} from 'react';
import {Navigate, useNavigate} from 'react-router-dom';
import {Box} from '@mui/material';

import CreateVenueDialog from '@modules/venues/components/CreateVenueDialog';
import VenuesOnboarding from '@modules/venues/components/VenuesOnboarding';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import VenuesErrorState from '@modules/venues/components/VenuesErrorState';
import CreateStaffDialog from '@modules/staff/components/CreateStaffDialog';
import CreateFloorMapDialog from '@modules/floors/components/CreateFloorMapDialog';
import EventFormDialog from '@modules/events/components/EventFormDialog';
import ErrorDialog from '@modules/app/components/ErrorDialog';
import {getErrorMessage} from '@modules/app/utils/errorMessages';
import {formValuesToCreate} from '@modules/events/utils/eventMapper';
import {useVenueCrudDialogs} from '@modules/venues/hooks/useVenueCrudDialogs';
import {useVenuesQuery} from '@modules/venues/hooks/useVenuesQuery';
import {sortVenuesByName} from '@modules/venues/utils/sortVenuesByName';
import {useRoles} from '@/hooks/roles.hooks';
import {findDefaultRoleByKind} from '@/services/roles';
import {useCreateFloorMap, useFloorMapsByVenue, useUpdateFloorMap} from '@/hooks/floorMaps.hooks';
import {useCreateEvent} from '@/hooks/events.hooks';
import {useTeamLoginDomain} from '@/hooks/organizations.hooks';
import {useCreateUserAccount, useUser} from '@/hooks/users.hooks';
import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {selectIsOnboardingComplete} from '@redux/venue/venueSelectors';
import {completeStep, setCompletedSteps} from '@redux/venue/VenueSlice';
import {isAccountOff, isStaffRole, isSuperAdmin} from '@utils/roleUtils';
import type {CreateFloorMapFormValues} from '@modules/floors/types';
import type {CreateStaffInput} from '@modules/staff/types';
import type {EventFormValues} from '@modules/events/validation/eventFormSchema';
import type {CreateAppUserInput, RoleKind, UserRole} from '@/types/firestore';

function VenuesOnboardingPage() {
    const {venues, isLoading, error, refetch} = useVenuesQuery();
    const dispatch = useAppDispatch();
    const user = useAppSelector(selectUser);
    const {data: profile} = useUser(user?.uid);
    const isOnboardingComplete = useAppSelector(selectIsOnboardingComplete);
    const createFloorMap = useCreateFloorMap();
    const updateFloorMap = useUpdateFloorMap();
    const createEvent = useCreateEvent();

    const sortedVenues = useMemo(() => sortVenuesByName(venues), [venues]);

    const navigate = useNavigate();
    const createUser = useCreateUserAccount();
    // Org-scoped role docs — resolve the seeded default role (Manager /
    // Hostess / Staff) so onboarding-created staff get the `roleId` assignment.
    const {data: orgRoles} = useRoles(profile ? user?.uid : undefined);
    const {loginDomain, loginDomainError} = useTeamLoginDomain(profile ? user?.uid : undefined);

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

    const [staffDialogOpen, setStaffDialogOpen] = useState(false);
    const [staffErrorDialog, setStaffErrorDialog] = useState<{message: string} | null>(null);
    const [floorDialogOpen, setFloorDialogOpen] = useState(false);
    const [floorSubmitError, setFloorSubmitError] = useState<string | null>(null);
    const [eventDialogOpen, setEventDialogOpen] = useState(false);
    const [eventSubmitError, setEventSubmitError] = useState<string | null>(null);

    const {data: venueFloorMaps} = useFloorMapsByVenue(
        profile ? sortedVenues[0]?.id : undefined,
        sortedVenues[0]?.organizationId
    );
    const activeFloorMap = venueFloorMaps?.[0];

    // While leaving (skip-to-venues / force-complete), swap the whole page to a
    // loader so no onboarding content (incl. the Tip card) flashes during the
    // transition. Navigation is owned by the completion-watcher effect below.
    const [isLeaving, setIsLeaving] = useState(false);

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
                // Explicit skip on card 4: force-complete EVERY remaining step (same
                // contract as Go to Venues) so `isOnboardingComplete` always flips and
                // the completion-watcher effect navigates. Using `completeStep(4)` here
                // would be a NO-OP when step 4 is already completed (e.g. persisted
                // [1, 2, 4]), leaving isLeaving stuck true on a permanent loader.
                setIsLeaving(true);
                dispatch(setCompletedSteps([1, 2, 3, 4]));
            }
        },
        [dispatch]
    );

    // Go to Venues = explicit skip: force-complete remaining steps so the
    // /venues guard admits the user (persisted — survives refresh). Navigation
    // happens via the completion-watcher effect.
    const handleGoToVenues = useCallback(() => {
        setIsLeaving(true);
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
                            ...(data.secondLevel ? {secondLevel: data.secondLevel} : {}),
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
                    ...(data.secondLevel ? {secondLevel: data.secondLevel} : {}),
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
    // Success completes the step and ALSO swaps the whole page to the leaving
    // loader (no all-set flash) before the completion-watcher effect navigates.
    const handleCreateEvent = useCallback(
        (values: EventFormValues) => {
            const firstVenue = sortedVenues[0];

            if (!firstVenue || !user?.uid) return;

            setEventSubmitError(null);

            createEvent.mutate(formValuesToCreate(values, user.uid, firstVenue.id), {
                onSuccess: () => {
                    setIsLeaving(true);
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

            // venue_owner is the org-admin pivot and never maps to an org role
            // document; when the default role doc is missing roleId is omitted.
            const resolvedRoleId = data.role === 'venue_owner'
                ? undefined
                : findDefaultRoleByKind(orgRoles, data.role as RoleKind)?.id;

            const input: CreateAppUserInput = {
                organizationId: user.uid,
                firstName: data.firstName,
                lastName: data.lastName,
                email: data.email,
                phoneNumber: data.phoneNumber,
                role: data.role as UserRole,
                venueIds: data.venueIds,
                isActive: data.isActive,
                ...(resolvedRoleId ? {roleId: resolvedRoleId} : {}),
            };

            createUser.mutate(
                {data: input, password: data.password},
                {
                    onSuccess: () => {
                        dispatch(completeStep(3));
                        handleCloseStaffDialog();
                    },
                    onError: (err) => {
                        setStaffErrorDialog({message: getErrorMessage(err)});
                    },
                }
            );
        },
        [user, createUser, dispatch, handleCloseStaffDialog, orgRoles]
    );

    const handleRetry = useCallback(() => {
        refetch();
    }, [refetch]);

    // Setting up a business is for its owner; others get here only by typing the address.
    if (isStaffRole(profile?.role) || isSuperAdmin(profile?.role) || isAccountOff(profile)) {
        return <Navigate to='/dashboard' replace />;
    }

    // Loading state — new users get the onboarding skeleton
    if (isLoading) {
        return <LoadingSpinner />;
    }

    // Leaving state — swap the whole page to a loader while the completion
    // watcher routes to /venues, so no onboarding content flashes during exit
    if (isLeaving) {
        return <LoadingSpinner />;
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
                loginDomain={loginDomain}
                loginDomainError={loginDomainError}
            />
            <CreateFloorMapDialog
                open={floorDialogOpen}
                defaultFloorCount={sortedVenues[0]?.defaultFloorCount}
                onClose={() => setFloorDialogOpen(false)}
                onSubmit={handleFloorDialogSubmit}
                isSubmitting={createFloorMap.isPending || updateFloorMap.isPending}
                submitError={floorSubmitError}
                floorMap={activeFloorMap ?? undefined}
            />
            {/* Reads the floors even while it is closed, so it waits for the profile too. */}
            {(profile || eventDialogOpen) && (
                <EventFormDialog
                    open={eventDialogOpen}
                    event={null}
                    venueId={sortedVenues[0]?.id}
                    isSubmitting={createEvent.isPending}
                    onSubmit={handleCreateEvent}
                    onClose={() => setEventDialogOpen(false)}
                    submitError={eventSubmitError}
                />
            )}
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
