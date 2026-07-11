import {
    Box,
    Button,
    CircularProgress,
    Container,
    Divider,
    IconButton,
    Stack,
    Typography,
} from '@mui/material';
import {
    ArrowBackRounded,
    EventOutlined,
    MenuOutlined,
    SearchOffOutlined,
} from '@mui/icons-material';

import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useReservationsPage} from '@modules/reservations/hooks/useReservationsPage';
import {useUpdateReservation} from '@/hooks/reservations.hooks';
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
        isGeneralMode,
        searchedData,
        allDisplayData,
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

    // Derive selected display data for modal
    const selectedReservation = selectedReservationId
        ? searchedData.find((r) => r.id === selectedReservationId) ?? null
        : null;

    // Check In mutation
    const checkInMutation = useUpdateReservation();

    const handleCheckIn = (id: string) => {
        checkInMutation.mutate({reservationId: id, data: {status: 'checked_in'}});
        setSelectedReservationId(null);
    };

    // ── Error state ──
    if (isError && !isLoading) {
        return (
            <Box
                sx={{
                    minHeight: '100vh',
                    pb: {xs: 7, md: 0},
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
                height: '100dvh',
                overflow: 'hidden',
                background:
                    'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
            }}
        >
            {/* Fixed header section */}
            <Box sx={{flexShrink: 0, overflow: 'visible'}}>
                <Container maxWidth='lg' sx={{pt: {xs: 2, md: 3}}}>
                    {/* Header */}
                    <Box sx={{display: 'flex', alignItems: 'center', mb: 2, gap: 1}}>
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
                            mb: 2,
                            color: 'rgba(255, 255, 255, 0.25)',
                        }}
                    >
                        Manage and monitor reservations for the selected event
                    </Typography>

                    {/* Divider */}
                    <Divider sx={{mb: 3, borderColor: 'rgba(255, 255, 255, 0.08)'}} />

                    {!isLoading && (
                        <>
                            {/* Event Selector row */}
                            <Box
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1.5,
                                    mb: 2.5,
                                    flexDirection: {xs: 'column', sm: 'row'},
                                }}
                            >
                                <EventSelector
                                    events={events ?? []}
                                    selectedEventId={selectedEventId}
                                    onChange={setSelectedEventId}
                                    disabled={isGeneralMode}
                                />
                            </Box>

                            {/* Search */}
                            <ReservationSearch
                                value={searchQuery}
                                onChange={setSearchQuery}
                            />

                            {/* Stat Cards */}
                            <StatCards stats={stats} />

                            {/* Tabs */}
                            <Box sx={{mb: 0}}>
                                <ReservationTabs
                                    value={activeTab}
                                    onChange={setActiveTab}
                                />
                            </Box>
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

            {/* Scrollable content */}
            {!isLoading && (
                <Box sx={{flex: 1, overflowY: 'auto', pb: {xs: 7, md: 0}}}>
                    <Container maxWidth='lg' sx={{pt: 2.5, pb: {xs: 2, md: 3}}}>
                        {/* Empty state: no events */}
                        {events && events.length === 0 && (
                            <Box
                                sx={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    minHeight: {xs: 'calc(100vh - 280px)', md: '40vh'},
                                    gap: 2,
                                    textAlign: 'center',
                                }}
                            >
                                <EventOutlined
                                    sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4}}
                                />
                                <Typography variant='h5' sx={{fontWeight: 600, color: 'text.primary'}}>
                                    No events found
                                </Typography>
                                <Typography variant='body1' color='text.secondary'>
                                    Create an event first to start managing reservations.
                                </Typography>
                            </Box>
                        )}

                        {/* Empty state: no reservations matching filters */}
                        {events && events.length > 0 && searchedData.length === 0 && (
                            <Box
                                sx={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    minHeight: {xs: 'calc(100vh - 280px)', md: '40vh'},
                                    gap: 2,
                                    textAlign: 'center',
                                }}
                            >
                                <SearchOffOutlined
                                    sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4}}
                                />
                                <Typography variant='h5' sx={{fontWeight: 600, color: 'text.primary'}}>
                                    No reservations found
                                </Typography>
                                <Typography variant='body1' color='text.secondary'>
                                    {allDisplayData.length === 0
                                        ? 'No reservations for this event yet.'
                                        : searchQuery.trim()
                                            ? 'Try adjusting your search query.'
                                            : 'Try adjusting the tab filter.'}
                                </Typography>
                            </Box>
                        )}

                        {/* Reservations list */}
                        {events && events.length > 0 && searchedData.length > 0 && (
                            <>
                                {isMobile ? (
                                    <Stack spacing={1.5}>
                                        {searchedData.map((r) => (
                                            <ReservationCard
                                                key={r.id}
                                                reservation={r}
                                                onClick={() =>
                                                    setSelectedReservationId(r.id)
                                                }
                                            />
                                        ))}
                                    </Stack>
                                ) : (
                                    <ReservationTable
                                        reservations={searchedData}
                                        onSelect={(id) => setSelectedReservationId(id)}
                                    />
                                )}
                            </>
                        )}
                    </Container>
                </Box>
            )}

            {/* Mobile bottom nav */}
            {isMobile && (
                <MobileBottomNav
                    value='overview'
                    onChange={(newValue) => {
                        if (newValue === 'menu') {
                            toggleDrawer();
                        } else {
                            navigate('/dashboard');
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
            />
        </Box>
    );
}

export default ReservationsPage;
