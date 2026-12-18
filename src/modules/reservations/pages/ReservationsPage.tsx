import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
    Alert,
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
    EventOutlined,
    InfoOutlined,
    KeyboardArrowDownRounded,
    SearchOffOutlined,
    TuneRounded,
} from '@mui/icons-material';
import {useParams, useLocation} from 'react-router-dom';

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
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import type {Reservation, Event} from '@/types/firestore';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {MOBILE_NAV_LIFT, MOBILE_NAV_LIFT_FALLBACK} from '@utils/layout/constants';
import ReservationFormDialog from '@modules/floorEditor/components/ReservationFormDialog';
import EventSelector from '@modules/reservations/components/EventSelector';
import ReservationSearch from '@modules/reservations/components/ReservationSearch';
import StatCards from '@modules/reservations/components/StatCards';
import ReservationCard from '@modules/reservations/components/ReservationCard';
import ReservationTable from '@modules/reservations/components/ReservationTable';
import ReservationDetailModal from '@modules/reservations/components/ReservationDetailModal';

// Shared styling for the page's info banners (no-active-event and event-passed).
const infoBannerSx = (theme: Theme) => ({
    borderRadius: 2,
    backgroundColor: theme.palette.backgroundInput,
    border: `1px solid ${theme.palette.borderPrimary}`,
    borderLeft: `4px solid ${theme.palette.primary.main}`,
    '& .MuiAlert-message': {color: theme.palette.text.primary},
    '& .MuiAlert-icon': {color: theme.palette.primary.main},
    '& .MuiAlertTitle-root': {color: theme.palette.text.primary, fontWeight: 600},
});

const PAGE_SIZE = 10;

function noopSheetOpen(): void {}

function ReservationsPage(): React.JSX.Element {
    const {
        navigate,
        isMobile,
        toggleDrawer,
        events,
        activeEvent,
        hasActiveEvent,
        showEventFilter,
        showPassedEventBanner,
        selectedEventId,
        setSelectedEventId,
        searchedData,
        allDisplayData,
        reservations,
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

    const {isDrawerOpen, closeDrawer} = useDrawer();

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

    // Data needed for ReservationFormDialog. The org comes from the ACTIVE venue,
    // which is role-aware (`useActiveVenue` resolves a team member's venues from
    // `users.venueIds`); the owner-scoped lookup used here always returned
    // undefined for a team member, so the dialog was created with an empty
    // organizationId.
    const {id: venueId, organizationId} = useActiveVenue();
    const eventId = selectedEventId ?? '';

    // Check In mutation
    const checkInMutation = useUpdateReservation();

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

    useEffect(() => {
        if (!isMobile || !filtersAvailable) setFiltersSheetOpen(false);
    }, [isMobile, filtersAvailable]);

    // Memoized so typing inside the sheet does not forward fresh slot identities
    // through Drawer → Modal → FocusTrap.
    const sheetPaperProps = useMemo(() => ({
        'data-testid': 'reservations-filters-sheet',
        'aria-labelledby': 'reservations-filters-title',
        sx: {
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            backgroundColor: 'backgroundApp',
            borderTop: '1px solid',
            borderColor: 'divider',
            boxShadow: theme.shadows[24],
            maxHeight: 'min(92dvh, calc(100dvh - 12px))',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
        },
    }), [theme.shadows]);
    const sheetSlotProps = useMemo(() => ({paper: sheetPaperProps}), [sheetPaperProps]);

    const handleEditReservation = useCallback((id: string) => {
        navigate(`/operations/reservations/${id}/edit${location.search}`);
    }, [navigate, location.search]);

    const handleOpenAdd = useCallback(() => {
        const params = new URLSearchParams(location.search);

        if (selectedEventId) params.set('eventId', selectedEventId);
        const search = params.toString();
        navigate(`/operations/reservations/add${search ? `?${search}` : ''}`);
    }, [navigate, location.search, selectedEventId]);

    const handleCloseForm = useCallback(() => {
        navigate(`/operations/reservations${location.search}`);
    }, [navigate, location.search]);

    const handleDelete = (id: string) => {
        setDeletingReservationId(id);
    };

    // Guard: redirect if reservationId doesn't exist after loading
    useEffect(() => {
        if (isEditMode && !isLoading && !editingReservation) {
            navigate(`/operations/reservations${location.search}`, {replace: true});
        }
    }, [isEditMode, isLoading, editingReservation, navigate, location.search]);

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

    // ── Error state ──
    if (isError && !isLoading) {
        return (
            <Box
                sx={{
                    minHeight: '100vh',
                    pb: {xs: MOBILE_NAV_LIFT, md: 0},
                    background:
                        'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
                }}
            >
                <Container maxWidth='lg' sx={{py: {xs: 3, md: 4}}}>
                    <Box
                        sx={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            minHeight: '60vh',
                            gap: 2,
                            textAlign: 'center',
                        }}
                    >
                        <Typography variant='h5' sx={{fontWeight: 600, color: 'text.primary'}}>
                            Error loading reservations
                        </Typography>
                        <Typography variant='body2' color='text.secondary'>
                            {errorMessage}
                        </Typography>
                        <Button variant='contained' onClick={handleRefetch}>
                            Retry
                        </Button>
                    </Box>
                </Container>
            </Box>
        );
    }

    // ── Loading state: header + divider + spinner, nothing else ──
    if (isLoading) {
        return (
            <PageShell>
                <PageHeader
                    title='Reservations'
                    helper='Manage reservations for the selected event.'
                    onBack={() => navigate(-1)}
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
                helper='Manage reservations for the selected event.'
                onBack={() => navigate(-1)}
                onToggleDrawer={toggleDrawer}
                tools={(
                    <>
                        {isMobile ? (
                            <Stack
                                direction='row'
                                sx={{display: {xs: 'flex', sm: 'none'}, gap: 1.5, width: '100%', minWidth: 0, mb: 2}}
                            >
                                <Button
                                    data-testid='reservations-filters-open'
                                    variant='outlined'
                                    onClick={openFiltersSheet}
                                    aria-haspopup='dialog'
                                    aria-expanded={filtersSheetOpen}
                                    startIcon={<TuneRounded />}
                                    endIcon={<KeyboardArrowDownRounded />}
                                    sx={{
                                        flex: 1,
                                        minWidth: 0,
                                        height: 44,
                                        borderRadius: '16px',
                                        borderColor: 'borderPrimary',
                                        bgcolor: 'background.paper',
                                        color: 'text.primary',
                                        textTransform: 'none',
                                        justifyContent: 'space-between',
                                        px: 2,
                                        '&:hover': {
                                            borderColor: 'borderLight',
                                            bgcolor: 'backgroundSurfaceLight',
                                        },
                                    }}
                                >
                                    <Box sx={{textAlign: 'left', flex: 1, minWidth: 0}}>
                                        <Typography variant='subtitle2' sx={{fontWeight: 700}}>
                                            Filters
                                        </Typography>
                                    </Box>
                                </Button>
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
                                        {showEventFilter && (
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
                            stats={!selectedEventId && !hasActiveEvent ? {todayReservations: 0, checkedIn: 0, pending: 0, waitList: 0, history: 0} : stats}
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
                        {showEventFilter && (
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

            {/* No active event — info banner */}
            {!selectedEventId && !hasActiveEvent && events !== undefined && (
                <Container maxWidth='lg' sx={{pt: 2.5}}>
                    <Alert
                        severity='info'
                        icon={<InfoOutlined />}
                        sx={infoBannerSx}
                    >
                        <AlertTitle>No Active Event</AlertTitle>
                        <Typography variant='body2' sx={{color: 'textMuted'}}>
                            Activate the event or select an event from the dropdown above to view and manage its reservations.
                        </Typography>
                    </Alert>
                </Container>
            )}

            {/* Passed event — info banner */}
            {showPassedEventBanner && (
                <Container maxWidth='lg' sx={{pt: 0, pb: '8px'}}>
                    <Alert
                        severity='info'
                        icon={<InfoOutlined />}
                        sx={infoBannerSx}
                    >
                        <AlertTitle>The current event has already passed.</AlertTitle>
                        <Typography variant='body2' sx={{color: 'textMuted'}}>
                            Please adjust the event date or choose a different one.
                        </Typography>
                    </Alert>
                </Container>
            )}

            {/* No active event — show empty state */}
            {!selectedEventId && !hasActiveEvent && (
                <Box sx={{flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', pb: {xs: MOBILE_NAV_LIFT, md: 0}}}>
                    <Container maxWidth='lg'>
                        <Box
                            sx={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 2,
                                textAlign: 'center',
                            }}
                        >
                            <EventOutlined
                                sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4}}
                            />
                            <Typography
                                sx={(theme) => ({
                                    fontSize: '18px',
                                    fontWeight: 600,
                                    color: theme.palette.text.secondary,
                                })}
                            >
                                No reservations found
                            </Typography>
                            <Typography
                                sx={(theme) => ({
                                    fontSize: '14px',
                                    color: theme.palette.textMuted,
                                    textAlign: 'center',
                                    maxWidth: '320px',
                                })}
                            >
                                Event must be active first to view reservations here.
                            </Typography>
                        </Box>
                    </Container>
                </Box>
            )}

            {/* Event selected — empty reservations */}
            {selectedEventId && searchedData.length === 0 ? (
                <Box sx={{flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', pb: {xs: MOBILE_NAV_LIFT, md: 0}}}>
                    <Container maxWidth='lg'>
                        <Box
                            sx={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 2,
                                textAlign: 'center',
                            }}
                        >
                            <SearchOffOutlined
                                sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4}}
                            />
                            <Typography
                                sx={(theme) => ({
                                    fontSize: '18px',
                                    fontWeight: 600,
                                    color: theme.palette.text.secondary,
                                })}
                            >
                                No reservations found
                            </Typography>
                            <Typography
                                sx={(theme) => ({
                                    fontSize: '14px',
                                    color: theme.palette.textMuted,
                                    textAlign: 'center',
                                    maxWidth: '320px',
                                })}
                            >
                                {allDisplayData.length === 0
                                    ? 'No reservations for this event yet.'
                                    : searchQuery.trim()
                                        ? 'Try adjusting your search query.'
                                        : 'Try adjusting the status filter.'}
                            </Typography>
                        </Box>
                    </Container>
                </Box>
            ) : selectedEventId && searchedData.length > 0 ? (
                <PageScrollArea>
                    {isMobile ? (
                            <Stack spacing={1.5}>
                                {pagedReservations.map((r) => (
                                    <ReservationCard
                                        key={r.id}
                                        reservation={r}
                                        onClick={() =>
                                            navigate(`/operations/reservations/${r.id}/details${location.search}`)
                                        }
                                        onEdit={canUpdateReservation ? handleEditReservation : undefined}
                                        onDelete={canDeleteReservation ? handleDelete : undefined}
                                    />
                                ))}
                            </Stack>
                        ) : (
                            <ReservationTable
                                reservations={pagedReservations}
                                onSelect={(id) => navigate(`/operations/reservations/${id}/details${location.search}`)}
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
                    onChange={(newValue) => {
                        if (newValue === 'menu') {
                            toggleDrawer();
                        } else {
                            closeDrawer();

                            if (newValue === 'events') {
                                navigate('/operations/events');
                            } else if (newValue === 'reservations') {
                                navigate('/operations/reservations');
                            } else {
                                navigate('/dashboard');
                            }
                        }
                    }}
                />
            )}

            {/* Detail modal */}
            <ReservationDetailModal
                open={isDetailsMode}
                reservation={selectedReservation}
                onClose={() => navigate(`/operations/reservations${location.search}`)}
                onCheckIn={canUpdateReservation ? handleCheckIn : undefined}
                isCheckInPending={checkInMutation.isPending}
                canUpdateReservation={canUpdateReservation}
                floorMapId={selectorEvents?.find((e) => e.id === selectedReservation?.eventId)?.floorMapSnapshotId ?? undefined}
            />

            {/* Add / Edit Reservation dialog */}
            <ReservationFormDialog
                open={dialogOpen}
                onClose={handleCloseForm}
                enableEventSelection={isAddMode}
                eventId={eventId}
                venueId={venueId ?? ''}
                organizationId={organizationId ?? ''}
                existingReservation={editingReservation ?? undefined}
            />

            {/* Delete confirmation dialog */}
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
