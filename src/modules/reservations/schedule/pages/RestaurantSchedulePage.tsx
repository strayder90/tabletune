import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Alert, Box, Button, CircularProgress, Container, IconButton, InputAdornment, Stack, TextField, Tooltip, Typography} from '@mui/material';
import {CloseRounded, SearchRounded} from '@mui/icons-material';
import {Link, useLocation, useNavigate} from 'react-router-dom';

import PageHeader from '@modules/app/components/PageHeader';
import PageShell from '@modules/app/components/PageShell';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import SuccessBanner from '@modules/app/components/SuccessBanner';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useVenue} from '@/hooks/venues.hooks';
import {useActiveFloorMap} from '@/hooks/floorMaps.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useGuestsByOrganization} from '@/hooks/guests.hooks';
import {useUser, useUsersByOrganization} from '@/hooks/users.hooks';
import {useScheduleReservations, useUpdateServiceReservation} from '@/hooks/reservations.hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {PermissionAction} from '@/utils/permission';
import {getVenueOperatingStatus, getVenueServiceDate, getVenueToday, instantToVenueParts, resolveVenueTimeZone} from '@/utils/venue-time';
import type {ServiceReservation} from '@/types/firestore';
import ScheduleToolbar from '@modules/reservations/schedule/components/ScheduleToolbar';
import type {ScheduleFilters} from '@modules/reservations/schedule/components/ScheduleToolbar';
import ScheduleGrid from '@modules/reservations/schedule/components/ScheduleGrid';
import ScheduleAssignmentPicker from '@modules/reservations/schedule/components/ScheduleAssignmentPicker';
import ScheduleSummary from '@modules/reservations/schedule/components/ScheduleSummary';
import SchedulePeriodOverview from '@modules/reservations/schedule/components/SchedulePeriodOverview';
import ScheduleReservationEditor from '@modules/reservations/schedule/components/ScheduleReservationEditor';
import ReservationDetailModal from '@modules/reservations/components/ReservationDetailModal';
import {buildReservationDisplayData} from '@modules/reservations/types';
import {ACTIVE_RESERVATION_STATUSES} from '@/services/reservation-availability';
import type {RestaurantEditorDraft, RestaurantEditorReturn, ScheduleMove} from '@modules/reservations/schedule/types';
import {getGuestSearchMatches, getScheduleBookings, getScheduleMetrics, getScheduleWindow, guestDisplayName, isScheduleVisible, reservationDate} from '@modules/reservations/schedule/utils/scheduleData';
import {formatScheduleDate, formatScheduleTime, schedulePeriodDates, shiftSchedulePeriod} from '@modules/reservations/schedule/utils/scheduleLayout';
import type {ScheduleView} from '@modules/reservations/schedule/utils/scheduleLayout';

function RestaurantSchedulePage() {
    const navigate = useNavigate();
    const location = useLocation();
    const routeState = location.state as {restaurantEditor?: RestaurantEditorReturn; restaurantScheduleDate?: string; assignmentSuccess?: boolean} | null;
    const returning = routeState?.restaurantEditor;
    const {toggleDrawer} = useDrawer();
    const active = useActiveVenue();
    const venueQuery = useVenue(active.id);
    const venue = venueQuery.data;
    const floor = useActiveFloorMap(active.id, active.organizationId);
    const tableQuery = useTablesByFloorMap(active.id, floor.data?.id);
    const guestQuery = useGuestsByOrganization(active.organizationId);
    const users = useUsersByOrganization(active.organizationId);
    const owner = useUser(active.ownerId);
    const permissions = usePermissionGate();
    const user = useAppSelector(selectUser);
    const update = useUpdateServiceReservation();
    const [now, setNow] = useState(Date.now);
    const [selectedDate, setSelectedDate] = useState<string | null>(() => returning?.draft.date ?? routeState?.restaurantScheduleDate ?? null);
    const [view, setView] = useState<ScheduleView>('day');
    const [intervalMinutes, setIntervalMinutes] = useState(30);
    const [filters, setFilters] = useState<ScheduleFilters>({status: 'all'});
    const [editor, setEditor] = useState<ServiceReservation | 'new' | null>(() => returning ? returning.reservation ?? 'new' : null);
    const [restoredDraft, setRestoredDraft] = useState(() => returning?.draft);
    const [message, setMessage] = useState<{severity: 'success' | 'error' | 'info'; text: string} | null>(
        () => routeState?.assignmentSuccess ? {severity: 'success', text: 'Table assigned.'} : null
    );
    const [detailId, setDetailId] = useState<string | null>(null);
    const [detailError, setDetailError] = useState('');
    const [detailErrorRevision, setDetailErrorRevision] = useState(0);
    const [searchOpen, setSearchOpen] = useState(false);
    const [guestSearch, setGuestSearch] = useState('');
    const searchButton = useRef<HTMLButtonElement>(null);
    const searchInput = useRef<HTMLInputElement>(null);
    const searchPanel = useRef<HTMLDivElement>(null);

    const closeSearch = useCallback((restoreFocus = true) => {
        setSearchOpen(false);
        setGuestSearch('');

        if (restoreFocus) searchButton.current?.focus();
    }, []);

    useEffect(() => {
        if (searchOpen) searchInput.current?.focus();
    }, [searchOpen]);

    useEffect(() => {
        if (!searchOpen) return;

        function handleOutsideClick(event: MouseEvent) {
            const target = event.target;

            if (target instanceof Node && !searchPanel.current?.contains(target) && !searchButton.current?.contains(target)) closeSearch(false);
        }

        document.addEventListener('click', handleOutsideClick, true);

        return () => document.removeEventListener('click', handleOutsideClick, true);
    }, [searchOpen, closeSearch]);

    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 60_000);

        return () => window.clearInterval(timer);
    }, []);

    useEffect(() => {
        if (message?.severity !== 'success') return;

        const timer = window.setTimeout(() => setMessage(null), 5000);

        return () => window.clearTimeout(timer);
    }, [message]);

    const {timeZone, isFallback} = resolveVenueTimeZone(venue?.timeZone);
    const configuredZone = Boolean(venue);
    const today = getVenueToday(timeZone, new Date(now));
    const serviceToday = useMemo(
        () => venue ? getVenueServiceDate({...venue, timeZone}, new Date(now)) : today,
        [venue, timeZone, now, today]
    );
    const date = selectedDate ?? serviceToday;
    const dates = useMemo(() => schedulePeriodDates(date, view), [date, view]);
    const reservationsQuery = useScheduleReservations(active.organizationId, active.id, dates[0]!, dates[dates.length - 1]!, {refetchInterval: 30_000});
    const reservations = (reservationsQuery.data ?? []).filter(isScheduleVisible);
    const tables = tableQuery.data ?? [];
    const guests = guestQuery.data ?? [];
    const filtered = reservations.filter((item) => {
        if (filters.status === 'all') return true;
        const status = item.status === 'checked_in' ? 'occupied' : ACTIVE_RESERVATION_STATUSES.includes(item.status) ? 'reserved' : 'free';

        return status === filters.status;
    });
    const day = filtered.filter((item) => reservationDate(item) === date);
    const bookings = getScheduleBookings(day, guests, configuredZone && permissions.can('reservations', PermissionAction.UPDATE));
    const bookedTableIds = new Set(reservations.filter((item) => reservationDate(item) === date && ACTIVE_RESERVATION_STATUSES.includes(item.status))
        .map((item) => item.tableId));
    const visibleTables = filters.status === 'free' ? tables.filter((table) => !bookedTableIds.has(table.id))
        : filters.status === 'all' ? tables : tables.filter((table) => day.some((item) => item.tableId === table.id));
    const tableIds = new Set(tables.map((table) => table.id));
    const unplaced = reservations.filter((item) => reservationDate(item) === date && ACTIVE_RESERVATION_STATUSES.includes(item.status) &&
        item.bookingType === 'service' && (!item.tableId || !tableIds.has(item.tableId))).map((item) => ({id: item.id,
        guestName: guestDisplayName(guests.find((guest) => guest.id === item.guestId)),
        time: item.bookingType === 'service' && Number.isFinite(Date.parse(item.startsAt))
            ? formatScheduleTime(Date.parse(item.startsAt), timeZone) : 'Time unavailable',
        guestsCount: item.guestsCount}));
    const matchedIds = getGuestSearchMatches(reservations, guests, guestSearch);
    const matchedDates = new Set(reservations.filter((item) => matchedIds.has(item.id)).map(reservationDate));
    const legacy = day.filter((item) => item.bookingType !== 'service');
    const windowRange = venue ? getScheduleWindow({...venue, timeZone}, date, day, timeZone) : null;
    const metrics = getScheduleMetrics(reservations.filter((item) => reservationDate(item) === date), tables);
    const canCreate = configuredZone && Boolean(active.id && active.organizationId && user?.uid) &&
        permissions.can('reservations', PermissionAction.CREATE);
    const operators = [...new Map([...(users.data ?? []), ...(owner.data ? [owner.data] : [])]
        .filter((person) => person.id === active.ownerId || person.id === user?.uid || person.venueIds?.includes(active.id ?? ''))
        .map((person) => [person.id, {id: person.id, label: `${person.firstName} ${person.lastName}`.trim() || person.email}])).values()];
    const selectedDetail = reservations.find((item) => item.id === detailId);
    const assignedToActiveFloor = Boolean(selectedDetail?.bookingType === 'service' && selectedDetail.tableId &&
        tables.some((table) => table.id === selectedDetail.tableId));
    const detail = selectedDetail ? buildReservationDisplayData(selectedDetail, new Map(guests.map((guest) => [guest.id, guest])),
        new Map(operators.map((operator) => [operator.id, operator.label])), new Map(tables.map((table) => [table.id, table.label])), timeZone) : null;

    function assignExisting() {
        if (!selectedDetail || selectedDetail.bookingType !== 'service' ||
            !permissions.can('reservations', PermissionAction.UPDATE) || !ACTIVE_RESERVATION_STATUSES.includes(selectedDetail.status)) return;

        if (!floor.data || !active.id || !active.organizationId) return;

        navigate(location.pathname + location.search, {replace: true, state: {restaurantScheduleDate: date}});
        navigate(`/operations/reservations/floor/${floor.data.id}?date=${encodeURIComponent(date)}`, {state: {
            restaurantExistingAssignment: {reservationId: selectedDetail.id, organizationId: active.organizationId,
                venueId: active.id, floorId: floor.data.id, date, originalTableId: selectedDetail.tableId ?? null},
        }});
    }

    function viewAssignedTable() {
        if (!floor.data || !assignedToActiveFloor || !selectedDetail?.tableId) return;

        navigate(location.pathname + location.search, {replace: true, state: {restaurantScheduleDate: date}});
        const search = new URLSearchParams({date, highlight: selectedDetail.tableId});

        navigate(`/operations/reservations/floor/${floor.data.id}?${search.toString()}`, {state: {fromRestaurantSchedule: true}});
    }

    function selectDate(next: string) {
        setSelectedDate(next);
        setMessage(null);
    }

    async function checkIn(id: string) {
        if (!selectedDetail?.tableId || selectedDetail.id !== id || !['confirmed', 'pending', 'arrived', 'waiting'].includes(selectedDetail.status) ||
            !permissions.can('reservations', PermissionAction.UPDATE) || update.isPending) return;

        setDetailError('');

        try {
            await update.mutateAsync({reservationId: id, data: {status: 'checked_in'}});
            setDetailId(null);
            setMessage({severity: 'success', text: 'Reservation checked in.'});
        } catch (error) {
            setDetailError(error instanceof Error ? error.message : 'Unable to check in this reservation.');
            setDetailErrorRevision((revision) => revision + 1);
        }
    }

    function openNew() {
        setRestoredDraft(undefined);
        setEditor('new');
    }

    function closeEditor() {
        setEditor(null);
        setRestoredDraft(undefined);

        if (returning) navigate(location.pathname + location.search, {replace: true, state: null});
    }

    function pickTable(draft: RestaurantEditorDraft, startsAt: string, endsAt: string) {
        if (!floor.data || !active.id || !active.organizationId || !editor) return;

        const reservation = editor === 'new' ? undefined : editor;
        const restaurantEditor = {reservation, draft};
        // Keep the draft in the previous history entry for the browser Back action.
        navigate(location.pathname + location.search, {replace: true, state: {restaurantEditor}});
        navigate(`/operations/reservations/floor/${floor.data.id}?date=${encodeURIComponent(draft.date)}`, {
            state: {restaurantAssignment: {...restaurantEditor, organizationId: active.organizationId,
                venueId: active.id, floorId: floor.data.id, startsAt, endsAt}},
        });
    }

    async function moveBooking(move: ScheduleMove) {
        setMessage(null);

        try {
            await update.mutateAsync({
                reservationId: move.id,
                data: {tableId: move.tableId, startsAt: new Date(move.startsAt).toISOString(), endsAt: new Date(move.endsAt).toISOString()},
            });
            setMessage({severity: 'success', text: 'Reservation updated.'});
        } catch (error) {
            setMessage({severity: 'error', text: error instanceof Error ? error.message : 'Unable to move reservation.'});
        }
    }

    const loading = active.isLoading || (Boolean(active.id) && (venueQuery.isLoading || floor.isLoading ||
        (Boolean(floor.data) && tableQuery.isLoading) || reservationsQuery.isLoading || guestQuery.isLoading));
    const failed = active.venuesError || venueQuery.isError || floor.isError || tableQuery.isError ||
        reservationsQuery.isError || guestQuery.isError;

    return (
        <PageShell>
            <PageHeader title='Reservation Schedule' helper='Manage daily restaurant reservations and table availability.'
                onBack={() => navigate('/operations/reservations')} onToggleDrawer={toggleDrawer} showDrawerOnMobile />
            {message?.severity === 'success' && <Container maxWidth='lg' sx={{pt: 2.5}}>
                <SuccessBanner message={message.text} onClose={() => setMessage(null)} />
            </Container>}
            <PageScrollArea withNavReserve={false} containerSx={{pt: {xs: 1, md: 2}}}>
                <Stack spacing={2}>
                    {loading ? <Box sx={{display: 'grid', placeItems: 'center', py: 8}}><CircularProgress /></Box> : failed ? (
                        <Alert severity='error' action={<Button color='inherit' onClick={() => {
                            active.refetchVenues();
                            void venueQuery.refetch();
                            void floor.refetch();
                            void tableQuery.refetch();
                            void guestQuery.refetch();
                            void reservationsQuery.refetch();
                        }}>Retry</Button>}>Unable to load the restaurant schedule.</Alert>
                    ) : !venue ? (
                        <Alert severity='info'>Select a venue to view its schedule.</Alert>
                    ) : (
                        <>
                            {isFallback && <Alert severity='warning' action={<Button component={Link} to='/venues' color='inherit'>Venues</Button>}>
                                Using the device timezone ({timeZone}). Set the venue timezone to keep booking times consistent across devices.
                            </Alert>}
                            <Box sx={{border: '1px solid', borderColor: 'borderPrimary', borderRadius: 2, bgcolor: 'backgroundSurface', overflow: 'hidden'}}>
                                <Stack spacing={1.5} sx={{p: {xs: 1.5, md: 2}}}>
                                    <ScheduleToolbar view={view} date={date} filters={filters} canCreate={canCreate}
                                        intervalMinutes={intervalMinutes} onInterval={setIntervalMinutes}
                                        onView={setView} onDate={selectDate} onShift={(direction) => selectDate(shiftSchedulePeriod(date, view, direction))}
                                        onToday={() => { setSelectedDate(null); setMessage(null); }} onFilters={setFilters} onCreate={openNew} />
                                    {message?.severity === 'error' && <ErrorBanner message={message.text} onClose={() => setMessage(null)} resetKey={message} />}
                                    {message?.severity === 'info' && <Alert severity='info' onClose={() => setMessage(null)}>{message.text}</Alert>}
                                    <Stack direction='row' sx={{alignItems: 'center', minWidth: 0}}>
                                        <Typography variant='h6' sx={{fontWeight: 700, flex: 1, minWidth: 0, fontSize: {xs: '1rem', sm: '1.25rem'}}}>
                                            {formatScheduleDate(date, {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'})}
                                        </Typography>
                                        <Box ref={searchPanel} id='scheduler-guest-search' aria-hidden={!searchOpen} inert={!searchOpen} sx={(theme) => ({
                                            width: searchOpen ? {xs: 'min(38vw, 180px)', sm: 260} : 0,
                                            opacity: searchOpen ? 1 : 0, flexShrink: 0, overflow: 'hidden',
                                            // Keep the floating label inside the animated clipping area.
                                            py: 1.5, my: -1.5,
                                            visibility: searchOpen ? 'visible' : 'hidden',
                                            transition: `${theme.transitions.create(['width', 'opacity'], {duration: theme.transitions.duration.short, easing: theme.transitions.easing.easeInOut})}, visibility 0s ${searchOpen ? '0ms' : `${theme.transitions.duration.short}ms`}`,
                                            '@media (prefers-reduced-motion: reduce)': {transition: 'none'},
                                        })}>
                                        <TextField inputRef={searchInput} fullWidth size='small' label='Search guest name' value={guestSearch}
                                            onKeyDown={(event) => { if (event.key === 'Escape') closeSearch(); }}
                                            onChange={(event) => setGuestSearch(event.target.value)} slotProps={{input: {
                                                endAdornment: guestSearch ? <InputAdornment position='end'><IconButton size='small' aria-label='Clear guest search'
                                                    onClick={() => setGuestSearch('')}><CloseRounded /></IconButton></InputAdornment> : undefined,
                                            }, htmlInput: {'aria-describedby': guestSearch.trim() ? 'guest-search-results' : undefined}}} />
                                        </Box>
                                        <Tooltip title={searchOpen ? 'Close guest search' : 'Search reservations'} arrow>
                                            <IconButton ref={searchButton} aria-label={searchOpen ? 'Close guest search' : 'Search reservations'}
                                                aria-expanded={searchOpen} aria-controls='scheduler-guest-search' sx={{ml: {xs: 0.5, sm: 1}}}
                                                onClick={() => { if (searchOpen) closeSearch(); else setSearchOpen(true); }}>
                                                <Box component='span' sx={(theme) => ({display: 'flex', transform: searchOpen ? 'rotate(90deg)' : 'rotate(0deg)',
                                                    transition: theme.transitions.create('transform', {duration: theme.transitions.duration.short, easing: theme.transitions.easing.easeInOut}),
                                                    '@media (prefers-reduced-motion: reduce)': {transition: 'none'},
                                                })}>{searchOpen ? <CloseRounded /> : <SearchRounded />}</Box>
                                            </IconButton>
                                        </Tooltip>
                                    </Stack>
                                    {searchOpen && guestSearch.trim() && <Box id='guest-search-results' role='status'
                                        sx={{position: 'absolute', width: 1, height: 1, p: 0, m: -1, overflow: 'hidden', clip: 'rect(0, 0, 0, 0)', whiteSpace: 'nowrap'}}>
                                            {matchedIds.size} matching reservations{unplaced.some((item) => matchedIds.has(item.id)) ? ' · Includes reservations awaiting assignment' : ''}
                                    </Box>}
                                    {view === 'day' ? (
                                        <>
                                            {!floor.data && <Alert severity='info' action={<Button component={Link} to='/floor-maps' color='inherit'>Floor maps</Button>}>
                                                Activate a floor map to display table columns.
                                            </Alert>}
                                            {windowRange && visibleTables.length > 0 && (
                                                <Box sx={{height: {xs: 440, md: 'clamp(380px, 55vh, 680px)'}, display: 'flex', minWidth: 0}}>
                                                    <ScheduleGrid tables={visibleTables} bookings={bookings} windowStart={windowRange.start}
                                                        windowEnd={windowRange.end} timeZone={timeZone}
                                                        now={date === serviceToday || date === today ? now : NaN} intervalMinutes={intervalMinutes}
                                                        matchedIds={matchedIds}
                                                        onEdit={setDetailId} onMove={(move) => { void moveBooking(move); }} />
                                                </Box>
                                            )}
                                            {unplaced.length > 0 && <ScheduleAssignmentPicker bookings={unplaced} matchedIds={matchedIds} onSelect={setDetailId} />}
                                            {legacy.length > 0 && <Alert severity='info'>
                                                Event reservations for this date have no recorded duration and cannot be placed on the timeline.
                                                {legacy.map((item) => <Typography key={item.id} variant='body2' sx={{borderLeft: matchedIds.has(item.id) ? '3px solid' : 'none', borderColor: 'error.main', pl: 1}}>
                                                    {guestDisplayName(guests.find((guest) => guest.id === item.guestId))} · {item.time} · {tables.find((table) => table.id === item.tableId)?.label ?? 'Other or unassigned table'}
                                                </Typography>)}
                                            </Alert>}
                                        </>
                                    ) : <SchedulePeriodOverview dates={dates} selectedDate={date} reservations={filtered} tables={tables} matchedDates={matchedDates}
                                        onSelect={(next) => { selectDate(next); setView('day'); }} />}
                                </Stack>
                            </Box>
                            <ScheduleSummary metrics={metrics} operatingStatus={getVenueOperatingStatus({...venue, timeZone}, new Date(now))}
                                floorId={floor.data?.id} date={date} />
                            {detail && <ReservationDetailModal open reservation={detail} onClose={() => { setDetailId(null); setDetailError(''); }}
                                canUpdateReservation={permissions.can('reservations', PermissionAction.UPDATE)}
                                hideFloorPlanAction={!selectedDetail || (selectedDetail.bookingType === 'service' && !floor.data) ||
                                    !ACTIVE_RESERVATION_STATUSES.includes(selectedDetail.status)}
                                onViewTable={assignedToActiveFloor ? viewAssignedTable : undefined}
                                onAssignTable={assignedToActiveFloor ? undefined : assignExisting}
                                onCheckIn={selectedDetail?.bookingType === 'service' && permissions.can('reservations', PermissionAction.UPDATE)
                                    ? (id) => { void checkIn(id); } : undefined}
                                isCheckInPending={update.isPending} errorMessage={detailError} onErrorClose={() => setDetailError('')}
                                errorRevision={detailErrorRevision} />}
                            {editor && (editor === 'new' ? canCreate : permissions.can('reservations', PermissionAction.UPDATE)) &&
                                active.id && active.organizationId && user?.uid && configuredZone && windowRange && (
                                <ScheduleReservationEditor key={editor === 'new' ? 'new' : editor.id}
                                    reservation={editor === 'new' ? undefined : editor} organizationId={active.organizationId} venueId={active.id}
                                    userId={user.uid} serviceDate={date} timeZone={timeZone}
                                    defaultTime={venue.serviceHours ? instantToVenueParts(new Date(windowRange.start).toISOString(), timeZone).time : '08:00'}
                                    floorMap={floor.data} canSelectTable={editor === 'new' ? canCreate : permissions.can('reservations', PermissionAction.UPDATE)}
                                    restoredDraft={restoredDraft} onPickTable={pickTable}
                                    tables={tables} guests={guests} operators={operators} onClose={closeEditor}
                                    onSaved={() => { closeEditor(); setMessage({severity: 'success', text: editor === 'new' ? 'Reservation created.' : 'Reservation updated.'}); }} />
                            )}
                        </>
                    )}
                </Stack>
            </PageScrollArea>
        </PageShell>
    );
}

export default RestaurantSchedulePage;
