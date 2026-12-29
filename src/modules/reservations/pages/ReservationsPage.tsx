import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
    Box,
    Button,
    Container,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle, Divider,
    IconButton,
    Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import SearchOffOutlined from '@mui/icons-material/SearchOffOutlined';
import {matchPath, useLocation, useParams} from 'react-router-dom';

import {useCloseRouteDialog} from '@modules/app/components/RouteHistoryProvider';
import EmptyListMessage from '@modules/app/components/EmptyListMessage';
import FilterSheet from '@modules/app/components/FilterSheet';
import {useMobileNavHandler} from '@modules/dashboard/hooks/useMobileNavHandler';
import PageLoadError from '@modules/app/components/PageLoadError';
import {dialogSlotProps} from '@constants';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import ErrorState from '@modules/app/components/ErrorState';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useStableCallback} from '@/hooks/useStableCallback';
import {useReservationsPage} from '@modules/reservations/hooks/useReservationsPage';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useDeleteReservation, useReservation, useUpdateReservation} from '@/hooks/reservations.hooks';
import {useTablesByVenue} from '@/hooks/tables.hooks';
import {useActiveFloorMap} from '@/hooks/floorMaps.hooks';
import CheckInReservationConfirmation from '@modules/reservations/components/CheckInReservationConfirmation';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {eventBookingDefaults} from '@/utils/operations';
import {PermissionAction} from '@/utils/permission';
import type {Reservation, Event, ScheduleReservation} from '@/types/firestore';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {MOBILE_NAV_LIFT} from '@utils/layout/constants';
import ReservationFormDialog from '@modules/floorEditor/components/ReservationFormDialog';
import EventSelector from '@modules/reservations/components/EventSelector';
import ReservationSearch from '@modules/reservations/components/ReservationSearch';
import ReservationWorkDate from '@modules/reservations/components/ReservationWorkDate';
import ReservationsList from '@modules/reservations/components/ReservationsList';
import ReservationsToolbar from '@modules/reservations/components/ReservationsToolbar';
import ReservationDetailModal from '@modules/reservations/components/ReservationDetailModal';
import {openEventReservationFloor, openReservationFloorFromDetails} from '@modules/reservations/utils/openEventReservationFloor';
import RestaurantBookingDialog from '@modules/reservations/schedule/components/RestaurantBookingDialog';

function ReservationsPage(): React.JSX.Element {
    const {
        navigate,
        isMobile,
        toggleDrawer,
        events,
        activeEvent,
        isGeneralMode,
        workDate,
        setWorkDate,
        showEventFilter,
        mode,
        operations,
        selectedEventId,
        setSelectedEventId,
        searchedData,
        allDisplayData,
        reservations,
        serviceReservations,
        isListLoading,
        stats,
        activeTab,
        setActiveTab,
        searchQuery,
        setSearchQuery,
        isLoading,
        isError,
        venuesError,
        errorMessage,
        handleRefetch,
    } = useReservationsPage();
    const handleMobileNavChange = useMobileNavHandler({onToggleDrawer: toggleDrawer});

    const {isDrawerOpen} = useDrawer();

    // Append the active event to the dropdown options when it isn't already
    // present (e.g. it is past-dated and filtered out) so the prefilled value renders.
    const selectorEvents = useMemo<Event[]>(() => {
        const base = events ?? [];

        if (activeEvent && !base.some((e) => e.id === activeEvent.id)) {
            return [...base, activeEvent];
        }

        return base;
    }, [events, activeEvent]);

    // URL-derived modal state
    const {reservationId} = useParams<{reservationId?: string}>();
    const location = useLocation();
    const closeRouteDialog = useCloseRouteDialog(`/operations/reservations${location.search}`);
    // Asked the way the router and the guard do. Whatever else leads here, such as `/details/`, must never end up as the edit form.
    const isOpen = (path: string) => matchPath(`/operations/reservations/${path}`, location.pathname) !== null;
    const isAddMode = isOpen('add');
    const isDetailsMode = isOpen(':reservationId/details');
    const isEditMode = isOpen(':reservationId/edit');
    const dialogOpen = isAddMode || isEditMode;

    // Derive selected display data for modal
    const selectedReservation = isDetailsMode && reservationId
        ? searchedData.find((r) => r.id === reservationId) ?? null
        : null;

    const editingReservation: Reservation | null = useMemo(
        () => (isEditMode && reservations && reservationId ? reservations.find((r) => r.id === reservationId) ?? null : null),
        [isEditMode, reservations, reservationId]
    );
    // The list holds one day. A link, or a colleague who just moved the booking, can point to another one.
    const listedService = isEditMode ? serviceReservations?.find((r) => r.id === reservationId) : undefined;
    const linkedQuery = useReservation(isEditMode && isGeneralMode && !isLoading && !isListLoading && !listedService ? reservationId : null);
    const linked = linkedQuery.data as ScheduleReservation | null | undefined;
    const editingService = listedService ?? (linked?.bookingType === 'service' ? linked : undefined);
    const bookingSearch = useMemo(() => {
        const params = new URLSearchParams(location.search);

        if (isGeneralMode) {
            params.delete('eventId');
            params.set('mode', 'restaurant');
        }
        const search = params.toString();

        return search ? `?${search}` : '';
    }, [isGeneralMode, location.search]);

    // Data needed for ReservationFormDialog. The org comes from the ACTIVE venue,
    // which is role-aware (`useActiveVenue` resolves a team member's venues from
    // `users.venueIds`); the owner-scoped lookup used here always returned
    // undefined for a team member, so the dialog was created with an empty
    // organizationId.
    const {id: venueId, organizationId} = useActiveVenue();
    const tableQuery = useTablesByVenue(isGeneralMode ? venueId : undefined);
    const floorQuery = useActiveFloorMap(isGeneralMode ? venueId : undefined, organizationId);
    const eventId = selectedEventId ?? '';
    const selectedEvent = selectorEvents.find((event) => event.id === selectedEventId);

    // Check In mutation
    const checkInMutation = useUpdateReservation();
    const [checkInTarget, setCheckInTarget] = useState<{id: string; guestName: string; tableLabel: string} | null>(null);
    const [checkInError, setCheckInError] = useState('');

    const handleCheckIn = (id: string) => {
        setCheckInError('');
        // The details stay open until the check-in worked: the table may be gone when guests come late.
        checkInMutation.mutate({reservationId: id, data: {status: 'checked_in'}}, {
            onSuccess: () => navigate(`/operations/reservations${location.search}`),
            onError: (cause) => setCheckInError(cause.message),
        });
    };

    // Edit / Delete flows
    const [deletingReservationId, setDeletingReservationId] = useState<string | null>(null);
    const deleteMutation = useDeleteReservation();

    // Phase 2 RBAC — the route grants reservations READ; every mutating
    // affordance is hidden (not disabled) when its bit is absent, so a
    // read-only host never sees an action they cannot perform. `onEdit` /
    // `onDelete` are already optional on the card + table, so passing
    // `undefined` removes the menu entries outright.
    const {can} = usePermissionGate();
    const canCreateReservation = can('reservations', PermissionAction.CREATE);
    const canUpdateReservation = can('reservations', PermissionAction.UPDATE);
    const canDeleteReservation = can('reservations', PermissionAction.DELETE);
    const selectedService = isGeneralMode && selectedReservation
        ? serviceReservations?.find((item) => item.id === selectedReservation.id) : undefined;
    const selectedTable = selectedService?.tableId ? tableQuery.data?.find((table) => table.id === selectedService.tableId) : undefined;
    const canAssignSelected = Boolean(selectedService && !selectedService.tableId && selectedService.status === 'waiting' &&
        floorQuery.data && venueId && organizationId);

    function assignRestaurantTable() {
        if (!selectedService || !floorQuery.data || !venueId || !organizationId || !canUpdateReservation || !canAssignSelected) return;
        const floorId = floorQuery.data.id;

        openReservationFloorFromDetails(navigate, location,
            `/operations/reservations/floor/${floorId}?date=${encodeURIComponent(selectedService.serviceDate)}`, {
                fromRestaurantList: true,
                restaurantExistingAssignment: {reservationId: selectedService.id, organizationId, venueId, floorId,
                    date: selectedService.serviceDate, originalTableId: null},
            });
    }

    function openReservationDetails(id: string) {
        const details = `/operations/reservations/${id}/details${bookingSearch}`;

        if (location.pathname !== '/operations/reservations') {
            navigate(details);

            return;
        }

        navigate(details, {state: {reservationListLocation: {
            pathname: location.pathname, search: location.search, hash: location.hash, state: location.state,
        }}});
    }

    function viewEventTable() {
        const floorMapId = selectorEvents.find((event) => event.id === selectedReservation?.eventId)?.floorMapSnapshotId;

        if (!canUpdateReservation || !selectedReservation?.eventId || !selectedReservation.tableId || !floorMapId) return;

        openEventReservationFloor(navigate, location, selectedReservation.eventId, floorMapId, selectedReservation.tableId);
    }

    function viewRestaurantTable() {
        if (!selectedService || !selectedTable?.floorMapId) return;
        const search = new URLSearchParams({date: selectedService.serviceDate, highlight: selectedTable.id});

        openReservationFloorFromDetails(navigate, location,
            `/operations/reservations/floor/${selectedTable.floorMapId}?${search}`,
            {fromRestaurantList: true, restaurantCheckInReservationId: selectedService.id});
    }

    async function confirmRestaurantCheckIn() {
        if (!checkInTarget || checkInMutation.isPending || !canUpdateReservation) return;
        setCheckInError('');

        try {
            await checkInMutation.mutateAsync({reservationId: checkInTarget.id, data: {status: 'checked_in'}});
            setCheckInTarget(null);
            navigate(`/operations/reservations${location.search}`);
        } catch (cause) {
            setCheckInError(cause instanceof Error ? cause.message : 'Unable to check in reservation.');
        }
    }

    // Mobile-only filter sheet. The open state is UI-local: closing the sheet
    // must never clear the page's search/selection state. The success tree —
    // and therefore the Drawer — unmounts during loading, both error states and
    // the add/edit dialog routes; drop the open flag in those cases too, so a
    // recovered page does not reopen the sheet and re-engage its focus trap.
    const filtersAvailable = !venuesError && !(isError && !isLoading) && !isLoading && !dialogOpen;
    const [filtersSheetOpen, setFiltersSheetOpen] = useState(false);
    const [page, setPage] = useState(1);
    const openFiltersSheet = useCallback(() => setFiltersSheetOpen(true), []);
    const closeFiltersSheet = useCallback(() => setFiltersSheetOpen(false), []);

    const showFirstPage = useCallback(() => setPage(1), []);

    const handleSearchChange = useCallback((value: string) => {
        setSearchQuery(value);
        setPage(1);
    }, [setSearchQuery]);

    const handleStatusTabChange = useCallback((tab: Parameters<typeof setActiveTab>[0]) => {
        setActiveTab(tab);
        setPage(1);
    }, [setActiveTab]);

    const handleEventChange = useCallback((id: Parameters<typeof setSelectedEventId>[0]) => {
        setSelectedEventId(id);
        setPage(1);
    }, [setSelectedEventId]);

    const handleWorkDateChange = useCallback((date: string) => {
        setWorkDate(date);
        setPage(1);
    }, [setWorkDate]);

    useEffect(() => {
        if (!isMobile || !filtersAvailable) setFiltersSheetOpen(false);
    }, [isMobile, filtersAvailable]);

    // The address changes with every dialog, and the cards must not be drawn again for that.
    const selectReservation = useStableCallback(openReservationDetails);
    const editReservation = useStableCallback((id: string) => navigate(`/operations/reservations/${id}/edit${bookingSearch}`));

    const openAdd = useStableCallback(() => {
        const params = new URLSearchParams(location.search);

        if (selectedEventId) params.set('eventId', selectedEventId);
        else if (isGeneralMode) {
            params.delete('eventId');
            params.set('mode', 'restaurant');
        }
        const search = params.toString();
        navigate(`/operations/reservations/add${search ? `?${search}` : ''}`);
    });

    const handleCloseForm = closeRouteDialog;

    // Guard: redirect if reservationId doesn't exist after loading
    useEffect(() => {
        if (isEditMode && !isLoading && !isListLoading && !linkedQuery.isLoading && !(isGeneralMode ? editingService : editingReservation)) {
            navigate(`/operations/reservations${location.search}`, {replace: true});
        }
    }, [isEditMode, isLoading, isListLoading, linkedQuery.isLoading, isGeneralMode, editingService, editingReservation, navigate, location.search]);

    const handleConfirmDelete = () => {
        if (!deletingReservationId) return;
        deleteMutation.mutate(deletingReservationId);
        setDeletingReservationId(null);
    };

    // ── Venue error state ──
    //
    // `venuesError` is a denied/timed-out VENUE read: the org-scoped event and
    // reservation queries are disabled while the org is unknown, so they produce
    // no error of their own. It is NOT an empty reservation list — rendering the
    // empty state here offered an "Add Reservation" CTA, i.e. a write into a
    // tenant we could not read, with no retry. Same retryable `ErrorState` the
    // events and floor-maps pages use for a failed venue read.
    if (venuesError) {
        return (
            <Box sx={{display: 'flex', flexDirection: 'column', minHeight: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']}}}>
                <ErrorState
                    title='Unable to Load Venues'
                    description={"We couldn't load your reservations right now. This may be a temporary issue or require additional configuration. Please try again in a moment."}
                    onRetry={handleRefetch}
                    secondaryAction={{
                        label: 'Go Back',
                        onClick: () => navigate(-1),
                    }}
                />
            </Box>
        );
    }

    if (isError && !isLoading) {
        return (
            <PageLoadError
                title='Error loading reservations'
                description={errorMessage}
                onAction={handleRefetch}
            />
        );
    }

    // ── Loading state: header + divider + spinner, nothing else ──
    if (isLoading) {
        return (
            <PageShell>
                <PageHeader
                    title='Reservations'
                    helper='Manage restaurant and event reservations.'
                    onBack={() => navigate('/dashboard')}
                    onToggleDrawer={toggleDrawer}
                />
                <LoadingSpinner />
            </PageShell>
        );
    }

    return (
        <PageShell>
            <PageHeader
                title='Reservations'
                helper='Manage restaurant and event reservations.'
                onBack={() => navigate('/dashboard')}
                onToggleDrawer={toggleDrawer}
                tools={<ReservationsToolbar
                    mode={mode} operations={operations} onOperationsTab={showFirstPage} isMobile={isMobile}
                    filtersOpen={filtersSheetOpen} onOpenFilters={openFiltersSheet}
                    search={searchQuery} onSearch={handleSearchChange}
                    workDate={isGeneralMode ? workDate : undefined} onWorkDate={handleWorkDateChange}
                    events={showEventFilter ? selectorEvents : undefined} selectedEventId={selectedEventId} onEvent={handleEventChange}
                    onAdd={canCreateReservation ? openAdd : undefined}
                    stats={stats} activeTab={activeTab} onStatus={handleStatusTabChange}
                />}
            />

            {/* Mobile filter bottom sheet — the only filter instance at <sm */}
            {isMobile && (
                <FilterSheet title='Reservation Filters' testId='reservations-filters-sheet' open={filtersSheetOpen} onClose={closeFiltersSheet}>
                    <ReservationSearch
                        value={searchQuery}
                        onChange={handleSearchChange}
                        fullWidth
                        sheetMode
                    />
                    {isGeneralMode && <ReservationWorkDate date={workDate} onChange={handleWorkDateChange} fullWidth />}
                    {showEventFilter && !isGeneralMode && (
                        <Box
                            data-testid='reservations-filter-row'
                            sx={{display: 'flex', flexDirection: 'row', gap: 1.5, width: '100%', minWidth: 0}}
                        >
                            <EventSelector
                                events={selectorEvents}
                                selectedEventId={selectedEventId}
                                onChange={handleEventChange}
                                native
                            />
                        </Box>
                    )}
                </FilterSheet>
            )}

            {/* Event selected — empty reservations */}
            {isListLoading ? <LoadingSpinner /> : (selectedEventId || isGeneralMode) && searchedData.length === 0 ? (
                <Box sx={{flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', pb: {xs: MOBILE_NAV_LIFT, md: 0}}}>
                    <Container maxWidth='lg'>
                        <EmptyListMessage icon={<SearchOffOutlined
                                sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4}}
                            />} title='No reservations found' description={<>{allDisplayData.length === 0
                                    ? isGeneralMode ? 'No restaurant reservations yet.' : 'No reservations for this event yet.'
                                    : searchQuery.trim()
                                        ? 'Try adjusting your search query.'
                                        : 'Try adjusting the status filter.'}</>} />
                    </Container>
                </Box>
            ) : (selectedEventId || isGeneralMode) && searchedData.length > 0 ? (
                <PageScrollArea>
                    <ReservationsList reservations={searchedData} isMobile={isMobile} page={page} onPage={setPage} onOpen={selectReservation}
                        onEdit={canUpdateReservation ? editReservation : undefined}
                        onDelete={canDeleteReservation ? setDeletingReservationId : undefined} />
                </PageScrollArea>
            ) : null}

            {/* Mobile bottom nav */}
            {isMobile && (
                <MobileBottomNav
                    value='reservations'
                    isMenuActive={isDrawerOpen}
                    onChange={handleMobileNavChange}
                />
            )}

            {/* Detail modal */}
            <ReservationDetailModal
                open={isDetailsMode}
                reservation={selectedReservation}
                onClose={closeRouteDialog}
                onCheckIn={canUpdateReservation ? isGeneralMode && selectedReservation
                    ? (id) => { setCheckInError(''); setCheckInTarget({id, guestName: selectedReservation.guestName, tableLabel: selectedReservation.tableLabel}); }
                    : handleCheckIn : undefined}
                isCheckInPending={checkInMutation.isPending}
                errorMessage={checkInTarget ? '' : checkInError}
                onErrorClose={() => setCheckInError('')}
                canUpdateReservation={canUpdateReservation}
                onViewTable={isGeneralMode
                    ? canUpdateReservation && selectedTable?.floorMapId ? viewRestaurantTable : undefined
                    : canUpdateReservation && selectedReservation?.tableId &&
                        selectorEvents.some((event) => event.id === selectedReservation.eventId && event.floorMapSnapshotId)
                        ? viewEventTable : undefined}
                onAssignTable={isGeneralMode && canUpdateReservation && canAssignSelected ? assignRestaurantTable : undefined}
                hideFloorPlanAction={isGeneralMode && !selectedTable?.floorMapId && !canAssignSelected}
                floorMapId={selectorEvents?.find((e) => e.id === selectedReservation?.eventId)?.floorMapSnapshotId ?? undefined}
            />

            {/* Add / Edit Reservation dialog */}
            {isGeneralMode ? dialogOpen && (isAddMode || editingService) && (
                <RestaurantBookingDialog key={editingService?.id ?? 'new'} reservation={editingService} canDelete={canDeleteReservation} onClose={handleCloseForm} />
            ) : <ReservationFormDialog
                open={dialogOpen}
                onClose={handleCloseForm}
                enableEventSelection={isAddMode}
                eventId={eventId}
                venueId={venueId ?? ''}
                organizationId={organizationId ?? ''}
                existingReservation={editingReservation ?? undefined}
                {...eventBookingDefaults(selectedEvent)}
            />}

            {/* Delete confirmation dialog */}
            <CheckInReservationConfirmation open={!!checkInTarget} guestName={checkInTarget?.guestName ?? ''}
                tableLabel={checkInTarget?.tableLabel ?? ''} pending={checkInMutation.isPending} error={checkInError}
                onCancel={() => { setCheckInTarget(null); setCheckInError(''); }} onConfirm={() => { void confirmRestaurantCheckIn(); }} />
            <Dialog
                open={!!deletingReservationId}
                onClose={() => setDeletingReservationId(null)}
                maxWidth='xs'
                fullWidth
                slotProps={dialogSlotProps}
            >
                <DialogTitle>
                    <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                        Delete Reservation?
                        <IconButton
                            onClick={() => setDeletingReservationId(null)}
                            size='small'
                            disabled={deleteMutation.isPending}
                            sx={{color: 'text.disabled'}}
                        >
                            <CloseIcon />
                        </IconButton>
                    </Box>
                </DialogTitle>
                <Divider />
                <DialogContent>
                    <Typography variant='body2' sx={{color: 'text.disabled'}}>
                        Are you sure you want to delete this reservation?
                    </Typography>
                </DialogContent>
                <DialogActions sx={{px: 3, pb: 2}}>
                    <Button onClick={() => setDeletingReservationId(null)} variant='outlined' size='small' disabled={deleteMutation.isPending}>
                        Cancel
                    </Button>
                    <Button
                        onClick={handleConfirmDelete}
                        variant='outlined'
                        color='error'
                        size='small'
                        disabled={deleteMutation.isPending}
                    >
                        {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
                    </Button>
                </DialogActions>
            </Dialog>
        </PageShell>
    );
}

export default ReservationsPage;
