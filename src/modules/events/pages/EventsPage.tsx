import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    Container,
    Dialog,
    DialogContent,
    Tab,
    Tabs,
    TextField,
    Typography,
    useTheme,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import {BoltOutlined, EventOutlined, HistoryOutlined, InfoOutlined, StarBorder} from '@mui/icons-material';
import {useLocation, useNavigate, useParams} from 'react-router-dom';

import {dialogSlotProps} from '@constants';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import ErrorState from '@modules/app/components/ErrorState';
import EventCard from '@modules/events/components/EventCard';
import LoadMoreButton from '@modules/events/components/LoadMoreButton';
import EventFormDialog from '@modules/events/components/EventFormDialog';
import DeleteEventDialog from '@modules/events/components/DeleteEventDialog';
import ConfirmActivateDialog from '@modules/events/components/ConfirmActivateDialog';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import Can from '@modules/authorization/components/Can';
import {PermissionAction} from '@/utils/permission';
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
import {renderClearSearchAdornment} from '@utils/mui/clearSearchAdornment';
import {useEventVisibilityRole} from '@/hooks/useEventVisibility';
import {isDraftHiddenRole} from '@/utils/eventVisibility';
import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {setEventTab} from '@redux/events/EventsSlice';
import {selectEventTab} from '@redux/events/eventsSelectors';

const EVENTS_PER_PAGE = 10;

function EventsPage(): React.JSX.Element {
    const navigate = useNavigate();
    const {eventId} = useParams<{eventId?: string}>();
    const location = useLocation();
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const dispatch = useAppDispatch();
    const activeTab = useAppSelector(selectEventTab);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const mobileSection = 'events' as const;
    const [visibleCount, setVisibleCount] = useState<number>(EVENTS_PER_PAGE);
    const [floorMapDialogEvent, setFloorMapDialogEvent] = useState<EventDisplayData | null>(null);

    const theme = useTheme();
    const {role} = useEventVisibilityRole();
    const hidePastTab = isDraftHiddenRole(role);
    const eventTabs = useMemo<EventTab[]>(
        () => hidePastTab ? ['active', 'upcoming'] : ['active', 'upcoming', 'past'],
        [hidePastTab]
    );

    useEffect(() => {
        if (hidePastTab && activeTab === 'past') {
            dispatch(setEventTab('active'));
        }
    }, [hidePastTab, activeTab, dispatch]);

    // ── URL-derived dialog state ──
    const isAddMode = location.pathname.endsWith('/add');
    const isEditMode = Boolean(eventId) && !isAddMode;

    // ── Auth + Data ──
    const {
        eventsQuery,
        isSubmitting,
        isActivating,
        isDeleting,
        deleteTarget,
        isFormOpen,
        editingEvent: localEditingEvent,
        openEditForm,
        closeForm,
        createError,
        successMessage,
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
        venuesError,
        handleRetry,
    } = useEventsCrud();

    useEffect(() => {
        if (!successMessage) return;

        const timeout = window.setTimeout(clearSuccessMessage, 4000);

        return () => window.clearTimeout(timeout);
    }, [successMessage, clearSuccessMessage]);

    const isLoadingEvents = eventsQuery.isLoading;

    // ── Resolve editing event from URL param + query data ──
    const urlEditingEvent = useMemo(() => {
        if (!isEditMode || !eventId || isLoadingEvents) return null;

        return eventsQuery.data?.find((e) => e.id === eventId) ?? null;
    }, [isEditMode, eventId, isLoadingEvents, eventsQuery.data]);

    // Guard: redirect to list if eventId doesn't match any event
    useEffect(() => {
        if (isEditMode && !isLoadingEvents && urlEditingEvent === null) {
            navigate('/operations/events', {replace: true});
        }
    }, [isEditMode, isLoadingEvents, urlEditingEvent, navigate]);

    const dialogOpen = isAddMode || isEditMode || isFormOpen;
    const editingEvent = isEditMode ? urlEditingEvent : isAddMode ? null : localEditingEvent;

    const {id: activeVenueId, organizationId: activeOrgId, venues: activeVenues} = useActiveVenue();
    const {data: reservations = []} = useReservationsByVenue(activeVenueId, activeOrgId);
    const {data: floorMaps = []} = useFloorMapsByVenue(activeVenueId, activeOrgId);

    // Build venue name lookup from the ROLE-AWARE active venue list. The
    // owner-scoped query returned nothing for an org-assigned team member, so
    // every event card rendered an empty venue name for them.
    const venueNameMap = useMemo<Record<string, string>>(() => {
        const map: Record<string, string> = {};

        for (const v of activeVenues) {
            map[v.id] = v.name;
        }

        return map;
    }, [activeVenues]);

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
        dispatch(setEventTab(eventTabs[newValue]));
        setVisibleCount(EVENTS_PER_PAGE);
    }, [dispatch, eventTabs]);

    const handleSearchChange = useCallback((nextValue: string) => {
        setSearchQuery(nextValue);
        setVisibleCount(EVENTS_PER_PAGE);
    }, []);

    const handleEventClick = useCallback(
        (event: EventDisplayData): void => {
            if (event.hasFloorMap) {
                const rawEvent = eventsQuery.data?.find(
                    (e: Event) => e.id === event.id
                );

                if (rawEvent?.floorMapSnapshotId) {
                    navigate(`/operations/events/${event.id}/floors/${rawEvent.floorMapSnapshotId}`);
                }
            } else {
                setFloorMapDialogEvent(event);
            }
        },
        [navigate, eventsQuery.data]
    );

    const handleEditEvent = useCallback(
        (displayEvent: EventDisplayData) => {
            const event = eventsQuery.data?.find((item) => item.id === displayEvent.id);

            if (event) openEditForm(event);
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

    // ── Error state ──
    //
    // A failed read is NOT an empty list. `venuesError` is a denied/timed-out
    // venue read (the org-scoped event query is disabled while the org is
    // unknown, so no event error exists to show); `eventsQuery.error` is a
    // genuine failure of the event read itself. Both used to fall through to
    // "No events found" — which offers an Add Event CTA, i.e. a write into a
    // tenant whose events we could not read, with no retry. Same retryable
    // `ErrorState` the floor-maps page uses for its read failure.
    if (venuesError || eventsQuery.error) {
        return (
            <Box sx={{display: 'flex', flexDirection: 'column', minHeight: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']}}}>
                <ErrorState
                    title={venuesError ? 'Unable to Load Venues' : 'Unable to Load Events'}
                    description={"We couldn't load your events right now. This may be a temporary issue or require additional configuration. Please try again in a moment."}
                    error={eventsQuery.error}
                    onRetry={handleRetry}
                    secondaryAction={{
                        label: 'Go Back',
                        onClick: () => navigate(-1),
                    }}
                />
            </Box>
        );
    }

    // ── Loading state: header + divider + spinner, nothing else ──
    if (isLoadingEvents) {
        return (
            <PageShell>
                <PageHeader
                    title='Events'
                    helper='Manage all events and floors.'
                    onBack={() => navigate(-1)}
                    onToggleDrawer={toggleDrawer}
                />
                <LoadingSpinner />
            </PageShell>
        );
    }

    return (
        <PageShell>
            <PageHeader
                title='Events'
                helper='Manage all events and floors.'
                onBack={() => navigate(-1)}
                onToggleDrawer={toggleDrawer}
                tools={(
                    <>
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
                            onChange={(e) => handleSearchChange(e.target.value)}
                            placeholder='Search events...'
                            slotProps={{
                                input: {
                                    startAdornment: (
                                        <SearchRoundedIcon
                                            sx={(theme) => ({
                                                fontSize: '18px',
                                                color: theme.palette.textMuted,
                                                mr: 2.5,
                                            })}
                                        />
                                    ),
                                    endAdornment: renderClearSearchAdornment(searchQuery, handleSearchChange, theme),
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
                            {/* Hidden, not disabled: a read-only role is not offered an
                                action it may not perform. */}
                            <Can resource='events' action={PermissionAction.CREATE}>
                                <Button
                                    variant='contained'
                                    size='medium'
                                    onClick={() => navigate('/operations/events/add')}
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
                            </Can>
                        </Box>

                    {/* Today / Upcoming / Past tabs */}
                    <Box sx={{mt: -1}}>
                        <Tabs
                            value={eventTabs.indexOf(activeTab)}
                            onChange={handleTabChange}
                            textColor='primary'
                            indicatorColor='primary'
                            sx={{
                                minHeight: 36,
                                '& .MuiTab-root': {
                                    textTransform: 'none',
                                    fontWeight: 600,
                                    minHeight: 36,
                                    py: 0.5,
                                    px: 2,
                                },
                            }}
                        >
                            <Tab label='Active' icon={<StarBorder sx={{fontSize: 16}} />} iconPosition='start' />
                            <Tab label='Upcoming' icon={<BoltOutlined sx={{fontSize: 16}} />} iconPosition='start' />
                            {!hidePastTab && (
                                <Tab label='Past' icon={<HistoryOutlined sx={{fontSize: 16}} />} iconPosition='start' />
                            )}
                        </Tabs>
                    </Box>
                    </>
                )}
            />

            {successMessage && (
                <Container maxWidth='lg' sx={{pt: 2.5}}>
                    <Alert
                        severity='success'
                        onClose={clearSuccessMessage}
                        sx={(theme) => ({
                            borderRadius: 2,
                            backgroundColor: theme.palette.backgroundInput,
                            border: `1px solid ${theme.palette.borderPrimary}`,
                            borderLeft: `4px solid ${theme.palette.success.main}`,
                            '& .MuiAlert-message': {color: theme.palette.text.primary},
                            '& .MuiAlert-icon': {color: theme.palette.success.main},
                        })}
                    >
                        <AlertTitle sx={{fontWeight: 600, mb: 0}}>{successMessage}</AlertTitle>
                    </Alert>
                </Container>
            )}

            {activeTab === 'active' && isEmpty && !searchQuery && (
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
                            Activate an event to view it&#39;s data here.
                        </Typography>
                    </Alert>
                </Container>
            )}

            {isEmpty ? (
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
                                : 'There are no events to display in this section.'}
                    </Typography>
                </Box>
            ) : (
                <PageScrollArea containerSx={{pt: 2.5}}>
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
                    </PageScrollArea>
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
                open={dialogOpen}
                event={editingEvent}
                isSubmitting={isSubmitting}
                onSubmit={(values) => handleSubmit(values, editingEvent, () => {
                    if (isAddMode || isEditMode) navigate('/operations/events');
                    else closeForm();
                })}
                onClose={() => {
                    if (isAddMode || isEditMode) navigate('/operations/events');
                    else closeForm();
                }}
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

            {/* No Floor Map Dialog */}
            <Dialog
                open={!!floorMapDialogEvent}
                onClose={() => setFloorMapDialogEvent(null)}
                maxWidth='xs'
                fullWidth
                slotProps={dialogSlotProps}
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

        </PageShell>
    );
}

export default EventsPage;
