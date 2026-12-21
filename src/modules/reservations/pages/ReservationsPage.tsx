import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
    AlertTitle,
    Box,
    Button,
    Container,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle, Divider,
    IconButton,
    Pagination,
    Stack,
    SwipeableDrawer,
    Typography,
    useTheme,
} from '@mui/material';
import type {SxProps, Theme} from '@mui/material';
import {
    AddRounded,
    Close as CloseIcon,
    CloseRounded,
    SearchOffOutlined,
} from '@mui/icons-material';
import {useParams, useLocation} from 'react-router-dom';

import EmptyListMessage from '@modules/app/components/EmptyListMessage';
import PageInfoBanner from '@modules/app/components/PageInfoBanner';
import {useFilterSheetSlotProps} from '@modules/app/hooks/useFilterSheetSlotProps';
import MobileFilterButton from '@modules/app/components/MobileFilterButton';
import {useMobileNavHandler} from '@modules/dashboard/hooks/useMobileNavHandler';
import PageLoadError from '@modules/app/components/PageLoadError';
import {dialogSlotProps} from '@constants';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import ErrorState from '@modules/app/components/ErrorState';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useReservationsPage} from '@modules/reservations/hooks/useReservationsPage';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useDeleteReservation, useUpdateReservation} from '@/hooks/reservations.hooks';
import {useTablesByVenue} from '@/hooks/tables.hooks';
import {useActiveFloorMap} from '@/hooks/floorMaps.hooks';
import CheckInReservationConfirmation from '@modules/reservations/components/CheckInReservationConfirmation';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import type {Reservation, Event} from '@/types/firestore';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {MOBILE_NAV_LIFT, MOBILE_NAV_LIFT_FALLBACK} from '@utils/layout/constants';
import ReservationFormDialog from '@modules/floorEditor/components/ReservationFormDialog';
import EventSelector from '@modules/reservations/components/EventSelector';
import ReservationSearch from '@modules/reservations/components/ReservationSearch';
import ReservationWorkDate from '@modules/reservations/components/ReservationWorkDate';
import StatCards from '@modules/reservations/components/StatCards';
import ReservationCard from '@modules/reservations/components/ReservationCard';
import ReservationTable from '@modules/reservations/components/ReservationTable';
import ReservationDetailModal from '@modules/reservations/components/ReservationDetailModal';
import {openEventReservationFloor} from '@modules/reservations/utils/openEventReservationFloor';
import RestaurantBookingDialog from '@modules/reservations/schedule/components/RestaurantBookingDialog';

const PAGE_SIZE = 10;

function noopSheetOpen(): void {}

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
        showPassedEventBanner,
        selectedEventId,
        setSelectedEventId,
        searchedData,
        allDisplayData,
        reservations,
        serviceReservations,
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
    const isAddMode = location.pathname.endsWith('/add');
    const isDetailsMode = location.pathname.endsWith('/details');
    const isEditMode = Boolean(reservationId) && !isAddMode && !isDetailsMode;
    const dialogOpen = isAddMode || isEditMode;

    // Derive selected display data for modal
    const selectedReservation = isDetailsMode && reservationId
        ? searchedData.find((r) => r.id === reservationId) ?? null
        : null;

    const editingReservation: Reservation | null = useMemo(
        () => (isEditMode && reservations && reservationId ? reservations.find((r) => r.id === reservationId) ?? null : null),
        [isEditMode, reservations, reservationId]
    );
    const editingService = isEditMode ? serviceReservations?.find((r) => r.id === reservationId) : undefined;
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

    // Check In mutation
    const checkInMutation = useUpdateReservation();
    const [checkInTarget, setCheckInTarget] = useState<{id: string; guestName: string; tableLabel: string} | null>(null);
    const [checkInError, setCheckInError] = useState('');

    const handleCheckIn = (id: string) => {
        checkInMutation.mutate({reservationId: id, data: {status: 'checked_in'}});
        navigate(`/operations/reservations${location.search}`);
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

        navigate(`/operations/reservations${location.search}`, {replace: true});
        navigate(`/operations/reservations/floor/${floorId}?date=${encodeURIComponent(selectedService.serviceDate)}`, {state: {
            fromRestaurantList: true,
            restaurantExistingAssignment: {reservationId: selectedService.id, organizationId, venueId, floorId,
                date: selectedService.serviceDate, originalTableId: null},
        }});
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

        navigate(`/operations/reservations${location.search}`, {replace: true});
        navigate(`/operations/reservations/floor/${selectedTable.floorMapId}?${search}`, {
            state: {fromRestaurantList: true, restaurantCheckInReservationId: selectedService.id},
        });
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
    const theme = useTheme();
    const filtersAvailable = !venuesError && !(isError && !isLoading) && !isLoading && !dialogOpen;
    const [filtersSheetOpen, setFiltersSheetOpen] = useState(false);
    const [page, setPage] = useState(1);
    const openFiltersSheet = useCallback(() => setFiltersSheetOpen(true), []);
    const closeFiltersSheet = useCallback(() => setFiltersSheetOpen(false), []);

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

    const sheetSlotProps = useFilterSheetSlotProps('reservations-filters-sheet', 'reservations-filters-title');

    const handleEditReservation = useCallback((id: string) => {
        navigate(`/operations/reservations/${id}/edit${bookingSearch}`);
    }, [navigate, bookingSearch]);

    const handleOpenAdd = useCallback(() => {
        const params = new URLSearchParams(location.search);

        if (selectedEventId) params.set('eventId', selectedEventId);
        else if (isGeneralMode) {
            params.delete('eventId');
            params.set('mode', 'restaurant');
        }
        const search = params.toString();
        navigate(`/operations/reservations/add${search ? `?${search}` : ''}`);
    }, [navigate, location.search, selectedEventId, isGeneralMode]);

    const handleCloseForm = useCallback(() => {
        navigate(`/operations/reservations${location.search}`);
    }, [navigate, location.search]);

    const handleDelete = (id: string) => {
        setDeletingReservationId(id);
    };

    // Guard: redirect if reservationId doesn't exist after loading
    useEffect(() => {
        if (isEditMode && !isLoading && !(isGeneralMode ? editingService : editingReservation)) {
            navigate(`/operations/reservations${location.search}`, {replace: true});
        }
    }, [isEditMode, isLoading, isGeneralMode, editingService, editingReservation, navigate, location.search]);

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

    // One permission-gated action, reused by both viewport tool rows. It is
    // never duplicated into the filter sheet. Icon + label stay visible at xs
    // (compact tokens) while the md+ appearance is unchanged.
    const addReservationButton = canCreateReservation ? (
        <Button
            variant='contained'
            size='medium'
            onClick={handleOpenAdd}
            sx={{
                whiteSpace: 'nowrap',
                fontWeight: 600,
                borderRadius: 1.5,
                px: {xs: 1.25, md: 2.5},
                minWidth: {xs: 44, md: 'auto'},
                height: {xs: 44, md: 'auto'},
                flexShrink: 0,
                ml: 'auto',
                fontSize: {xs: '0.75rem', md: '0.875rem'},
                background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
                '&:hover': {
                    background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                    boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
                },
                textTransform: 'none' as const,
            }}
        >
            <Box
                component='span'
                sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: {xs: 0.5, md: 1},
                }}
            >
                <AddRounded sx={{fontSize: {xs: '18px', md: '22px'}}} />
                Add Reservation
            </Box>
        </Button>
    ) : null;

    const totalPages = Math.max(1, Math.ceil(searchedData.length / PAGE_SIZE));

    // Clamp while rendering so a filter that removes the current page shows the
    // last valid page immediately, with no empty-slice flash and no state effect.
    const safePage = Math.min(page, totalPages);
    const pagedReservations = searchedData.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

    return (
        <PageShell>
            <PageHeader
                title='Reservations'
                helper='Manage restaurant and event reservations.'
                onBack={() => navigate('/dashboard')}
                onToggleDrawer={toggleDrawer}
                tools={(
                    <>
                        {isMobile ? (
                            <Stack
                                direction='row'
                                sx={{display: {xs: 'flex', sm: 'none'}, gap: 1.5, width: '100%', minWidth: 0, mb: 2}}
                            >
                                <MobileFilterButton
                                    testId='reservations-filters-open'
                                    expanded={filtersSheetOpen}
                                    onClick={openFiltersSheet}
                                />
                                {addReservationButton}
                            </Stack>
                        ) : (
                            <>
                                {/* Search — own row */}
                                <Box
                                    sx={{
                                        display: 'flex',
                                        flexDirection: {xs: 'column', sm: 'row'},
                                        gap: 2,
                                        mb: 2,
                                        alignItems: {xs: 'stretch', sm: 'center'},
                                    }}
                                >
                                    <ReservationSearch
                                        value={searchQuery}
                                        onChange={handleSearchChange}
                                        sx={{
                                            width: {xs: '100%', md: '300px'},
                                        }}
                                    />
                                    {isGeneralMode && <ReservationWorkDate date={workDate} onChange={handleWorkDateChange} />}

                                    {/* EventSelector + Add button row on mobile */}
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 1.5,
                                            width: {xs: '100%', sm: 'auto'},
                                            justifyContent: {xs: 'flex-end', sm: 'initial'},
                                            flex: {sm: 1},
                                        }}
                                    >
                                        {showEventFilter && !isGeneralMode && (
                                            <Box sx={{flex: {xs: 1, sm: 'none'}}}>
                                                <EventSelector
                                                    events={selectorEvents}
                                                    selectedEventId={selectedEventId}
                                                    onChange={handleEventChange}
                                                />
                                            </Box>
                                        )}
                                        {addReservationButton}
                                    </Box>
                                </Box>
                            </>
                        )}

                        {/* Stat Cards */}
                        <StatCards
                            stats={stats}
                            activeTab={activeTab}
                            onSelect={handleStatusTabChange}
                        />
                    </>
                )}
            />

            {/* Mobile filter bottom sheet — the only filter instance at <sm */}
            {isMobile && (
                <SwipeableDrawer
                    anchor='bottom'
                    disableDiscovery
                    disableSwipeToOpen
                    open={filtersSheetOpen}
                    onClose={closeFiltersSheet}
                    onOpen={noopSheetOpen}
                    slotProps={sheetSlotProps}
                >
                    <Box sx={{bgcolor: 'backgroundSurface', px: 2.5, pt: 2, pb: 2, flexShrink: 0}}>
                        <Box sx={{display: 'flex', justifyContent: 'center'}}>
                            <Box
                                aria-hidden
                                sx={{
                                    width: 48,
                                    height: 5,
                                    borderRadius: `${theme.shape.borderRadius}px`,
                                    bgcolor: 'divider',
                                    mb: 1.5,
                                }}
                            />
                        </Box>
                        <Stack direction='row' sx={{justifyContent: 'space-between', alignItems: 'flex-start'}}>
                            <Typography id='reservations-filters-title' variant='h6' sx={{fontWeight: 700}}>
                                Reservation Filters
                            </Typography>
                            <IconButton
                                aria-label='Close filters'
                                onClick={closeFiltersSheet}
                                sx={{color: 'text.secondary', mt: -0.5, minWidth: 44, minHeight: 44}}
                            >
                                <CloseRounded />
                            </IconButton>
                        </Stack>
                    </Box>
                    <Box
                        sx={[
                            {
                                bgcolor: 'backgroundSurface',
                                p: 2,
                                pb: MOBILE_NAV_LIFT_FALLBACK,
                                overflowY: 'auto',
                                minHeight: 0,
                                flex: 1,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 1.5,
                            },
                            {
                                bgcolor: 'backgroundSurface',
                                p: 2,
                                pb: MOBILE_NAV_LIFT,
                                overflowY: 'auto',
                                minHeight: 0,
                                flex: 1,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 1.5,
                            },
                        ] as SxProps<Theme>}
                    >
                        <ReservationSearch
                            value={searchQuery}
                            onChange={handleSearchChange}
                            fullWidth
                            sheetMode
                        />
                        {isGeneralMode && <ReservationWorkDate date={workDate} onChange={handleWorkDateChange} />}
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
                    </Box>
                </SwipeableDrawer>
            )}

            {/* Passed event — info banner */}
            {showPassedEventBanner && (
                <Container maxWidth='lg' sx={{pt: 0, pb: '8px'}}>
                    <PageInfoBanner>
                        <AlertTitle>The current event has already passed.</AlertTitle>
                        <Typography variant='body2' sx={{color: 'textMuted'}}>
                            Please adjust the event date or choose a different one.
                        </Typography>
                    </PageInfoBanner>
                </Container>
            )}

            {/* Event selected — empty reservations */}
            {(selectedEventId || isGeneralMode) && searchedData.length === 0 ? (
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
                    {isMobile ? (
                            <Stack spacing={1.5}>
                                {pagedReservations.map((r) => (
                                    <ReservationCard
                                        key={r.id}
                                        reservation={r}
                                        onClick={() => openReservationDetails(r.id)}
                                        onEdit={canUpdateReservation ? handleEditReservation : undefined}
                                        onDelete={canDeleteReservation ? handleDelete : undefined}
                                    />
                                ))}
                            </Stack>
                        ) : (
                            <ReservationTable
                                reservations={pagedReservations}
                                showServiceDetails={isGeneralMode}
                                onSelect={openReservationDetails}
                                onEdit={canUpdateReservation ? handleEditReservation : undefined}
                                onDelete={canDeleteReservation ? handleDelete : undefined}
                            />
                        )}
                    {totalPages > 1 ? (
                        <Box sx={{display: 'flex', justifyContent: 'center', mt: 2}}>
                            <Pagination
                                size='small'
                                shape='rounded'
                                count={totalPages}
                                page={safePage}
                                onChange={(_event, newPage) => setPage(newPage)}
                                aria-label='Reservation pagination'
                                sx={{
                                    '& .MuiPaginationItem-page, & .MuiPaginationItem-previousNext': {
                                        minWidth: {xs: 44, sm: 26},
                                        minHeight: {xs: 44, sm: 'auto'},
                                    },
                                }}
                            />
                        </Box>
                    ) : null}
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
                onClose={() => navigate(`/operations/reservations${location.search}`)}
                onCheckIn={canUpdateReservation ? isGeneralMode && selectedReservation
                    ? (id) => { setCheckInError(''); setCheckInTarget({id, guestName: selectedReservation.guestName, tableLabel: selectedReservation.tableLabel}); }
                    : handleCheckIn : undefined}
                isCheckInPending={checkInMutation.isPending}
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
