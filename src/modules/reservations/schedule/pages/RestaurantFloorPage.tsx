import {useEffect, useMemo, useState} from 'react';
import {Box, Button, Container, Stack, Typography} from '@mui/material';
import {useLocation, useNavigate, useParams} from 'react-router-dom';

import AppBanner from '@modules/app/components/AppBanner';
import BannerLinkButton from '@modules/app/components/BannerLinkButton';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useVenue} from '@/hooks/venues.hooks';
import {useActiveFloorMap, useFloorMap} from '@/hooks/floorMaps.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useFreeTable, useScheduleReservations, useUpdateServiceReservation} from '@/hooks/reservations.hooks';
import {useBookingGuests} from '@/hooks/guests.hooks';
import {useReservationAccess} from '@/hooks/useReservationAccess';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {useReservationMode} from '@/hooks/useReservationMode';
import {useHasOpened} from '@/hooks/useHasOpened';
import {useStableCallback} from '@/hooks/useStableCallback';
import {useEventHolds, useServiceHolds} from '@/hooks/useTableHolds';
import {eventBookingDefaults, formatVenueTime, getBookingArrival, getEventNight, isGuestPresent} from '@/utils/operations';
import {PermissionAction} from '@/utils/permission';
import {floorAtLevel, tablesAtLevel} from '@/utils/floorLevels';
import {useOperationalFloorLevel} from '@modules/floorEditor/hooks/useOperationalFloorLevel';
import {getCurrentWorkDate, resolveVenueTimeZone} from '@/utils/venue-time';
import type {BookingGuest, Reservation, ReservationStatus, ScheduleReservation, ServiceReservation, Table, TableStatus} from '@/types/firestore';
import {ACTIVE_RESERVATION_STATUSES, getFreeUntil, getNextFreeTime, getTakenTimes} from '@/services/reservation-availability';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import SuccessBanner from '@modules/app/components/SuccessBanner';
import ErrorBanner, {TABLE_CONFLICT_MESSAGE} from '@modules/app/components/ErrorBanner';
import PageInfoBanner from '@modules/app/components/PageInfoBanner';
import {useCloseRouteDialog} from '@modules/app/components/RouteHistoryProvider';
import FloorPlanPageShell from '@modules/floorEditor/components/FloorPlanPageShell';
import FloorPlanPageHeader from '@modules/floorEditor/components/FloorPlanPageHeader';
import FloorPlanNotice from '@modules/floorEditor/components/FloorPlanNotice';
import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';
import FloorFilters from '@modules/floorEditor/components/FloorFilters';
import FloorLoader from '@modules/floorEditor/components/FloorLoader';
import ReservationFormDialog from '@modules/floorEditor/components/ReservationFormDialog';
import {useFloorMapViewport} from '@modules/floorEditor/hooks/useFloorMapViewport';
import {useTableSearch} from '@modules/floorEditor/hooks/useTableSearch';
import {resolveEventFloor} from '@modules/floorEditor/utils/eventZoneSnapshot';
import {ROOM_WIDTH, ROOM_HEIGHT} from '@modules/floorEditor/utils/gridUtils';
import {DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';
import {deriveTableStatusMap} from '@modules/floorEditor/utils/tableUtils';
import {guestDisplayName} from '@modules/reservations/schedule/utils/scheduleData';
import FloorDateControls from '@modules/reservations/schedule/components/FloorDateControls';
import OpenScheduleLink from '@modules/reservations/schedule/components/OpenScheduleLink';
import RestaurantBookingDialog from '@modules/reservations/schedule/components/RestaurantBookingDialog';
import TableReservationsDialog from '@modules/reservations/schedule/components/TableReservationsDialog';
import type {RestaurantExistingAssignment} from '@modules/reservations/schedule/types';
import AssignTableConfirmation from '@modules/reservations/components/AssignTableConfirmation';
import CheckInReservationConfirmation from '@modules/reservations/components/CheckInReservationConfirmation';
import {fitStayAtTable, getClosingTime, getSeatingTime} from '@modules/reservations/schedule/utils/bookingTimes';
import {formatScheduleDate, shiftScheduleDate} from '@modules/reservations/schedule/utils/scheduleLayout';

/** Messages sit close to the header and keep clear of the map below. */
const BANNER_SX = {pt: 1, pb: 1.5, flexShrink: 0};

const NO_TABLES: Table[] = [];
const NO_GUESTS: BookingGuest[] = [];

function RestaurantFloorPage() {
    const {floorId, tableId, reservationId} = useParams<{floorId?: string; tableId?: string; reservationId?: string}>();
    const navigate = useNavigate();
    const location = useLocation();
    const routeState = location.state as {restaurantExistingAssignment?: RestaurantExistingAssignment;
        fromRestaurantSchedule?: boolean; fromRestaurantList?: boolean; restaurantCheckInReservationId?: string} | null;
    const existing = routeState?.restaurantExistingAssignment;
    // Where the floor was opened from, and the guests who still need a table, stay known while a table is open.
    const keptState = existing || routeState?.fromRestaurantList || routeState?.fromRestaurantSchedule ? routeState : null;
    const action = location.pathname.split('/').at(-1);
    const active = useActiveVenue();
    const venue = useVenue(active.id);
    const activeFloor = useActiveFloorMap(active.id, active.organizationId);
    // Opening a table puts the floor in the address. The active one is on the screen already: reading it again would take the drawing away meanwhile.
    const otherFloorId = floorId === activeFloor.data?.id ? undefined : floorId;
    const requestedFloor = useFloorMap(otherFloorId);
    const floor = otherFloorId ? requestedFloor : activeFloor;
    const tables = useTablesByFloorMap(active.id, floor.data?.id);
    const {can} = usePermissionGate();
    const update = useUpdateServiceReservation();
    const free = useFreeTable();
    const {toggleDrawer} = useDrawer();
    const {activeEvent, tableEvent, hours, now, isResolved} = useReservationMode();
    const eventFloor = useEventFloorMap(activeEvent?.floorMapSnapshotId);
    const eventFloorId = resolveEventFloor({snapshotId: activeEvent?.floorMapSnapshotId, snapshot: eventFloor.data}).floorMapId;
    const eventHolds = useEventHolds(tableEvent);
    const {bookings: eventBookings, planned: eventPlan} = eventHolds;
    const [error, setError] = useState('');
    const [errorRevision, setErrorRevision] = useState(0);
    const [selectedAssignTable, setSelectedAssignTable] = useState<{id: string; label: string} | null>(null);
    const [recentAssignment, setRecentAssignment] = useState<{id: string; tableId: string; date: string} | null>(null);
    const [notice, setNotice] = useState('');
    const [tableNotice, setTableNotice] = useState<string | null>(null);
    const [dismissedAssignmentPrompt, setDismissedAssignmentPrompt] = useState<string | null>(null);
    // An event booking opens in the form of its event, over the details it was opened from.
    const [eventForm, setEventForm] = useState<{reservation: Reservation; openedAt: string} | null>(null);
    // Saving can take a booking off its table, and live data shows that before the form is done with it.
    const [savedBooking, setSavedBooking] = useState<{reservation: ServiceReservation; openedAt: string} | null>(null);
    const [checkInTarget, setCheckInTarget] = useState<{id: string; guestName: string; tableLabel: string} | null>(null);
    const mountCheckIn = useHasOpened(!!checkInTarget);
    const mountNotice = useHasOpened(!!tableNotice);
    useEffect(() => {
        if (!notice) return;

        const timer = window.setTimeout(() => setNotice(''), 5000);

        return () => window.clearTimeout(timer);
    }, [notice]);

    const {timeZone} = resolveVenueTimeZone(venue.data?.timeZone);
    const today = getCurrentWorkDate(venue.data, now);
    const params = new URLSearchParams(location.search);
    const requestedDate = params.get('date');
    const requestedHighlight = params.get('highlight') ?? undefined;
    const {level, setLevel} = useOperationalFloorLevel(Boolean(floor.data?.secondLevel),
        tables.data?.find((table) => table.id === (tableId ?? requestedHighlight ?? existing?.originalTableId))?.level);
    const currentFloor = useMemo(() => floor.data ? floorAtLevel(floor.data, level) : null, [floor.data, level]);
    const currentTables = useMemo(() => tablesAtLevel(tables.data ?? [], level), [tables.data, level]);
    const date = requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) && !Number.isNaN(Date.parse(requestedDate)) ? requestedDate : today;
    const search = `?date=${encodeURIComponent(date)}${floor.data?.secondLevel ? `&level=${level}` : ''}`;
    const viewSearch = requestedHighlight ? `${search}&highlight=${encodeURIComponent(requestedHighlight)}` : search;
    const floorPath = `/operations/reservations/floor/${floor.data?.id ?? floorId ?? ''}`;
    const returnToAssignment = useCloseRouteDialog(`${floorPath}${viewSearch}`, true, keptState);
    const assignmentMode = Boolean(existing && existing.floorId === floorId && existing.venueId === active.id &&
        existing.organizationId === active.organizationId);
    const assignmentPromptId = assignmentMode ? existing?.reservationId : undefined;
    const assignmentDate = assignmentMode ? existing?.date : undefined;
    const browsingOtherDate = Boolean(assignmentDate && assignmentDate !== date);
    // Guests from the evening before can still sit at their table.
    const bookings = useScheduleReservations(active.organizationId, active.id,
        shiftScheduleDate(date, assignmentMode ? -2 : date === today ? -1 : 0), assignmentMode ? shiftScheduleDate(date, 2) : date,
        {context: {kind: 'service'}});
    const guests = useBookingGuests(active.organizationId, bookings.data, eventPlan);
    const existingBooking = assignmentMode ? (bookings.data ?? []).find((item) => item.id === existing?.reservationId &&
        item.bookingType === 'service' && item.organizationId === active.organizationId && item.venueId === active.id &&
        item.serviceDate === date && (item.tableId ?? null) === existing?.originalTableId && ACTIVE_RESERVATION_STATUSES.includes(item.status)) : undefined;
    const knownBookings = useMemo(() => {
        const items = (bookings.data ?? []).filter((item): item is ServiceReservation => item.bookingType === 'service' && item.serviceDate <= date);

        return recentAssignment?.date === date ? items.map((item) => item.id === recentAssignment.id
            ? {...item, tableId: recentAssignment.tableId, status: 'confirmed' as const} : item) : items;
    }, [bookings.data, date, recentAssignment]);
    useEffect(() => {
        if (!assignmentMode && recentAssignment && (bookings.data ?? []).some((item) => item.id === recentAssignment.id &&
            item.tableId === recentAssignment.tableId && item.status === 'confirmed')) setRecentAssignment(null);
    }, [assignmentMode, bookings.data, recentAssignment]);
    // Today's floor shows who keeps a table right now, whether for the restaurant or for the event. Other days show the plan.
    const keptNow = useServiceHolds(knownBookings);
    const heldBookings = useMemo(() => date === today ? [...keptNow, ...eventBookings] : knownBookings.filter((item) => item.serviceDate === date),
        [keptNow, eventBookings, knownBookings, date, today]);
    const dayBookings = date === today ? keptNow : heldBookings;
    /** When a table is taken on the shown day, whichever side booked it. */
    const takenTimes = (id: string, booked: ScheduleReservation[] = dayBookings) => getTakenTimes([...booked, ...eventPlan]
        .filter((item) => item.tableId === id && item.id !== existingBooking?.id), hours, now, tableEvent);
    const roomWidth = currentFloor?.canvasWidth ?? ROOM_WIDTH;
    const roomHeight = currentFloor?.canvasHeight ?? ROOM_HEIGHT;
    const {viewport, containerSize, fitToScreen} = useFloorMapViewport(roomWidth, roomHeight);
    const statusMap: Record<string, TableStatus> = useMemo(() => deriveTableStatusMap(heldBookings, true), [heldBookings]);
    const highlightedTableId = requestedHighlight && (statusMap[requestedHighlight] === 'reserved' || statusMap[requestedHighlight] === 'occupied')
        ? requestedHighlight : undefined;
    // The list of a table names the event guests of that evening all day, so nobody gives their time away.
    const eveningBookings = useMemo(() => tableEvent && getEventNight(tableEvent, hours) === date ? eventPlan : [], [tableEvent, hours, date, eventPlan]);
    const activeBookings = useMemo(() => [...dayBookings, ...eveningBookings].filter((item) => ACTIVE_RESERVATION_STATUSES.includes(item.status)),
        [dayBookings, eveningBookings]);
    const getTableBookings = (id: string) => activeBookings.filter((item) => item.tableId === id);
    const tableBookings = action !== 'details' || !tableId ? [] : getTableBookings(tableId)
        .sort((a, b) => getBookingArrival(a, hours, tableEvent) - getBookingArrival(b, hours, tableEvent));
    const {canCreate, canUpdate, canDelete, canAssign} = useReservationAccess();
    const canOpenSchedule = can('schedule', PermissionAction.READ);
    const failed = venue.isError || floor.isError || tables.isError || bookings.isError || eventHolds.isError;
    // Without the events and their bookings, a table that guests of tonight's event have would look free.
    const loading = !isResolved || eventHolds.isLoading || venue.isLoading || floor.isLoading || (Boolean(floor.data) && tables.isLoading) || bookings.isLoading;
    const selectedTable = tableId ? tables.data?.find((table) => table.id === tableId) : undefined;
    const editing = (reservationId ? knownBookings.find((item) => item.id === reservationId && item.tableId === tableId) : undefined)
        ?? (savedBooking?.openedAt === location.key ? savedBooking.reservation : undefined);
    const validFloor = !floor.data || (floor.data.venueId === active.id && floor.data.organizationId === active.organizationId);
    const editedEventBooking = eventForm && canUpdate && action === 'details' && eventForm.openedAt === location.key ? eventForm.reservation : null;
    const taken = tableId ? takenTimes(tableId) : [];
    const freeFrom = getNextFreeTime(taken, date === today ? now : 0);
    const nextGuestsAt = getFreeUntil(taken, freeFrom);
    // From the time of an event booking on, the table is taken until the venue closes.
    const isGoneForToday = eveningBookings.some((item) => item.tableId === tableId && getBookingArrival(item, hours, tableEvent) <= freeFrom);
    const nextIsEvent = eveningBookings.some((item) => item.tableId === tableId && getBookingArrival(item, hours, tableEvent) === nextGuestsAt);
    const tableHint = selectedTable && Number.isFinite(nextGuestsAt)
        ? `Table ${selectedTable.label} is booked ${nextIsEvent && tableEvent ? `for ${tableEvent.name} ` : ''}from ${formatVenueTime(nextGuestsAt, {timeZone})}.` : undefined;

    useEffect(() => {
        if (loading || failed || !floor.data || !validFloor || !tableId) return;

        if (!selectedTable || (action === 'add' && !canCreate) || (action === 'edit' && (!canUpdate || !editing))) {
            setError('This table or reservation is unavailable, or you do not have permission to change it.');
            navigate(`${floorPath}${search}`, {replace: true, state: keptState});
        }
    }, [loading, failed, floor.data, validFloor, tableId, selectedTable, action, canCreate, canUpdate, editing, navigate, floorPath, search, keptState]);

    const assignedUntil = selectedAssignTable && existingBooking?.bookingType === 'service'
        ? fitStay(existingBooking, selectedAssignTable.id)?.until : null;
    const conflict = action === 'details' && selectedTable && existingBooking?.bookingType === 'service' && !fitStay(existingBooking, selectedTable.id)
        ? `This table is taken at ${formatVenueTime(getSeatingTime(existingBooking, now), {timeZone})}. Choose another table${
            canUpdate && selectedTable.capacity >= existingBooking.guestsCount ? ' or free this one' : ''}.` : undefined;

    /** Looks at the days around too: a stay can pass midnight. */
    function fitStay(booking: ServiceReservation, atTable: string) {
        return fitStayAtTable(booking, takenTimes(atTable, bookings.data), now, getClosingTime({...venue.data, timeZone}, booking.serviceDate));
    }

    function closeTable() {
        setError('');

        // Goes back instead of adding a page, or Back would lead to this assignment again once it is done.
        if (existing) returnToAssignment();
        else navigate(`${floorPath}${viewSearch}`, {replace: true, state: keptState});
    }

    function finishBooking(status: ReservationStatus) {
        setNotice(reservationId ? 'Reservation updated.' : 'Reservation created.');

        if (existing || status !== 'completed') {
            closeTable();

            return;
        }

        setError('');
        navigate(`${floorPath}${search}`, {replace: true, state: keptState});
    }

    function editBooking(id: string) {
        const eventBooking = eventPlan.find((item) => item.id === id);

        if (eventBooking) {
            setError('');
            setEventForm({reservation: eventBooking, openedAt: location.key});
        } else if (tableId) {
            openTable(tableId, `reservations/${id}/edit`);
        }
    }

    function openTable(id: string, suffix: string) {
        setError('');
        navigate(`${floorPath}/tables/${id}/${suffix}${viewSearch}`, {state: keptState});
    }

    function returnToSchedule() {
        navigate(`/operations/schedule${floor.data?.secondLevel ? `?level=${level}` : ''}`,
            {replace: true, state: {restaurantScheduleDate: existing?.date ?? date}});
    }

    const changeWorkingDate = useStableCallback((next?: string) => {
        const query = new URLSearchParams();

        if (next) query.set('date', next);

        if (floor.data?.secondLevel) query.set('level', String(level));

        navigate(`${floorPath}${query.size ? '?' + query : ''}`, {replace: true, state: routeState});
    });

    async function confirmExistingAssignment() {
        if (!existing || existingBooking?.bookingType !== 'service' || !selectedAssignTable || !canAssign || update.isPending) return;

        setError('');
        const stay = fitStay(existingBooking, selectedAssignTable.id);

        try {
            await update.mutateAsync({reservationId: existing.reservationId, data: {tableId: selectedAssignTable.id, status: 'confirmed', ...stay?.changes},
                assignExisting: {organizationId: existing.organizationId, venueId: existing.venueId, originalTableId: existing.originalTableId}});
            setRecentAssignment({id: existing.reservationId, tableId: selectedAssignTable.id, date});
            setSelectedAssignTable(null);
            setNotice('Table assigned.');
            navigate(`${floorPath}${search}`, {replace: true, state: routeState?.fromRestaurantList
                ? {fromRestaurantList: true} : {fromRestaurantSchedule: true}});
        } catch (cause) {
            setSelectedAssignTable(null);
            setError(cause instanceof Error ? cause.message : 'Failed to assign table. Please try again.');
            setErrorRevision((revision) => revision + 1);
        }
    }

    function selectTable(id: string) {
        if (failed || loading) return;

        if (existing && !assignmentMode) {
            setError('This assignment is no longer available for the selected venue. Return to the reservation.');

            return;
        }

        if (assignmentMode) {
            if (browsingOtherDate) {
                setTableNotice('Return to the reservation date to assign a table.');

                return;
            }

            if (!canAssign) {
                setError('You do not have permission to assign this reservation.');

                return;
            }

            const table = tables.data?.find((item) => item.id === id);

            if (existingBooking?.bookingType !== 'service' ||
                !Number.isFinite(Date.parse(existingBooking.startsAt)) || (existingBooking.endsAt &&
                (!Number.isFinite(Date.parse(existingBooking.endsAt)) || Date.parse(existingBooking.endsAt) <= Date.parse(existingBooking.startsAt)))) {
                setError('This reservation is no longer available for assignment.');

                return;
            }

            if (existingBooking.tableId === id) {
                setError('');
                setTableNotice('Table already has this reservation assigned.');

                return;
            }

            if (date < today) {
                setTableNotice('The day of this reservation is over.');

                return;
            }

            if (!fitStay(existingBooking, id)) {
                // Guests who sit there stay. Who only booked the table can still be moved.
                if (statusMap[id] !== 'occupied' && getTableBookings(id).length) {
                    setTableNotice(null);
                    openTable(id, 'details');

                    return;
                }

                setError('');
                setTableNotice('Table has a different reservation assigned.');

                return;
            }

            const count = existingBooking.guestsCount;

            if (!table || !Number.isInteger(count) || count < 1 || table.capacity < count) {
                setError('This table cannot accommodate the selected party.');

                return;
            }

            setTableNotice(null);
            setSelectedAssignTable({id, label: table.label});

            return;
        }

        const target = routeState?.restaurantCheckInReservationId && requestedHighlight === id
            ? knownBookings.find((item) => item.id === routeState.restaurantCheckInReservationId && item.tableId === id) : undefined;

        if (target && canUpdate && ['confirmed', 'pending', 'arrived', 'waiting'].includes(target.status)) {
            setError('');
            setCheckInTarget({id: target.id, guestName: guestDisplayName(guests.data?.find((guest) => guest.id === target.guestId)),
                tableLabel: tables.data?.find((table) => table.id === id)?.label ?? id});

            return;
        }

        const hasBookings = heldBookings.some((item) => item.tableId === id && ACTIVE_RESERVATION_STATUSES.includes(item.status));

        openTable(id, !hasBookings && canCreate ? 'add' : 'details');
    }

    const onTableClick = useStableCallback(selectTable);

    async function freeBooking(booking: ScheduleReservation) {
        setError('');

        try {
            await free.mutateAsync(booking.id);
            setNotice(isGuestPresent(booking) ? 'The table is free.' : 'Reservation moved to Waiting.');
            closeTable();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to free the table.');
            setErrorRevision((revision) => revision + 1);
        }
    }

    async function checkIn(id: string) {
        setError('');

        try {
            await update.mutateAsync({reservationId: id, data: {status: 'checked_in'}});
            setNotice('Reservation checked in.');

            if (checkInTarget?.id === id) setCheckInTarget(null);
            else closeTable();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to check in this reservation.');
            setErrorRevision((revision) => revision + 1);
        }
    }

    // Keep the toolbar in place as live bookings arrive and dialogs open.
    const goBack = useStableCallback(() => routeState?.fromRestaurantList ? navigate('/operations/reservations?mode=restaurant')
        : existing || routeState?.fromRestaurantSchedule ? returnToSchedule() : navigate('/dashboard'));
    const changeLevel = useStableCallback(setLevel);
    const twoLevels = Boolean(floor.data?.secondLevel);
    const {query, search: searchTables, foundTableIds} = useTableSearch({tables: tables.data ?? NO_TABLES, bookings: activeBookings,
        guests: guests.data ?? NO_GUESTS, level, onLevelChange: setLevel, fitToScreen});
    const nothingFound = foundTableIds?.length === 0;
    // The date is in the filters, so another day than today is named on the page. Without the venue it is not known which day is today.
    const otherDay = !existing && venue.data && date !== today ? formatScheduleDate(date, {weekday: 'short', day: 'numeric', month: 'short'}) : undefined;
    const header = useMemo(() => (
        <FloorPlanPageHeader title='Restaurant floor'
            description={otherDay ? <Box component='span' sx={{color: 'warning.main', fontWeight: 700}}>Showing {otherDay}</Box>
                : assignmentMode ? 'Select a table for this reservation.' : 'Select a table to view or add a reservation.'}
            onBack={goBack} onRecenter={fitToScreen} onOpenMenu={toggleDrawer} dividerSpacing={0}
            actions={<Stack direction='row' spacing={1} sx={{alignItems: 'center', width: {xs: '100%', sm: 'auto'}}}>
                <FloorFilters search={query} onSearch={searchTables} nothingFound={nothingFound} levels={twoLevels ? {level, onChange: changeLevel} : undefined}>
                    {!existing && <FloorDateControls date={date} onChange={changeWorkingDate} />}
                </FloorFilters>
                {!existing && canOpenSchedule && <OpenScheduleLink to={`/operations/schedule${twoLevels ? `?level=${level}` : ''}`} date={date} />}
            </Stack>} />
    ), [query, searchTables, nothingFound, otherDay, assignmentMode, goBack, fitToScreen, toggleDrawer, twoLevels, level, changeLevel, existing, date, changeWorkingDate, canOpenSchedule]);

    return (
        <FloorPlanPageShell>
            {header}
            {assignmentPromptId && dismissedAssignmentPrompt !== assignmentPromptId && <Container maxWidth='lg' sx={BANNER_SX}>
                <PageInfoBanner onClose={() => setDismissedAssignmentPrompt(assignmentPromptId)}>
                    Please assign the selected reservation to a free table
                </PageInfoBanner>
            </Container>}
            {error && !tableId && <Container maxWidth='lg' sx={BANNER_SX}>
                {error === TABLE_CONFLICT_MESSAGE
                    ? <ErrorBanner message={error} onClose={() => setError('')} resetKey={errorRevision} />
                    : <AppBanner severity='warning' onClose={() => setError('')}>{error}</AppBanner>}
            </Container>}
            {notice && <Container maxWidth='lg' sx={BANNER_SX}>
                <SuccessBanner message={notice} onClose={() => setNotice('')} />
            </Container>}
            {mountNotice && <FloorPlanNotice message={tableNotice} onClose={() => setTableNotice(null)} />}
            {browsingOtherDate && <Container maxWidth='lg' sx={BANNER_SX}>
                <PageInfoBanner>
                    <Stack direction={{xs: 'column', sm: 'row'}} spacing={1} sx={{alignItems: {sm: 'center'}, justifyContent: 'space-between'}}>
                        <Typography variant='body2'>Return to the reservation date to assign a table.</Typography>
                        <Button color='inherit' onClick={() => changeWorkingDate(assignmentDate)}>Return to reservation date</Button>
                    </Stack>
                </PageInfoBanner>
            </Container>}
            {assignmentMode && !browsingOtherDate && !loading && !failed && !existingBooking && <Container maxWidth='lg' sx={BANNER_SX}>
                <AppBanner severity='warning'>This reservation is no longer available for assignment.</AppBanner>
            </Container>}
            <Box sx={{flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden'}}>
                {!failed && loading ? <FloorLoader label='Loading restaurant floor'/>
                    : failed || !validFloor || !floor.data ? (
                        <Container maxWidth='lg' sx={{pt: 2}}>
                            {failed ? <AppBanner severity='error' action={<Button color='inherit' onClick={() => {
                                void venue.refetch(); void floor.refetch(); void tables.refetch(); void bookings.refetch();

                                if (eventHolds.isError) eventHolds.refetch();
                            }}>Retry</Button>}>Unable to load the restaurant floor.</AppBanner>
                                : !validFloor ? <AppBanner severity='error'>This floor does not belong to the selected venue.</AppBanner>
                                    : <AppBanner severity='info' action={<BannerLinkButton to='/floor-maps' resource='floors'>Floors</BannerLinkButton>}>
                                        Activate a floor map for this venue to view its tables.
                                    </AppBanner>}
                        </Container>
                    )
                        : (
                            <FloorCanvas {...viewport} floorMapId={floor.data.id} venueId={active.id ?? ''}
                                structureElements={currentFloor?.structureElements}
                                decorElements={currentFloor?.decorElements}
                                objectOrder={currentFloor?.objectOrder} layoutTables={currentTables}
                                gridStep={currentFloor?.gridStep ?? DEFAULT_GRID_STEP} canvasContainerRef={containerSize.ref}
                                containerWidth={containerSize.width} containerHeight={containerSize.height}
                                showGrid={false} previewMode tableClickable interactive={false}
                                highlightedTableId={foundTableIds ? undefined : highlightedTableId} highlightedTableIds={foundTableIds} highlightSelectedTable={false}
                                backgroundColor={currentFloor?.backgroundColor ?? '#333333'}
                                roomWidth={roomWidth} roomHeight={roomHeight} onTableClick={onTableClick} tableStatusOverride={statusMap} />
                        )}
            </Box>
            {action === 'details' && !loading && !failed && selectedTable && validFloor && !editedEventBooking && (
                <TableReservationsDialog tableLabel={selectedTable.label} bookings={tableBookings} guests={guests.data ?? []}
                    bookedFor={(booking) => booking.bookingType === 'service' ? undefined : tableEvent?.name}
                    timeZone={timeZone} canUpdate={canUpdate} pending={update.isPending || free.isPending} warning={conflict}
                    error={error} errorRevision={errorRevision} onErrorClose={() => setError('')}
                    onEdit={editBooking} onCheckIn={(id) => { void checkIn(id); }} onFree={(booking) => { void freeBooking(booking); }}
                    onAdd={canCreate && !isGoneForToday ? () => openTable(selectedTable.id, 'add') : undefined} onClose={closeTable} />
            )}
            {editedEventBooking && tableEvent && selectedTable && (
                <ReservationFormDialog open eventId={tableEvent.id} venueId={tableEvent.venueId} organizationId={tableEvent.organizationId}
                    tableId={selectedTable.id} tableLabel={selectedTable.label} existingReservation={editedEventBooking} {...eventBookingDefaults(tableEvent)}
                    permissionResource={can('reservations', PermissionAction.DELETE) ? 'reservations' : 'schedule'}
                    onClose={closeTable} onSaved={() => setNotice('Reservation updated.')} />
            )}
            {!loading && !failed && validFloor && selectedTable && ((action === 'add' && canCreate) || (action === 'edit' && canUpdate && editing)) && (
                <RestaurantBookingDialog key={reservationId ?? 'new'}
                    reservation={editing?.bookingType === 'service' ? editing : undefined}
                    canDelete={canDelete}
                    hint={action === 'add' ? tableHint : undefined} takenTimes={action === 'add' ? taken : undefined}
                    seatableEvent={eventFloorId === floor.data?.id ? activeEvent : null}
                    floorId={floor.data?.id} tableId={selectedTable.id} serviceDate={date} onClose={closeTable} onSaved={finishBooking}
                    onSavingChange={(isSaving) => setSavedBooking(isSaving && editing ? {reservation: editing, openedAt: location.key} : null)} />
            )}
            {existing && <AssignTableConfirmation table={selectedAssignTable}
                guestName={guestDisplayName(guests.data?.find((guest) => guest.id === existingBooking?.guestId))}
                until={assignedUntil ? formatVenueTime(assignedUntil, {timeZone}) : undefined}
                pending={update.isPending} onCancel={() => setSelectedAssignTable(null)}
                onConfirm={() => { void confirmExistingAssignment(); }} />}
            {mountCheckIn && <CheckInReservationConfirmation open={!!checkInTarget} guestName={checkInTarget?.guestName ?? ''}
                tableLabel={checkInTarget?.tableLabel ?? ''} pending={update.isPending} error={checkInTarget ? error : ''}
                onCancel={() => { setCheckInTarget(null); setError(''); }}
                onConfirm={() => { if (checkInTarget && !update.isPending && canUpdate) void checkIn(checkInTarget.id); }} />}
        </FloorPlanPageShell>
    );
}

export default RestaurantFloorPage;
