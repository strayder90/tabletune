import React, {useCallback, useMemo, useState} from 'react';
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    CircularProgress,
    Container,
    Dialog,
    DialogContent,
    Divider,
    IconButton,
    Snackbar,
    Tab,
    Tabs,
    TextField,
    Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import {ArrowBackRounded, BoltOutlined, EventOutlined, HistoryOutlined, InfoOutlined, MenuOutlined, StarBorder} from '@mui/icons-material';
import {useNavigate} from 'react-router-dom';

import EventCard from '@modules/events/components/EventCard';
import LoadMoreButton from '@modules/events/components/LoadMoreButton';
import EventFormDialog from '@modules/events/components/EventFormDialog';
import DeleteEventDialog from '@modules/events/components/DeleteEventDialog';
import ConfirmActivateDialog from '@modules/events/components/ConfirmActivateDialog';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {MOBILE_NAV_LIFT, MOBILE_NAV_LIFT_FALLBACK} from '@utils/layout/constants';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useVenuesByOwner} from '@/hooks/venues.hooks';
import {useEventsCrud} from '@modules/events/hooks/useEventsCrud';
import {useReservationsByVenue} from '@/hooks/reservations.hooks';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useFloorMapsByVenue} from '@/hooks/floorMaps.hooks';
import {mapFirestoreEventsToDisplayData} from '@modules/events/utils/eventDisplayMapper';
import {
    filterEventsBySearch,
    filterEventsByTab,
} from '@modules/events/utils/eventsData';
import type {EventDisplayData, EventTab} from '@modules/events/types';
import type {Event} from '@/types/firestore';

const EVENTS_PER_PAGE = 10;

function EventsPage(): React.JSX.Element {
    const navigate = useNavigate();
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const [activeTab, setActiveTab] = useState<EventTab>('active');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const mobileSection = 'events' as const;
    const [visibleCount, setVisibleCount] = useState<number>(EVENTS_PER_PAGE);
    const [floorMapDialogEvent, setFloorMapDialogEvent] = useState<EventDisplayData | null>(null);

    // ── Auth + Data ──
    const user = useAppSelector(selectUser);
    const venuesQuery = useVenuesByOwner(user?.uid);
    const {
        eventsQuery,
        isFormOpen,
        editingEvent,
        isSubmitting,
        isActivating,
        isDeleting,
        deleteTarget,
        createError,
        successMessage,
        openCreateForm,
        openEditForm,
        closeForm,
        handleSubmit,
        openDeleteDialog,
        closeDeleteDialog,
        handleDeleteConfirm,
        handleSetActive,
        pendingActivateEventId,
        activeEventToReplace,
        newEventToActivate,
        closeActivateConfirm,
        handleActivateConfirm,
        clearSuccessMessage,
    } = useEventsCrud();

    const isLoadingEvents = eventsQuery.isLoading;

    const {id: activeVenueId} = useActiveVenue();
    const {data: reservations = []} = useReservationsByVenue(activeVenueId);
    const {data: floorMaps = []} = useFloorMapsByVenue(activeVenueId);

    // Build venue name lookup map from venuesQuery
    const venueNameMap = useMemo<Record<string, string>>(() => {
        const map: Record<string, string> = {};

        if (venuesQuery.data) {
            for (const v of venuesQuery.data) {
                map[v.id] = v.name;
            }
        }

        return map;
    }, [venuesQuery.data]);

    // Compute guest counts per event from reservations
    const guestCountMap = useMemo<Record<string, {confirmed: number; total: number}>>(() => {
        const map: Record<string, {confirmed: number; total: number}> = {};

        for (const res of reservations) {
            if (res.status === 'cancelled' || res.status === 'no_show') continue;

            const entry = map[res.eventId] ?? {confirmed: 0, total: 0};
            entry.total += res.guestsCount;

            if (res.status === 'checked_in') {
                entry.confirmed += res.guestsCount;
            }

            map[res.eventId] = entry;
        }

        return map;
    }, [reservations]);

    // Build floor map name lookup: floorMapId → name
    const floorMapsByNameMap = useMemo<Record<string, string>>(() => {
        const map: Record<string, string> = {};

        for (const fm of floorMaps) {
            map[fm.id] = fm.name;
        }

        return map;
    }, [floorMaps]);

    // Convert Firestore Event[] to EventDisplayData[] with guest counts
    const allEvents = useMemo<EventDisplayData[]>(() => {
        const rawEvents = eventsQuery.data ?? [];
        const events = mapFirestoreEventsToDisplayData(rawEvents, venueNameMap);

        for (const evt of events) {
            const counts = guestCountMap[evt.id];

            if (counts) {
                evt.guestsConfirmed = counts.confirmed;
                evt.guestsTotal = counts.total;
            }

            // Resolve floor map name: from Event doc (createEventWithSnapshot) or from floorMapSnapshotId via floor maps
            if (!evt.floorMapName) {
                const rawEvent = rawEvents.find((e) => e.id === evt.id);

                if (rawEvent?.floorMapSnapshotId) {
                    evt.floorMapName = floorMapsByNameMap[rawEvent.floorMapSnapshotId] ?? '';
                }
            }
        }

        return events;
    }, [eventsQuery.data, venueNameMap, guestCountMap, floorMapsByNameMap]);

    const tabFiltered = useMemo<EventDisplayData[]>(
        () => filterEventsByTab(allEvents, activeTab, new Date()),
        [allEvents, activeTab]
    );

    const searchedEvents = useMemo<EventDisplayData[]>(
        () => filterEventsBySearch(tabFiltered, searchQuery),
        [tabFiltered, searchQuery]
    );

    const visibleEvents = useMemo<EventDisplayData[]>(
        () => searchedEvents.slice(0, visibleCount),
        [searchedEvents, visibleCount]
    );

    const hasMore = visibleCount < searchedEvents.length;

    const handleLoadMore = useCallback(() => {
        setVisibleCount((prev) => prev + EVENTS_PER_PAGE);
    }, []);

    const handleTabChange = useCallback((_event: React.SyntheticEvent, newValue: number) => {
        const tabMap: EventTab[] = ['active', 'upcoming', 'past'];
        setActiveTab(tabMap[newValue]);
        setVisibleCount(EVENTS_PER_PAGE);
    }, []);

    const handleSearchChange = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            setSearchQuery(e.target.value);
            setVisibleCount(EVENTS_PER_PAGE);
        },
        []
    );

    const handleEventClick = useCallback(
        (event: EventDisplayData): void => {
            if (event.hasFloorMap) {
                navigate('/events/' + event.id + '/floor');
            } else {
                setFloorMapDialogEvent(event);
            }
        },
        [navigate]
    );

    const handleEditEvent = useCallback(
        (displayEvent: EventDisplayData) => {
            // Find the Firestore Event from query data
            const firestoreEvent = eventsQuery.data?.find(
                (e: Event) => e.id === displayEvent.id
            );

            if (firestoreEvent) {
                openEditForm(firestoreEvent);
            }
        },
        [eventsQuery.data, openEditForm]
    );

    const handleDeleteFromCard = useCallback(
        (displayEvent: EventDisplayData) => {
            const firestoreEvent = eventsQuery.data?.find(
                (e: Event) => e.id === displayEvent.id
            );

            if (firestoreEvent) {
                openDeleteDialog(firestoreEvent);
            }
        },
        [eventsQuery.data, openDeleteDialog]
    );

    const handleSetActiveFromCard = useCallback(
        (displayEvent: EventDisplayData) => {
            const firestoreEvent = eventsQuery.data?.find(
                (e: Event) => e.id === displayEvent.id
            );

            if (firestoreEvent) {
                handleSetActive(firestoreEvent.id);
            }
        },
        [eventsQuery.data, handleSetActive]
    );

    const isEmpty = searchedEvents.length === 0;

    return (
        <Box sx={{display: 'flex', flexDirection: 'column', height: '100dvh', overflow: 'hidden', background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)'}}>
            {/* Fixed header section */}
            <Box sx={{flexShrink: 0, overflow: 'visible'}}>
                <Container maxWidth='lg' sx={[{pt: {xs: 3, md: 4}}, {pt: {xs: 'calc(24px + env(safe-area-inset-top))', md: 4}}]}>
                    {/* Header */}
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            mb: 3,
                            gap: 1.5,
                        }}
                    >
                        <IconButton onClick={() => navigate(-1)} sx={{color: 'text.secondary'}}>
                            <ArrowBackRounded />
                        </IconButton>
                        <Typography
                            variant='h4'
                            sx={{
                                fontWeight: 700,
                                fontSize: {xs: '1.35rem', md: '1.75rem'},
                                letterSpacing: '-0.02em',
                                flex: 1,
                            }}
                        >
                            Events
                        </Typography>

                        <IconButton onClick={toggleDrawer} sx={{display: {xs: 'none', md: 'inline-flex'}, color: 'text.secondary'}}>
                            <MenuOutlined />
                        </IconButton>
                    </Box>

                    {/* Description */}
                    <Typography variant='body1' sx={{mb: 2, color: 'rgba(255, 255, 255, 0.25)'}}>
                        Manage all events and floors.
                    </Typography>

                    <Divider sx={{mb: 2, borderColor: 'rgba(255, 255, 255, 0.08)'}} />

                    {/* Search + Add Event row */}
                    <Box
                        sx={{
                            display: 'flex',
                            flexDirection: 'row',
                            gap: 2,
                            mb: 2,
                            alignItems: 'center',
                        }}
                    >
                        <TextField
                            value={searchQuery}
                            onChange={handleSearchChange}
                            placeholder='Search events...'
                            slotProps={{
                                input: {
                                    startAdornment: (
                                        <SearchRoundedIcon
                                            sx={(theme) => ({
                                                fontSize: '18px',
                                                color: theme.palette.textMuted,
                                                mr: 1.5,
                                            })}
                                        />
                                    ),
                                },
                            }}
                            sx={(theme) => ({
                                flex: 1,
                                maxWidth: {md: '300px'},
                                '& .MuiOutlinedInput-root': {
                                    height: {xs: '44px', md: '42px'},
                                    borderRadius: '14px',
                                    backgroundColor: theme.palette.backgroundInput,
                                    '& fieldset': {
                                        borderColor: theme.palette.borderPrimary,
                                    },
                                    '&:hover fieldset': {
                                        borderColor: theme.palette.borderLight,
                                    },
                                    '&.Mui-focused fieldset': {
                                        borderColor: theme.palette.borderFocus,
                                    },
                                },
                                '& .MuiInputBase-input': {
                                    color: theme.palette.text.primary,
                                    fontSize: '14px',
                                    '&::placeholder': {
                                        color: theme.palette.textMuted,
                                        opacity: 1,
                                    },
                                },
                                /* Kill browser autofill blue background */
                                '& input:-webkit-autofill': {
                                    WebkitBoxShadow: `0 0 0 30px ${theme.palette.backgroundInput} inset !important`,
                                    WebkitTextFillColor: `${theme.palette.text.primary} !important`,
                                },
                            })}
                            />
                            {/* Desktop: icon + text, far right; Mobile: icon only, centered */}
                            <Button
                                variant='contained'
                                size='medium'
                                onClick={openCreateForm}
                                sx={{
                                    whiteSpace: 'nowrap',
                                    fontWeight: 600,
                                    borderRadius: 1.5,
                                    px: {xs: 0, md: 2.5},
                                    minWidth: {xs: 44, md: 'auto'},
                                    height: {xs: 44, md: 'auto'},
                                    flexShrink: 0,
                                    ml: 'auto',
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
                                    <AddRoundedIcon sx={{fontSize: '22px'}} />
                                    Add Event
                                </Box>
                                <AddRoundedIcon
                                    sx={{
                                        display: {xs: 'block', md: 'none'},
                                        fontSize: '24px',
                                        m: 0,
                                    }}
                                />
                            </Button>
                        </Box>

                    {/* Today / Upcoming / Past tabs */}
                    <Box sx={{mb: 0}}>
                        <Tabs
                            value={['active', 'upcoming', 'past'].indexOf(activeTab)}
                            onChange={handleTabChange}
                            textColor='primary'
                            indicatorColor='primary'
                            sx={{
                                minHeight: 36,
                                '& .MuiTab-root': {
                                    textTransform: 'none',
                                    fontWeight: 600,
                                    fontSize: '0.85rem',
                                    minHeight: 36,
                                    py: 0.5,
                                    px: 2,
                                },
                            }}
                        >
                            <Tab label='Active' icon={<StarBorder sx={{fontSize: 16}} />} iconPosition='start' />
                            <Tab label='Upcoming' icon={<BoltOutlined sx={{fontSize: 16}} />} iconPosition='start' />
                            <Tab label='Past' icon={<HistoryOutlined sx={{fontSize: 16}} />} iconPosition='start' />
                        </Tabs>
                    </Box>
                </Container>
            </Box>  {/* end fixed header */}

            {!isLoadingEvents && activeTab === 'active' && isEmpty && !searchQuery && (
                <Container maxWidth='lg' sx={{pt: 2.5}}>
                    <Alert
                        severity='info'
                        icon={<InfoOutlined />}
                        sx={(theme) => ({
                            borderRadius: 2,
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
                        <AlertTitle>No Active Events</AlertTitle>
                        <Typography variant='body2' sx={{color: 'textMuted'}}>
                            Set an event to active state in order to display it here.
                        </Typography>
                    </Alert>
                </Container>
            )}

            {isLoadingEvents ? (
                <Box sx={{display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1}}>
                    <CircularProgress size={40} sx={{color: 'primary.main'}} />
                </Box>
            ) : isEmpty ? (
                <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, gap: 2}}>
                    <EventOutlined sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4}} />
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
                        {searchQuery
                            ? 'Try adjusting your search or filters to find what you\'re looking for.'
                            : activeTab === 'active'
                                ? 'There are no active events to display in this section.'
                                : 'There are no upcoming events to display in this section.'}
                    </Typography>
                </Box>
            ) : (
                <Box sx={{flex: 1, overflowY: 'auto', pb: {xs: [MOBILE_NAV_LIFT_FALLBACK, MOBILE_NAV_LIFT], md: 0}}}>
                    <Container maxWidth='lg' sx={{pt: 2.5, pb: {xs: 2, md: 3}}}>
                        <Box sx={{display: 'grid', gridTemplateColumns: {xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)'}, gap: 2}}>
                            {visibleEvents.map((eventItem) => (
                                <EventCard
                                    key={eventItem.id}
                                    event={eventItem}
                                    onClick={() => handleEventClick(eventItem)}
                                    onEdit={() => handleEditEvent(eventItem)}
                                    onSetActive={() => handleSetActiveFromCard(eventItem)}
                                    onDelete={() => handleDeleteFromCard(eventItem)}
                                />
                            ))}
                        </Box>

                        {hasMore && !isEmpty && (
                            <Box sx={{mt: 3}}>
                                <LoadMoreButton onClick={handleLoadMore} />
                            </Box>
                        )}
                    </Container>
                </Box>
            )}

            {/* Mobile Bottom Nav */}
            <MobileBottomNav
                value={mobileSection}
                isMenuActive={isDrawerOpen}
                onChange={(newValue) => {
                    if (newValue === 'menu') {
                        toggleDrawer();
                    } else if (newValue === 'overview') {
                        closeDrawer();
                        navigate('/dashboard');
                    } else if (newValue === 'reservations') {
                        closeDrawer();
                        navigate('/operations/reservations');
                    } else {
                        // events — already on this page
                        closeDrawer();
                    }
                }}
            />

            {/* ── Event Form Dialog ── */}
            <EventFormDialog
                open={isFormOpen}
                event={editingEvent}
                isSubmitting={isSubmitting}
                onSubmit={handleSubmit}
                onClose={closeForm}
                isDeleting={isDeleting}
                submitError={createError}
            />

            {/* ── Delete Confirmation Dialog ── */}
            <DeleteEventDialog
                open={Boolean(deleteTarget)}
                eventName={deleteTarget?.name ?? ''}
                isSubmitting={isDeleting}
                submitError={null}
                onClose={closeDeleteDialog}
                onConfirm={handleDeleteConfirm}
            />

            {/* ── Confirm Activate Dialog ── */}
            <ConfirmActivateDialog
                open={Boolean(pendingActivateEventId)}
                activeEventName={activeEventToReplace}
                newEventName={newEventToActivate}
                isSubmitting={isActivating}
                onClose={closeActivateConfirm}
                onConfirm={handleActivateConfirm}
            />

            {/* ── Success Snackbar ── */}
            <Snackbar
                open={Boolean(successMessage)}
                autoHideDuration={4000}
                onClose={clearSuccessMessage}
                anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
            >
                <Alert
                    onClose={clearSuccessMessage}
                    severity='success'
                    variant='filled'
                    sx={{width: '100%'}}
                >
                    {successMessage}
                </Alert>
            </Snackbar>

            {/* No Floor Map Dialog */}
            <Dialog
                open={!!floorMapDialogEvent}
                onClose={() => setFloorMapDialogEvent(null)}
                maxWidth='xs'
                fullWidth
                sx={{'& .MuiPaper-root': {borderRadius: '16px', p: 2}}}
            >
                <DialogContent sx={{textAlign: 'center', py: 4}}>
                    <MapOutlinedIcon
                        sx={(theme) => ({
                            fontSize: 48,
                            color: theme.palette.textMuted,
                            mb: 2,
                        })}
                    />
                    <Typography variant='h6' sx={{fontWeight: 600, mb: 1}}>
                        No Floor Map Found
                    </Typography>
                    <Typography
                        variant='body2'
                        sx={(theme) => ({
                            color: theme.palette.text.secondary,
                            mb: 3,
                            px: 2,
                        })}
                    >
                        This event doesn&apos;t have a floor map assigned yet. Please assign a
                        floor map to this event to start managing reservations.
                    </Typography>
                    <Button
                        variant='outlined'
                        onClick={() => setFloorMapDialogEvent(null)}
                        sx={{borderRadius: '12px', textTransform: 'none'}}
                    >
                        Close
                    </Button>
                </DialogContent>
            </Dialog>

        </Box>
    );
}

export default EventsPage;
