import {useCallback, useEffect, useMemo, useRef} from 'react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import {Box, CircularProgress, Grid} from '@mui/material';

import {useCloseRouteDialog} from '@modules/app/components/RouteHistoryProvider';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import CreateVenueDialog from '@modules/venues/components/CreateVenueDialog';
import VenuesHeader from '@modules/venues/components/VenuesHeader';
import VenuesTable from '@modules/venues/components/VenuesTable';
import VenueCard from '@modules/venues/components/VenueCard';
import VenuesErrorState from '@modules/venues/components/VenuesErrorState';
import {useVenuesQuery} from '@modules/venues/hooks/useVenuesQuery';
import {useSelectVenue} from '@modules/venues/hooks/useSelectVenue';
import {useVenueCrudDialogs} from '@modules/venues/hooks/useVenueCrudDialogs';
import {useEnsureOwnerDoc} from '@modules/venues/hooks/useEnsureOwnerDoc';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {PermissionAction} from '@/utils/permission';
import type {Venue} from '@/types/firestore';

function VenuesPage() {
    const closeRouteDialog = useCloseRouteDialog('/venues');
    const {venues, isLoading, isFetching, error, refetch} = useVenuesQuery();
    const selectVenue = useSelectVenue();

    // Mutation affordances are hidden (not disabled) for roles without the bit.
    // The routes behind them are already gated, so this only removes the
    // buttons that would dead-end a denied click. The Create button lives in
    // `VenuesHeader`, which gates itself through `Can`.
    //
    // The bit is necessary but NOT sufficient for Edit/Delete: the Firestore
    // rules additionally require `resource.data.ownerId == request.auth.uid`
    // (firestore.rules `venues` update/delete). An owner who grants a manager
    // `venues: UPDATE` would otherwise see an Edit button whose submit the rules
    // refuse — the app must not out-share the rules, so ownership is ANDed in
    // here. Reads (`/venues` itself) are unaffected: those clauses are
    // org-scoped, not mask-gated.
    const {can} = usePermissionGate();
    const currentUser = useAppSelector(selectUser);
    const hasVenuesUpdate = can('venues', PermissionAction.UPDATE);
    const hasVenuesDelete = can('venues', PermissionAction.DELETE);

    const isVenueOwner = useCallback(
        (venue: Venue): boolean => Boolean(currentUser) && venue.ownerId === currentUser?.uid,
        [currentUser]
    );

    // Hook for mutations — we sync its internal dialog state with URL
    const {
        openCreateDialog: hookOpenCreate,
        openEditDialog: hookOpenEdit,
        handleCloseDialog: hookCloseDialog,
        submitError,
        isSubmittingVenue,
        isDeletingVenue,
        handleSubmitVenue,
        handleDeleteVenue,
    } = useVenueCrudDialogs();

    const {venueId} = useParams<{venueId?: string}>();
    const location = useLocation();
    const navigate = useNavigate();

    // Sort venues A-Z by name (case-insensitive, locale-aware)
    const sortedVenues = useMemo(() => {
        if (!venues) return [];

        return [...venues].sort((a, b) => a.name.localeCompare(b.name, undefined, {sensitivity: 'base'}));
    }, [venues]);

    // --- URL-derived dialog state ---
    const isAddMode = location.pathname.endsWith('/add');
    const isEditMode = Boolean(venueId) && !isAddMode;
    const dialogOpen = isAddMode || isEditMode;

    const editingVenue: Venue | undefined = isEditMode
        ? sortedVenues.find(v => v.id === venueId)
        : undefined;

    // Sync URL → hook internal state so mutations (which read hook's editingVenue) work
    useEffect(() => {
        if (isAddMode) {
            hookOpenCreate();
        } else if (isEditMode && editingVenue) {
            hookOpenEdit(editingVenue);
        } else {
            hookCloseDialog();
        }
    }, [isAddMode, isEditMode, editingVenue, hookOpenCreate, hookOpenEdit, hookCloseDialog]);

    // Guard: invalid venueId → redirect to /venues
    useEffect(() => {
        if (isEditMode && !isLoading && !editingVenue) {
            navigate('/venues', {replace: true});
        }
    }, [isEditMode, isLoading, editingVenue, navigate]);

    // Navigate to /venues after successful mutation
    const wasBusyRef = useRef(false);

    useEffect(() => {
        const isBusy = isSubmittingVenue || isDeletingVenue;

        if (wasBusyRef.current && !isBusy && !submitError) {
            closeRouteDialog();
        }

        wasBusyRef.current = isBusy;
    }, [isSubmittingVenue, isDeletingVenue, submitError, closeRouteDialog]);

    useEnsureOwnerDoc(sortedVenues);

    // --- URL-driven callbacks ---
    const handleOpenCreate = useCallback(() => {
        navigate('/venues/add');
    }, [navigate]);

    const handleEditVenue = useCallback((venue: Venue) => {
        navigate(`/venues/${venue.id}/edit`);
    }, [navigate]);

    const handleCloseDialog = closeRouteDialog;

    const handleRetry = useCallback(() => {
        refetch();
    }, [refetch]);

    const isTableBusy = isSubmittingVenue || isDeletingVenue || (isFetching && !!venues);

    // Loading state — show header + spinner
    if (isLoading) {
        return (
            <PageShell>
                <PageHeader
                    title='Venues'
                    helper='Select one to manage.'
                />
                <LoadingSpinner />
            </PageShell>
        );
    }

    // Error state
    if (error) {
        return (
            <Box sx={{p: {xs: 2, md: 3}}}>
                <VenuesErrorState error={error} onRetry={handleRetry} />
            </Box>
        );
    }

    // Render: Desktop table + Mobile cards
    return (
        <PageShell>
            <VenuesHeader onCreateClick={handleOpenCreate} venueCount={sortedVenues.length} />
            {/* Scrollable content — no bottom nav on /venues, so no MOBILE_NAV_LIFT reserve */}
            <PageScrollArea withNavReserve={false} containerSx={{pb: {xs: 3, md: 4}}}>
                    {isTableBusy ? (
                        <Box sx={{display: 'flex', justifyContent: 'center', py: 4}}>
                            <CircularProgress size={40} sx={{color: 'primary.main'}} aria-label='Loading venues' />
                        </Box>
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
                                    onEditVenue={hasVenuesUpdate ? handleEditVenue : undefined}
                                    canEditVenue={isVenueOwner}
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
                                            onEditVenue={hasVenuesUpdate ? handleEditVenue : undefined}
                                            canEditVenue={isVenueOwner}
                                        />
                                    </Grid>
                                ))}
                            </Grid>
                        </>
                    )}
                </PageScrollArea>

            <CreateVenueDialog
                key={editingVenue?.id ?? 'create'}
                open={dialogOpen}
                onClose={handleCloseDialog}
                onSubmit={handleSubmitVenue}
                isSubmitting={isSubmittingVenue}
                submitError={submitError}
                venue={isEditMode ? editingVenue : undefined}
                onDelete={isEditMode && hasVenuesDelete && editingVenue && isVenueOwner(editingVenue) ? handleDeleteVenue : undefined}
                isDeleting={isDeletingVenue}
            />
        </PageShell>
    );
}

export default VenuesPage;
