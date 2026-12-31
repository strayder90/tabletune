import {useEffect, useMemo, useState} from 'react';
import {Box, Button, Container, Stack, Typography, useMediaQuery, useTheme} from '@mui/material';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import {Link, useLocation, useNavigate} from 'react-router-dom';

import AppBanner from '@modules/app/components/AppBanner';
import BannerLinkButton from '@modules/app/components/BannerLinkButton';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import OperationsTabs from '@modules/app/components/OperationsTabs';
import PageHeader from '@modules/app/components/PageHeader';
import PageShell from '@modules/app/components/PageShell';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import SearchInput from '@modules/app/components/SearchInput';
import SuccessBanner from '@modules/app/components/SuccessBanner';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useHiddenBottomBar} from '@modules/dashboard/hooks/useHiddenBottomBar';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useVenue} from '@/hooks/venues.hooks';
import {useActiveFloorMap, useFloorMap} from '@/hooks/floorMaps.hooks';
import {tablesAtLevel, type FloorLevel} from '@/utils/floorLevels';
import {useOperationalFloorLevel} from '@modules/floorEditor/hooks/useOperationalFloorLevel';
import {readEventZoneSnapshot} from '@modules/floorEditor/utils/eventZoneSnapshot';
import {useEventsByVenue, useOperationalEvents} from '@/hooks/events.hooks';
import {useEventVisibility} from '@/hooks/useEventVisibility';
import {useOperationsTab} from '@/hooks/useOperationsTab';
import {useReservationMode} from '@/hooks/useReservationMode';
import {useStableCallback} from '@/hooks/useStableCallback';
import {useDayToDayHolds} from '@/hooks/useTableHolds';
import {eventBookingDefaults, getEventNight, getEventWindow} from '@/utils/operations';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useBookingGuests} from '@/hooks/guests.hooks';
import {useUser, useUsersByOrganization} from '@/hooks/users.hooks';
import {useScheduleReservations, useUpdateReservation, useUpdateServiceReservation} from '@/hooks/reservations.hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import type {OperationsTab} from '@redux/reservations/ReservationsSlice';
import {PermissionAction} from '@/utils/permission';
import {getCurrentWorkDate, getVenueOperatingStatus, getVenueToday, instantToVenueParts, resolveVenueTimeZone} from '@/utils/venue-time';
import type {Reservation, ScheduleReservation} from '@/types/firestore';
import ScheduleToolbar from '@modules/reservations/schedule/components/ScheduleToolbar';
import type {ScheduleFilters} from '@modules/reservations/schedule/components/ScheduleToolbar';
import ScheduleGrid from '@modules/reservations/schedule/components/ScheduleGrid';
import ScheduleAssignmentPicker from '@modules/reservations/schedule/components/ScheduleAssignmentPicker';
import ScheduleGuestsDialog from '@modules/reservations/schedule/components/ScheduleGuestsDialog';
import ScheduleReservationsDialog from '@modules/reservations/schedule/components/ScheduleReservationsDialog';
import ScheduleSummary from '@modules/reservations/schedule/components/ScheduleSummary';
import SchedulePhoneDay from '@modules/reservations/schedule/components/SchedulePhoneDay';
import SchedulePhoneFilters from '@modules/reservations/schedule/components/SchedulePhoneFilters';
import SchedulePeriodOverview from '@modules/reservations/schedule/components/SchedulePeriodOverview';
import ScheduleReservationEditor from '@modules/reservations/schedule/components/ScheduleReservationEditor';
import ReservationFormDialog from '@modules/floorEditor/components/ReservationFormDialog';
import ReservationDetailModal from '@modules/reservations/components/ReservationDetailModal';
import {buildReservationDisplayData} from '@modules/reservations/types';
import {ACTIVE_RESERVATION_STATUSES, keepsTable} from '@/services/reservation-availability';
import type {ScheduleMove} from '@modules/reservations/schedule/types';
import {
    getDayToDayBlocks, getEventBlocks, getGuestSearchMatches, getScheduleBookings, getScheduleMetrics, getScheduleWindow, getServiceDayWindowOrNull,
    guestDisplayName, isScheduleVisible, reservationDate,
} from '@modules/reservations/schedule/utils/scheduleData';
import {defaultBookingStart} from '@modules/reservations/schedule/utils/bookingTimes';
import {formatScheduleDate, formatScheduleTime, schedulePeriodDates, shiftScheduleDate, shiftSchedulePeriod} from '@modules/reservations/schedule/utils/scheduleLayout';
import type {ScheduleView} from '@modules/reservations/schedule/utils/scheduleLayout';

function RestaurantSchedulePage() {
    const navigate = useNavigate();
    const location = useLocation();
    const routeState = location.state as {restaurantScheduleDate?: string; assignmentSuccess?: boolean} | null;
    const {toggleDrawer} = useDrawer();
    const active = useActiveVenue();
    const venueQuery = useVenue(active.id);
    const venue = venueQuery.data;
    const floor = useActiveFloorMap(active.id, active.organizationId);
    const [isAdding, setIsAdding] = useState(false);
    /** Event that is getting a new booking. */
    const [addingToEvent, setAddingToEvent] = useState<string | null>(null);
    const [detailId, setDetailId] = useState<string | null>(null);
    // The bar lies above dialogs and would cover the form buttons on short phones.
    useHiddenBottomBar(isAdding || addingToEvent !== null);
    const mode = useReservationMode();
    const {now} = mode;
    // The start of an event never pulls an open booking away.
    const operations = useOperationsTab(mode, {hold: Boolean(isAdding || addingToEvent || detailId)});
    // The editor is only for restaurant bookings.
    const activeEvent = operations.tab === 'event' && !isAdding ? operations.event : null;
    const eventFloor = useEventFloorMap(activeEvent?.floorMapSnapshotId);
    const eventFloorId = eventFloor.isLoading ? null : eventFloor.data?.originalFloorMapId ?? activeEvent?.floorMapSnapshotId;
    const eventMap = useFloorMap(activeEvent ? eventFloorId : undefined);
    const eventSnapshot = useMemo(() => readEventZoneSnapshot(eventFloor.data?.canvasData, active.id ?? '', eventFloorId),
        [eventFloor.data?.canvasData, active.id, eventFloorId]);
    const tableQuery = useTablesByFloorMap(active.id, activeEvent ? eventFloorId : floor.data?.id);
    // Only the details and the form name somebody of the team.
    const users = useUsersByOrganization(detailId || isAdding ? active.organizationId : null);
    const owner = useUser(active.ownerId);
    const permissions = usePermissionGate();
    const canUpdate = permissions.can('schedule', PermissionAction.UPDATE);
    // Moving a reservation and giving it a table come with creating; the rules allow exactly that.
    const canMove = canUpdate || permissions.can('schedule', PermissionAction.CREATE);
    const user = useAppSelector(selectUser);
    const update = useUpdateServiceReservation();
    const updateEvent = useUpdateReservation();
    const [selectedDate, setSelectedDate] = useState<string | null>(() => routeState?.restaurantScheduleDate ?? null);
    // A date chosen on one tab means nothing on the other, also when the clock changes the tab.
    const [dateTab, setDateTab] = useState<OperationsTab | null>(null);

    if (mode.isResolved && dateTab !== operations.tab) {
        setDateTab(operations.tab);

        if (dateTab !== null) setSelectedDate(null);
    }

    // The grid needs a wide screen; phones get the day as a list, without its views and filters.
    const isPhone = useMediaQuery(useTheme().breakpoints.down('sm'));
    const [gridView, setView] = useState<ScheduleView>('day');
    const view = isPhone ? 'day' : gridView;
    const [intervalMinutes, setIntervalMinutes] = useState(30);
    const [gridFilters, setFilters] = useState<ScheduleFilters>({status: 'all'});
    const filters: ScheduleFilters = isPhone ? {status: 'all'} : gridFilters;
    const [message, setMessage] = useState<{severity: 'success' | 'error' | 'info'; text: string} | null>(
        () => routeState?.assignmentSuccess ? {severity: 'success', text: 'Table assigned.'} : null
    );
    const [detailError, setDetailError] = useState('');
    const [detailErrorRevision, setDetailErrorRevision] = useState(0);
    const [guestSearch, setGuestSearch] = useState('');
    const [summaryDialog, setSummaryDialog] = useState<'guests' | 'reservations' | null>(null);

    useEffect(() => {
        if (message?.severity !== 'success') return;

        const timer = window.setTimeout(() => setMessage(null), 5000);

        return () => window.clearTimeout(timer);
    }, [message]);

    const {timeZone, isFallback} = resolveVenueTimeZone(venue?.timeZone);
    const configuredZone = Boolean(venue);
    const today = getVenueToday(timeZone, new Date(now));
    const serviceToday = useMemo(() => getCurrentWorkDate(venue, now), [venue, now]);
    const eventDate = activeEvent?.startDate.slice(0, 10);
    const defaultDate = eventDate ?? serviceToday;
    const date = selectedDate ?? defaultDate;
    const isCurrentDay = date === serviceToday || date === today;
    const dates = useMemo(() => schedulePeriodDates(date, view), [date, view]);
    // A phone lists the restaurant bookings of the date alone. The grid also shows which tables an event takes.
    const isServiceList = isPhone && !activeEvent;
    const reservationsQuery = useScheduleReservations(active.organizationId, active.id,
        // The guests of a night can have the next date, and those of an event also the one before.
        activeEvent ? shiftScheduleDate(dates[0]!, -1) : dates[0]!, isServiceList ? dates[0]! : shiftScheduleDate(dates[dates.length - 1]!, 1),
        {enabled: mode.isResolved && !mode.error,
            context: activeEvent ? {kind: 'event', eventId: activeEvent.id} : isServiceList ? {kind: 'service'} : undefined});
    const dateOf = (item: ScheduleReservation) => reservationDate(item, activeEvent);
    const {hidesDrafts} = useEventVisibility();
    const currentEvents = useOperationalEvents(active.id, active.organizationId);
    // A draft can have guests as well, and the grid shows managers their tables. Who doesn't see drafts gets no booking before all events are known.
    const needsAllEvents = !isPhone && !activeEvent && (hidesDrafts || (reservationsQuery.data ?? []).some((item) =>
        item.bookingType !== 'service' && !currentEvents.data?.some(({id}) => id === item.eventId)));
    const allEvents = useEventsByVenue(needsAllEvents ? active.id : null, active.organizationId);
    const events = needsAllEvents ? allEvents : currentEvents;
    const eventNight = (id: string) => {
        const event = events.data?.find((item) => item.id === id);

        return event ? getEventNight(event, mode.hours) : null;
    };
    const dayToDayHolds = useDayToDayHolds(activeEvent);
    const guestQuery = useBookingGuests(active.organizationId, reservationsQuery.data, dayToDayHolds);
    const reservations = (reservationsQuery.data ?? []).filter((item) => isScheduleVisible(item) && dates.includes(dateOf(item)) &&
        (activeEvent ? item.bookingType !== 'service' && item.eventId === activeEvent.id : item.bookingType === 'service'));
    const allTables = (activeEvent ? eventSnapshot?.tables : undefined) ?? tableQuery.data ?? [];
    const hasSecondLevel = Boolean(activeEvent ? eventSnapshot ? eventSnapshot.secondLevel : !eventFloor.data?.canvasData && eventMap.data?.secondLevel : floor.data?.secondLevel);
    const {level, setLevel} = useOperationalFloorLevel(hasSecondLevel);
    const tables = tablesAtLevel(allTables, level);
    const activeTables = activeEvent ? [] : allTables;
    const guests = guestQuery.data ?? [];
    const guestsById = new Map(guests.map((guest) => [guest.id, guest]));
    // On a phone the query has already been narrowed to one date. Only the desktop grid
    // needs positions, editable blocks, table filters and a time range.
    const dayReservations = view === 'day' ? reservations : reservations.filter((item) => dateOf(item) === date);
    const filtered = filters.status === 'all' ? reservations : reservations.filter((item) => {
        const status = item.status === 'checked_in' ? 'occupied' : ACTIVE_RESERVATION_STATUSES.includes(item.status) ? 'reserved' : 'free';

        return status === filters.status;
    });
    const day = view === 'day' ? filtered : filtered.filter((item) => dateOf(item) === date);
    const eventWindow = !isPhone && activeEvent && date === eventDate ? getEventWindow(activeEvent, mode.hours) : null;
    // The other business uses the same tables, so its bookings show too.
    const otherBookings = isPhone ? [] : activeEvent ? eventWindow ? getDayToDayBlocks(dayToDayHolds, guests, now, canMove) : []
        : getEventBlocks((reservationsQuery.data ?? []).filter((item): item is Reservation => item.bookingType !== 'service' && eventNight(item.eventId) === date),
            events.data ?? [], guests, mode.hours, now);
    const levelIds = new Set(tables.map((table) => table.id));
    const bookings = isPhone ? [] : getScheduleBookings(day, guests, configuredZone && canMove, timeZone, {venue: mode.hours, now})
        .map((booking) => ({...booking, editable: booking.editable && Boolean(booking.tableId && levelIds.has(booking.tableId))}));
    const shownOthers = otherBookings.filter((item) => filters.status === 'all' || filters.status === (item.status === 'checked_in' ? 'occupied' : 'reserved'));
    let visibleTables = tables;

    if (filters.status === 'free') {
        const held = dayReservations.filter((item) => ACTIVE_RESERVATION_STATUSES.includes(item.status) &&
            (date < serviceToday || keepsTable(item, mode.hours, now, activeEvent)));
        const bookedTableIds = new Set([...otherBookings, ...held].map((item) => item.tableId));

        visibleTables = tables.filter((table) => !bookedTableIds.has(table.id));
    } else if (filters.status !== 'all') {
        const matchingIds = new Set([...day, ...shownOthers].map((item) => item.tableId));

        visibleTables = tables.filter((table) => matchingIds.has(table.id));
    }

    const tableIds = new Set(allTables.map((table) => table.id));
    const isUnassignedEvent = (item: ScheduleReservation) => item.bookingType !== 'service' &&
        !item.tableId && ACTIVE_RESERVATION_STATUSES.includes(item.status);
    const bookingIds = new Set(bookings.map((item) => item.id));
    const unplacedEvents = isPhone ? [] : day.filter((item) => item.bookingType !== 'service' && !isUnassignedEvent(item) &&
        (!item.tableId || !tableIds.has(item.tableId) || !bookingIds.has(item.id)));
    const unassigned = dayReservations.filter((item) => ACTIVE_RESERVATION_STATUSES.includes(item.status) &&
        (item.bookingType === 'service' ? !item.tableId || !tableIds.has(item.tableId) : isUnassignedEvent(item)));
    const unplaced = isPhone ? [] : unassigned.map((item) => ({
            id: item.id,
            guestName: guestDisplayName(guestsById.get(item.guestId)),
            time: item.bookingType === 'service'
                ? Number.isFinite(Date.parse(item.startsAt)) ? formatScheduleTime(Date.parse(item.startsAt), timeZone) : 'Time unavailable'
                : item.time || 'Time unavailable',
            guestsCount: item.guestsCount,
        }));
    const matchedIds = getGuestSearchMatches(reservations, guests, guestSearch);
    const otherLevel: FloorLevel = level === 1 ? 2 : 1;
    const otherLevelIds = new Set(tablesAtLevel(allTables, otherLevel).map((table) => table.id));
    const otherLevelMatches = hasSecondLevel ? bookings.filter((booking) => matchedIds.has(booking.id) && booking.tableId && otherLevelIds.has(booking.tableId)).length : 0;
    const matchedDates = new Set(reservations.filter((item) => matchedIds.has(item.id)).map(dateOf));
    const windowRange = !isPhone && venue ? getScheduleWindow({...venue, timeZone}, date, day, timeZone, eventWindow, otherBookings) : null;
    const serviceWindow = isAdding && venue ? getServiceDayWindowOrNull({...venue, timeZone}, date) : null;
    const defaultStart = isAdding ? defaultBookingStart(serviceWindow, date, timeZone, now) : null;
    const dateLabel = formatScheduleDate(date, {weekday: 'long', day: 'numeric', month: 'short', year: 'numeric'});
    const canCreate = configuredZone && Boolean(active.id && active.organizationId && user?.uid) &&
        permissions.can('schedule', PermissionAction.CREATE);
    const operators = [...new Map([...(users.data ?? []), ...(owner.data ? [owner.data] : [])]
        .filter((person) => person.id === active.ownerId || person.id === user?.uid || person.venueIds?.includes(active.id ?? ''))
        .map((person) => [person.id, {id: person.id, label: `${person.firstName} ${person.lastName}`.trim() || person.email}])).values()];
    const selectedDetail = reservations.find((item) => item.id === detailId && dateOf(item) === date) ?? dayToDayHolds.find((item) => item.id === detailId);
    const assignedToActiveFloor = Boolean(selectedDetail?.bookingType === 'service' && selectedDetail.tableId &&
        allTables.some((table) => table.id === selectedDetail.tableId));
    const detail = selectedDetail ? buildReservationDisplayData(selectedDetail, guestsById,
        new Map(operators.map((operator) => [operator.id, operator.label])), new Map(allTables.map((table) => [table.id, table.label])), timeZone) : null;

    function assignTable(reservation: ScheduleReservation) {
        if (!canMove || !ACTIVE_RESERVATION_STATUSES.includes(reservation.status)) return;

        // Assigning confirms the reservation. Undoing an arrival that way is an edit.
        if (!canUpdate && !['pending', 'waiting', 'confirmed'].includes(reservation.status)) {
            setMessage({severity: 'info', text: 'This guest has already arrived. Ask someone who can update reservations to assign the table.'});

            return;
        }

        if (reservation.bookingType !== 'service') {
            navigate(`/operations/reservations/assign/${reservation.id}${hasSecondLevel ? `?level=${level}` : ''}`, {state: {fromScheduleDate: date}});

            return;
        }

        if (!floor.data || !active.id || !active.organizationId) return;

        navigate(location.pathname + location.search, {replace: true, state: {restaurantScheduleDate: date}});
        navigate(`/operations/reservations/floor/${floor.data.id}?date=${encodeURIComponent(date)}${hasSecondLevel ? `&level=${level}` : ''}`, {state: {
            restaurantExistingAssignment: {reservationId: reservation.id, organizationId: active.organizationId,
                venueId: active.id, floorId: floor.data.id, date, originalTableId: reservation.tableId ?? null},
        }});
    }

    /** From the list of unassigned reservations: the details for whoever may edit, otherwise straight to the floor. */
    const openUnassigned = useStableCallback((id: string) => {
        const reservation = reservations.find((item) => item.id === id);

        if (canUpdate) setDetailId(id);
        else if (reservation) assignTable(reservation);
    });

    function viewAssignedTable() {
        const target = allTables.find((table) => table.id === selectedDetail?.tableId);
        const targetLevel = target?.level ?? 1;

        if (activeEvent?.floorMapSnapshotId && selectedDetail?.tableId) {
            navigate(`/operations/events/${activeEvent.id}/floors/${activeEvent.floorMapSnapshotId}?highlight=${encodeURIComponent(selectedDetail.tableId)}${hasSecondLevel ? `&level=${targetLevel}` : ''}`);

            return;
        }

        if (!floor.data || !assignedToActiveFloor || !selectedDetail?.tableId) return;

        navigate(location.pathname + location.search, {replace: true, state: {restaurantScheduleDate: date}});
        const search = new URLSearchParams({date, highlight: selectedDetail.tableId});

        if (hasSecondLevel) search.set('level', String(targetLevel));

        navigate(`/operations/reservations/floor/${floor.data.id}?${search.toString()}`, {state: {fromRestaurantSchedule: true}});
    }

    function selectDate(next: string) {
        setSelectedDate(next);
        setMessage(null);
    }

    async function checkIn(id: string) {
        if (!selectedDetail?.tableId || selectedDetail.id !== id || !['confirmed', 'pending', 'arrived', 'waiting'].includes(selectedDetail.status) ||
            !canUpdate || update.isPending) return;

        setDetailError('');

        try {
            if (selectedDetail.bookingType === 'service') {
                await update.mutateAsync({reservationId: id, data: {status: 'checked_in'}});
            } else {
                await updateEvent.mutateAsync({reservationId: id, data: {status: 'checked_in'}});
            }
            setDetailId(null);
            setMessage({severity: 'success', text: 'Reservation checked in.'});
        } catch (error) {
            setDetailError(error instanceof Error ? error.message : 'Unable to check in this reservation.');
            setDetailErrorRevision((revision) => revision + 1);
        }
    }

    function openNew() {
        if (activeEvent) {
            setAddingToEvent(activeEvent.id);

            return;
        }
        setIsAdding(true);
    }

    async function moveBooking(move: ScheduleMove) {
        setMessage(null);

        if (!canMove) return;

        const source = [...reservations, ...dayToDayHolds].find((item) => item.id === move.id);

        if (!source || !tables.some((table) => table.id === move.tableId)) {
            setMessage({severity: 'error', text: 'Select a table on the active floor.'});

            return;
        }

        try {
            if (activeEvent && source.bookingType === 'service') {
                // Day-to-day guests who stay during the event keep their own time.
                if (source.tableId === move.tableId) return;

                await update.mutateAsync({reservationId: move.id, data: {tableId: move.tableId}});
            } else if (activeEvent && source.bookingType !== 'service' && source.eventId === activeEvent.id) {
                const {date: bookingDate, time} = instantToVenueParts(new Date(move.startsAt).toISOString(), timeZone);

                await updateEvent.mutateAsync({reservationId: move.id, data: {tableId: move.tableId, date: bookingDate, time}});
            } else if (!activeEvent && source.bookingType === 'service') {
                await update.mutateAsync({
                    reservationId: move.id,
                    data: {tableId: move.tableId, startsAt: new Date(move.startsAt).toISOString(),
                        ...(move.arrivalOnly ? {} : {endsAt: new Date(move.endsAt).toISOString()})},
                });
            } else return;
            setMessage({severity: 'success', text: 'Reservation updated.'});
        } catch (error) {
            setMessage({severity: 'error', text: error instanceof Error ? error.message : 'Unable to move reservation.'});
        }
    }

    const loading = active.isLoading || (Boolean(active.id) && (!mode.isResolved && !mode.error || (activeEvent && eventFloor.isLoading) ||
        venueQuery.isLoading || (!activeEvent && floor.isLoading) || tableQuery.isLoading || reservationsQuery.isLoading || events.isLoading || guestQuery.isLoading));
    const failed = mode.error || venueQuery.isError || (!activeEvent && floor.isError) || tableQuery.isError ||
        reservationsQuery.isError || events.isError || guestQuery.isError;
    // The tabs and the filter sheet stay while other bookings load: a highlight can slide across and the sheet stays open.
    const showsTabs = Boolean(venue) && mode.isResolved && !failed;

    const notices = <>
        {message?.severity === 'error' && <ErrorBanner message={message.text} onClose={() => setMessage(null)} resetKey={message} />}
        {message?.severity === 'info' && <AppBanner severity='info' onClose={() => setMessage(null)}>{message.text}</AppBanner>}
    </>;
    const hasFloorMap = Boolean(activeEvent ? eventFloorId : floor.data);
    const floorMapNotice = !hasFloorMap && <AppBanner severity='info' action={<BannerLinkButton to='/floor-maps' resource='floors'>Floors</BannerLinkButton>}>
        {isPhone ? 'Activate a floor map to assign tables.' : 'Activate a floor map to display table columns.'}
    </AppBanner>;

    return (
        <PageShell>
            <PageHeader title='Scheduler' helper='Manage daily reservations and table availability.'
                onBack={() => navigate(permissions.can('reservations', PermissionAction.READ) ? '/operations/reservations' : '/dashboard')} onToggleDrawer={toggleDrawer} />
            {message?.severity === 'success' && <Container maxWidth='lg' sx={{pt: 2.5}}>
                <SuccessBanner message={message.text} onClose={() => setMessage(null)} />
            </Container>}
            <PageScrollArea containerSx={{pt: {xs: 1, md: 2}}}>
                <Stack spacing={2}>
                    {showsTabs && isFallback && <AppBanner severity='warning' action={<Button component={Link} to='/venues' color='inherit'>Venues</Button>}>
                        Using the device timezone ({timeZone}). Set the venue timezone to keep booking times consistent across devices.
                    </AppBanner>}
                    {showsTabs && <OperationsTabs mode={mode} operations={operations} onChange={() => setMessage(null)} />}
                    {showsTabs && isPhone && <SchedulePhoneFilters date={date} onDate={selectDate} search={guestSearch} onSearch={setGuestSearch}
                        onCreate={canCreate && !loading ? openNew : undefined} />}
                    {loading ? <LoadingSpinner /> : failed ? (
                        <AppBanner severity='error' action={<Button color='inherit' onClick={() => {
                            mode.retry();
                            void venueQuery.refetch();
                            void floor.refetch();
                            void tableQuery.refetch();
                            void guestQuery.refetch();
                            void reservationsQuery.refetch();

                            if (needsAllEvents) void allEvents.refetch();
                        }}>Retry</Button>}>Unable to load the restaurant schedule.</AppBanner>
                    ) : !venue ? (
                        <AppBanner severity='info'>Select a venue to view its schedule.</AppBanner>
                    ) : (
                        <>
                            {isPhone ? <>
                                {notices}
                                {floorMapNotice}
                                <SchedulePhoneDay date={date} dateLabel={dateLabel} now={isCurrentDay ? now : NaN} reservations={dayReservations}
                                    unassignedIds={new Set(unassigned.map(({id}) => id))} matchedIds={guestSearch.trim() ? matchedIds : undefined}
                                    guests={guests} tables={allTables} timeZone={timeZone} onClearSearch={() => setGuestSearch('')}
                                    onToday={date === defaultDate ? undefined : () => { setSelectedDate(null); setMessage(null); }}
                                    onOpen={canUpdate ? setDetailId : undefined}
                                    onOpenUnassigned={canUpdate || (canMove && hasFloorMap) ? openUnassigned : undefined} />
                            </> : <>
                                <Box sx={{border: 1, borderColor: 'glassBorder', borderRadius: '20px', bgcolor: 'backgroundSurface', overflow: 'hidden'}}>
                                    <Stack spacing={2} sx={{p: {xs: 1.5, md: 2}}}>
                                        <ScheduleToolbar view={view} date={date} filters={filters} canCreate={canCreate}
                                            intervalMinutes={intervalMinutes} onInterval={setIntervalMinutes}
                                            onView={setView} onDate={selectDate} onShift={(direction) => selectDate(shiftSchedulePeriod(date, view, direction))}
                                            onToday={() => { setSelectedDate(activeEvent ? serviceToday : null); setMessage(null); }} onFilters={setFilters} onCreate={openNew}
                                            levels={hasSecondLevel ? {level, onChange: setLevel} : undefined} />
                                        {notices}
                                        {/* Equal outer columns keep the button in the true centre; a tablet has no room for all three in one row. */}
                                        <Box sx={{display: 'grid', gridTemplateColumns: {xs: '1fr', sm: '1fr auto', md: '1fr auto 1fr'}, gap: 1.5, alignItems: 'center'}}>
                                            <Stack direction='row' spacing={1.5} sx={{alignItems: 'center'}}>
                                                <CalendarMonthRounded sx={{fontSize: 30, color: 'primary.main'}} />
                                                <Typography variant='h6' component='h2' sx={{fontWeight: 700, fontSize: {xs: '1.125rem', sm: '1.375rem'}, whiteSpace: {md: 'nowrap'}}}>
                                                    {dateLabel}
                                                </Typography>
                                            </Stack>
                                            {view === 'day' && unplaced.length > 0 && (
                                                <Box sx={{display: 'grid', justifyContent: {sm: 'center'}, gridRow: {sm: 2, md: 1}, gridColumn: {sm: '1 / -1', md: 2}}}>
                                                    <ScheduleAssignmentPicker bookings={unplaced} matchedIds={matchedIds} disabled={!canMove} onSelect={openUnassigned} />
                                                </Box>
                                            )}
                                            <SearchInput value={guestSearch} onChange={setGuestSearch} placeholder='Search guest name...'
                                                sx={{width: {xs: '100%', sm: 260}, gridColumn: {sm: 2, md: 3}, justifySelf: 'end'}} />
                                        </Box>
                                        {guestSearch.trim() && <Box role='status'
                                            sx={{position: 'absolute', width: 1, height: 1, p: 0, m: -1, overflow: 'hidden', clip: 'rect(0, 0, 0, 0)', whiteSpace: 'nowrap'}}>
                                                {matchedIds.size} matching reservations{unplaced.some((item) => matchedIds.has(item.id)) ? ' · Includes reservations awaiting assignment' : ''}
                                        </Box>}
                                        {view === 'day' ? (
                                            <>
                                                {otherLevelMatches > 0 && <AppBanner severity='info' role='status'
                                                    action={<Button color='inherit' onClick={() => setLevel(otherLevel)}>Show floor {otherLevel}</Button>}>
                                                    {otherLevelMatches} {otherLevelMatches === 1 ? 'match' : 'matches'} on Floor {otherLevel}
                                                </AppBanner>}
                                                {floorMapNotice}
                                                {windowRange && visibleTables.length > 0 && (
                                                    <Box sx={{height: {xs: 440, md: 'clamp(380px, 55vh, 680px)'}, display: 'flex', minWidth: 0}}>
                                                        <ScheduleGrid tables={visibleTables} bookings={[...bookings, ...shownOthers]} windowStart={windowRange.start}
                                                            windowEnd={windowRange.end} timeZone={timeZone}
                                                            now={isCurrentDay ? now : NaN} intervalMinutes={intervalMinutes}
                                                            matchedIds={matchedIds}
                                                            onEdit={canUpdate ? setDetailId : undefined} onMove={(move) => { void moveBooking(move); }} />
                                                    </Box>
                                                )}
                                                {unplacedEvents.length > 0 && <AppBanner severity='info'>
                                                    Event reservations without a visible table or arrival time
                                                    {unplacedEvents.map((item) => <Button key={item.id} disabled={!canUpdate} onClick={() => setDetailId(item.id)}>
                                                        {guestDisplayName(guestsById.get(item.guestId))} · {item.bookingType !== 'service' ? item.time || 'Time unavailable' : 'Time unavailable'}
                                                    </Button>)}
                                                </AppBanner>}
                                            </>
                                        ) : <SchedulePeriodOverview dates={dates} selectedDate={date} reservations={filtered} tables={allTables} event={activeEvent} matchedDates={matchedDates}
                                            onSelect={(next) => { selectDate(next); setView('day'); }} />}
                                    </Stack>
                                </Box>
                                <ScheduleSummary metrics={getScheduleMetrics(dayReservations, allTables, otherBookings)} operatingStatus={getVenueOperatingStatus({...venue, timeZone}, new Date(now))}
                                    floorId={floor.data?.id} date={date} level={hasSecondLevel ? level : undefined}
                                    eventFloorPath={activeEvent?.floorMapSnapshotId ? `/operations/events/${activeEvent.id}/floors/${activeEvent.floorMapSnapshotId}${hasSecondLevel ? `?level=${level}` : ''}` : undefined}
                                    floorUnavailable={Boolean(activeEvent && !activeEvent.floorMapSnapshotId)}
                                    onShowGuests={canMove ? () => setSummaryDialog('guests') : undefined}
                                    onShowReservations={canMove ? () => setSummaryDialog('reservations') : undefined} />
                            </>}
                            {summaryDialog === 'guests' && <ScheduleGuestsDialog dateLabel={dateLabel} reservations={dayReservations}
                                guests={guests} timeZone={timeZone} now={now} onClose={() => setSummaryDialog(null)} />}
                            {summaryDialog === 'reservations' && <ScheduleReservationsDialog dateLabel={dateLabel} reservations={dayReservations}
                                guests={guests} tables={allTables} timeZone={timeZone} onSelect={canUpdate ? setDetailId : undefined} onClose={() => setSummaryDialog(null)} />}
                            {detail && canUpdate && <ReservationDetailModal open reservation={detail} onClose={() => { setDetailId(null); setDetailError(''); }}
                                canUpdateReservation isCreatorLoading={users.isLoading}
                                bookedFor={activeEvent && selectedDetail?.bookingType === 'service' ? 'Day to day' : undefined}
                                hideFloorPlanAction={!selectedDetail || (activeEvent ? !activeEvent.floorMapSnapshotId : !floor.data) ||
                                    !ACTIVE_RESERVATION_STATUSES.includes(selectedDetail.status)}
                                onViewTable={(activeEvent && selectedDetail?.tableId && allTables.some((table) => table.id === selectedDetail.tableId)) || assignedToActiveFloor
                                    ? viewAssignedTable : undefined}
                                onAssignTable={activeEvent && selectedDetail && !allTables.some((table) => table.id === selectedDetail.tableId)
                                    ? () => assignTable(selectedDetail)
                                    : selectedDetail?.bookingType === 'service' && !assignedToActiveFloor ? () => assignTable(selectedDetail) : undefined}
                                onCheckIn={selectedDetail?.tableId
                                    ? (id) => { void checkIn(id); } : undefined}
                                isCheckInPending={update.isPending || updateEvent.isPending} errorMessage={detailError} onErrorClose={() => setDetailError('')}
                                errorRevision={detailErrorRevision} />}
                            {activeEvent && addingToEvent === activeEvent.id && canCreate && active.id && active.organizationId && (
                                <ReservationFormDialog open eventId={activeEvent.id} venueId={active.id} organizationId={active.organizationId}
                                    permissionResource='schedule' {...eventBookingDefaults(activeEvent)} onClose={() => setAddingToEvent(null)}
                                    onSaved={() => setMessage({severity: 'success', text: 'Reservation created.'})} />
                            )}
                            {!activeEvent && isAdding && canCreate && active.id && active.organizationId && user?.uid && (
                                <ScheduleReservationEditor organizationId={active.organizationId} venueId={active.id} userId={user.uid}
                                    serviceDate={date} timeZone={timeZone} serviceHours={venue?.serviceHours} defaultTime={defaultStart ?? '08:00'}
                                    tables={activeTables} operators={operators} onClose={() => setIsAdding(false)}
                                    onSaved={() => { setIsAdding(false); setMessage({severity: 'success', text: 'Reservation created.'}); }} />
                            )}
                        </>
                    )}
                </Stack>
            </PageScrollArea>
        </PageShell>
    );
}

export default RestaurantSchedulePage;
