import React, {useMemo, useState} from 'react';
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    CircularProgress,
    Container,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    IconButton,
    Stack,
    Typography,
} from '@mui/material';
import {
    AddRounded,
    ArrowBackRounded,
    EventOutlined,
    InfoOutlined,
    MenuOutlined,
    SearchOffOutlined,
} from '@mui/icons-material';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useReservationsPage} from '@modules/reservations/hooks/useReservationsPage';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useDeleteReservation, useUpdateReservation} from '@/hooks/reservations.hooks';
import type {Reservation} from '@/types/firestore';
import {useVenuesByOwner} from '@/hooks/venues.hooks';
import {selectUser} from '@/redux/authentication/authenticationSelectors';
import {useAppSelector} from '@/redux/hooks';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {MOBILE_NAV_LIFT, MOBILE_NAV_LIFT_FALLBACK} from '@utils/layout/constants';
import ReservationFormDialog from '@modules/floorEditor/components/ReservationFormDialog';
import EventSelector from '@modules/reservations/components/EventSelector';
import ReservationTabs from '@modules/reservations/components/ReservationTabs';
import ReservationSearch from '@modules/reservations/components/ReservationSearch';
import StatCards from '@modules/reservations/components/StatCards';
import ReservationCard from '@modules/reservations/components/ReservationCard';
import ReservationTable from '@modules/reservations/components/ReservationTable';
import ReservationDetailModal from '@modules/reservations/components/ReservationDetailModal';

function ReservationsPage(): React.JSX.Element {
    const {
        navigate,
        isMobile,
        toggleDrawer,
        events,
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
        selectedReservationId,
        setSelectedReservationId,
        isLoading,
        isError,
        errorMessage,
        handleRefetch,
    } = useReservationsPage();

    const hasActiveEvent = events?.some((event) => event.isActive) ?? false;

    const {isDrawerOpen, closeDrawer} = useDrawer();

    // Derive selected display data for modal
    const selectedReservation = selectedReservationId
        ? searchedData.find((r) => r.id === selectedReservationId) ?? null
        : null;

    // Add Reservation dialog state
    const [showAddForm, setShowAddForm] = useState(false);

    // Data needed for ReservationFormDialog
    const user = useAppSelector(selectUser);
    const {id: venueId} = useActiveVenue();
    const {data: venuesData} = useVenuesByOwner(user?.uid);
    const activeVenue = venuesData?.find((v) => v.id === venueId);
    const organizationId = activeVenue?.organizationId ?? '';
    const eventId = selectedEventId ?? '';

    // Check In mutation
    const checkInMutation = useUpdateReservation();

    const handleCheckIn = (id: string) => {
        checkInMutation.mutate({reservationId: id, data: {status: 'checked_in'}});
        setSelectedReservationId(null);
    };

    // Edit / Delete flows
    const [editingReservationId, setEditingReservationId] = useState<string | null>(null);
    const [deletingReservationId, setDeletingReservationId] = useState<string | null>(null);
    const deleteMutation = useDeleteReservation();

    const editingReservation: Reservation | null = useMemo(
        () => (reservations && editingReservationId ? reservations.find((r) => r.id === editingReservationId) ?? null : null),
        [reservations, editingReservationId]
    );

    const handleEdit = (id: string) => {
        setEditingReservationId(id);
    };

    const handleDelete = (id: string) => {
        setDeletingReservationId(id);
    };

    const handleConfirmDelete = () => {
        if (!deletingReservationId) return;
        deleteMutation.mutate(deletingReservationId);
        setDeletingReservationId(null);
    };

    // ── Error state ──
    if (isError && !isLoading) {
        return (
            <Box
                sx={{
                    minHeight: '100vh',
                    pb: {xs: [MOBILE_NAV_LIFT_FALLBACK, MOBILE_NAV_LIFT], md: 0},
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

    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']},
                overflow: 'hidden',
                background:
                    'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
            }}
        >
            {/* Fixed header section */}
            <Box sx={{flexShrink: 0, overflow: 'visible'}}>
                <Container maxWidth='lg' sx={[{pt: {xs: 2, md: 3}}, {pt: {xs: 'calc(16px + env(safe-area-inset-top))', md: 3}}]}>
                    {/* Header */}
                    <Box sx={{display: 'flex', alignItems: 'center', mb: '5px', gap: 1}}>
                        <IconButton
                            onClick={() => navigate(-1)}
                            sx={{color: 'text.secondary'}}
                        >
                            <ArrowBackRounded />
                        </IconButton>
                        <Typography
                            variant='h4'
                            sx={{
                                fontWeight: 700,
                                fontSize: {xs: '1.35rem', md: '1.75rem'},
                                flex: 1,
                            }}
                        >
                            Reservations
                        </Typography>
                        <IconButton
                            onClick={toggleDrawer}
                            sx={{
                                display: {xs: 'none', md: 'inline-flex'},
                                color: 'text.secondary',
                            }}
                        >
                            <MenuOutlined />
                        </IconButton>
                    </Box>

                    {/* Subtitle */}
                    <Typography
                        variant='body1'
                        sx={{
                            mb: '5px',
                            color: 'rgba(255, 255, 255, 0.25)',
                        }}
                    >
                        Manage reservations for the selected event.
                    </Typography>

                    {/* Divider */}
                    <Divider sx={{mb: '10px', borderColor: 'rgba(255, 255, 255, 0.08)'}} />

                    {!isLoading && (
                        <>
                            {/* Search + EventSelector + Add Reservation row */}
                            <Box
                                sx={{
                                    display: 'flex',
                                    flexDirection: {xs: 'column', sm: 'row'},
                                    gap: 2,
                                    mb: 2,
                                    alignItems: {xs: 'stretch', sm: 'center'},
                                }}
                            >
                                {/* Search — full width on mobile */}
                                <ReservationSearch
                                    value={searchQuery}
                                    onChange={setSearchQuery}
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
                                        flex: {sm: 1},
                                    }}
                                >
                                    <Box sx={{flex: {xs: 1, sm: 'none'}}}>
                                        <EventSelector
                                            events={events ?? []}
                                            selectedEventId={selectedEventId}
                                            onChange={setSelectedEventId}
                                        />
                                    </Box>
                                    <Button
                                        variant='contained'
                                        size='medium'
                                        onClick={() => setShowAddForm(true)}
                                        sx={{
                                            ml: {sm: 'auto'},
                                            flexShrink: 0,
                                            whiteSpace: 'nowrap',
                                            fontWeight: 600,
                                            borderRadius: 1.5,
                                            px: {xs: 0, md: 2.5},
                                            minWidth: {xs: 44, md: 'auto'},
                                            height: {xs: 44, md: 'auto'},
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
                                                display: {xs: 'none', md: 'inline-flex'},
                                                alignItems: 'center',
                                                gap: 1,
                                            }}
                                        >
                                            <AddRounded sx={{fontSize: 22}} />
                                            Add Reservation
                                        </Box>
                                        <AddRounded
                                            sx={{
                                                display: {xs: 'block', md: 'none'},
                                                fontSize: 24,
                                                m: 0,
                                            }}
                                        />
                                    </Button>
                                </Box>
                            </Box>

                            {/* Stat Cards */}
                            <StatCards stats={stats} />

                            {/* Tabs */}
                            <Box sx={{mb: 0}}>
                                <ReservationTabs
                                    value={activeTab}
                                    onChange={setActiveTab}
                                />
                            </Box>

                            {/* No event selected — info alert */}
                            {!selectedEventId && events && events.length > 0 && (
                                <Alert
                                    severity='info'
                                    icon={<InfoOutlined />}
                                    sx={(theme) => ({
                                        borderRadius: 2,
                                        mt: 2.5,
                                        backgroundColor: theme.palette.backgroundInput,
                                        border: `1px solid ${theme.palette.borderPrimary}`,
                                        borderLeft: `4px solid ${theme.palette.primary.main}`,
                                        '& .MuiAlert-message': {
                                            color: theme.palette.text.primary,
                                        },
                                        '& .MuiAlert-icon': {
                                            color: theme.palette.primary.main,
                                        },
                                        '& .MuiAlertTitle-root': {
                                            color: theme.palette.text.primary,
                                            fontWeight: 600,
                                        },
                                    })}
                                >
                                    <AlertTitle>No Active Event</AlertTitle>
                                    <Typography variant='body2' sx={{color: 'textMuted'}}>
                                        Select an event from the dropdown above to view and manage its reservations.
                                    </Typography>
                                </Alert>
                            )}
                        </>
                    )}
                </Container>
            </Box>

            {/* Loading spinner */}
            {isLoading && (
                <Box
                    sx={{
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        flex: 1,
                    }}
                >
                    <CircularProgress size={40} sx={{color: 'primary.main'}} />
                </Box>
            )}

            {/* No active event — show empty state */}
            {!isLoading && !selectedEventId && !hasActiveEvent && (
                <Box sx={{flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', pb: {xs: [MOBILE_NAV_LIFT_FALLBACK, MOBILE_NAV_LIFT], md: 0}}}>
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
                                No events found
                            </Typography>
                            <Typography
                                sx={(theme) => ({
                                    fontSize: '14px',
                                    color: theme.palette.textMuted,
                                    textAlign: 'center',
                                    maxWidth: '320px',
                                })}
                            >
                                Try adjusting the search or tab filter.
                            </Typography>
                        </Box>
                    </Container>
                </Box>
            )}

            {/* Event selected — empty reservations */}
            {!isLoading && selectedEventId && events && events.length > 0 && searchedData.length === 0 ? (
                <Box sx={{flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', pb: {xs: [MOBILE_NAV_LIFT_FALLBACK, MOBILE_NAV_LIFT], md: 0}}}>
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
                                        : 'Try adjusting the tab filter.'}
                            </Typography>
                        </Box>
                    </Container>
                </Box>
            ) : !isLoading && selectedEventId && events && events.length > 0 && searchedData.length > 0 ? (
                <Box sx={{flex: 1, overflowY: 'auto', pb: {xs: [MOBILE_NAV_LIFT_FALLBACK, MOBILE_NAV_LIFT], md: 0}}}>
                    <Container maxWidth='lg' sx={{pt: 2.5, pb: {xs: 2, md: 3}}}>
                        {isMobile ? (
                            <Stack spacing={1.5}>
                                {searchedData.map((r) => (
                                    <ReservationCard
                                        key={r.id}
                                        reservation={r}
                                        onClick={() =>
                                            setSelectedReservationId(r.id)
                                        }
                                        onEdit={handleEdit}
                                        onDelete={handleDelete}
                                    />
                                ))}
                            </Stack>
                        ) : (
                            <ReservationTable
                                reservations={searchedData}
                                onSelect={(id) => setSelectedReservationId(id)}
                                onEdit={handleEdit}
                                onDelete={handleDelete}
                            />
                        )}
                    </Container>
                </Box>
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
                open={!!selectedReservationId}
                reservation={selectedReservation}
                onClose={() => setSelectedReservationId(null)}
                onCheckIn={handleCheckIn}
                isCheckInPending={checkInMutation.isPending}
            />

            {/* Add Reservation dialog */}
            {showAddForm && (
                <ReservationFormDialog
                    open={showAddForm}
                    onClose={() => setShowAddForm(false)}
                    eventId={eventId}
                    venueId={venueId ?? ''}
                    organizationId={organizationId}
                />
            )}

            {/* Edit Reservation dialog */}
            <ReservationFormDialog
                open={!!editingReservationId}
                onClose={() => setEditingReservationId(null)}
                eventId={eventId}
                venueId={venueId ?? ''}
                organizationId={organizationId}
                existingReservation={editingReservation ?? undefined}
            />

            {/* Delete confirmation dialog */}
            <Dialog
                open={!!deletingReservationId}
                onClose={() => setDeletingReservationId(null)}
                maxWidth='xs'
                fullWidth
                sx={{'& .MuiPaper-root': {borderRadius: '16px'}}}
            >
                <DialogTitle>Delete Reservation?</DialogTitle>
                <DialogContent>
                    <Typography variant='body2' sx={{color: 'text.secondary'}}>
                        Are you sure you want to delete this reservation? This action cannot be undone.
                    </Typography>
                </DialogContent>
                <DialogActions sx={{px: 3, pb: 2}}>
                    <Button onClick={() => setDeletingReservationId(null)} variant='outlined' size='small' disabled={deleteMutation.isPending}>
                        Cancel
                    </Button>
                    <Button onClick={handleConfirmDelete} variant='contained' color='error' size='small' disabled={deleteMutation.isPending}>
                        {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}

export default ReservationsPage;
