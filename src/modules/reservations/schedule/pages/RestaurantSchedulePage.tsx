import {useEffect, useMemo, useState} from 'react';
import {Alert, Box, Button, CircularProgress, Stack, Typography} from '@mui/material';
import {Link, useNavigate} from 'react-router-dom';

import PageHeader from '@modules/app/components/PageHeader';
import PageShell from '@modules/app/components/PageShell';
import PageScrollArea from '@modules/app/components/PageScrollArea';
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
import {getVenueOperatingStatus, getVenueServiceDate, getVenueToday, instantToVenueParts} from '@/utils/venue-time';
import type {ServiceReservation} from '@/types/firestore';
import ScheduleToolbar from '@modules/reservations/schedule/components/ScheduleToolbar';
import type {ScheduleFilters} from '@modules/reservations/schedule/components/ScheduleToolbar';
import ScheduleGrid from '@modules/reservations/schedule/components/ScheduleGrid';
import ScheduleSummary from '@modules/reservations/schedule/components/ScheduleSummary';
import SchedulePeriodOverview from '@modules/reservations/schedule/components/SchedulePeriodOverview';
import ScheduleReservationEditor from '@modules/reservations/schedule/components/ScheduleReservationEditor';
import type {ScheduleMove} from '@modules/reservations/schedule/types';
import {getScheduleBookings, getScheduleMetrics, getScheduleWindow, guestDisplayName, reservationDate} from '@modules/reservations/schedule/utils/scheduleData';
import {formatScheduleDate, formatScheduleTime, schedulePeriodDates, shiftSchedulePeriod} from '@modules/reservations/schedule/utils/scheduleLayout';
import type {ScheduleView} from '@modules/reservations/schedule/utils/scheduleLayout';

function validTimeZone(zone: string | undefined): zone is string {
    if (!zone) return false;

    try {
        new Intl.DateTimeFormat('en', {timeZone: zone}).format();

        return true;
    } catch {
        return false;
    }
}

function RestaurantSchedulePage() {
    const navigate = useNavigate();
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
    const [selectedDate, setSelectedDate] = useState<string | null>(null);
    const [view, setView] = useState<ScheduleView>('day');
    const [intervalMinutes, setIntervalMinutes] = useState(30);
    const [filters, setFilters] = useState<ScheduleFilters>({status: 'all', tableId: ''});
    const [editor, setEditor] = useState<ServiceReservation | 'new' | null>(null);
    const [message, setMessage] = useState<{severity: 'success' | 'error' | 'info'; text: string} | null>(null);

    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 60_000);

        return () => window.clearInterval(timer);
    }, []);

    const configuredZone = validTimeZone(venue?.timeZone);
    const timeZone = configuredZone ? venue!.timeZone! : 'UTC';
    const today = getVenueToday(timeZone, new Date(now));
    const serviceToday = useMemo(
        () => configuredZone && venue ? getVenueServiceDate(venue, new Date(now)) : today,
        [configuredZone, venue, now, today]
    );
    const date = selectedDate ?? serviceToday;
    const dates = useMemo(() => schedulePeriodDates(date, view), [date, view]);
    const reservationsQuery = useScheduleReservations(active.organizationId, active.id, dates[0]!, dates[dates.length - 1]!, {refetchInterval: 30_000});
    const reservations = reservationsQuery.data ?? [];
    const tables = tableQuery.data ?? [];
    const guests = guestQuery.data ?? [];
    const filtered = reservations.filter((item) =>
        (filters.status === 'all' || item.status === filters.status) && (!filters.tableId || item.tableId === filters.tableId)
    );
    const day = filtered.filter((item) => reservationDate(item) === date);
    const bookings = getScheduleBookings(day, guests, configuredZone && permissions.can('reservations', PermissionAction.UPDATE));
    const visibleTables = filters.tableId ? tables.filter((table) => table.id === filters.tableId) : tables;
    const tableIds = new Set(visibleTables.map((table) => table.id));
    const unplaced = bookings.filter((booking) => !booking.tableId || !tableIds.has(booking.tableId));
    const legacy = day.filter((item) => item.bookingType !== 'service');
    const windowRange = venue ? getScheduleWindow(venue, date, day, timeZone) : null;
    const metrics = getScheduleMetrics(reservations.filter((item) => reservationDate(item) === date), tables);
    const canCreate = configuredZone && Boolean(active.id && active.organizationId && user?.uid) &&
        permissions.can('reservations', PermissionAction.CREATE);
    const operators = [...new Map([...(users.data ?? []), ...(owner.data ? [owner.data] : [])]
        .filter((person) => person.id === active.ownerId || person.id === user?.uid || person.venueIds?.includes(active.id ?? ''))
        .map((person) => [person.id, {id: person.id, label: `${person.firstName} ${person.lastName}`.trim() || person.email}])).values()];

    function selectDate(next: string) {
        setSelectedDate(next);
        setMessage(null);
    }

    function editBooking(id: string) {
        const reservation = reservations.find((item) => item.id === id);

        if (reservation?.bookingType === 'service' && configuredZone &&
            permissions.can('reservations', PermissionAction.UPDATE) && reservation.status !== 'completed') {
            setEditor(reservation);
        } else {
            setMessage({severity: 'info', text: 'This reservation cannot be edited in the restaurant schedule.'});
        }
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
                            {!configuredZone && <Alert severity='warning' action={<Button component={Link} to='/venues' color='inherit'>Venues</Button>}>
                                Set the venue timezone to create or edit reservations. Dates are currently shown in UTC.
                            </Alert>}
                            <Box sx={{border: '1px solid', borderColor: 'borderPrimary', borderRadius: 2, bgcolor: 'backgroundSurface', overflow: 'hidden'}}>
                                <Stack spacing={1.5} sx={{p: {xs: 1.5, md: 2}}}>
                                    <ScheduleToolbar view={view} date={date} tables={tables} filters={filters} canCreate={canCreate}
                                        intervalMinutes={intervalMinutes} onInterval={setIntervalMinutes}
                                        onView={setView} onDate={selectDate} onShift={(direction) => selectDate(shiftSchedulePeriod(date, view, direction))}
                                        onToday={() => { setSelectedDate(null); setMessage(null); }} onFilters={setFilters} onCreate={() => setEditor('new')} />
                                    {message && <Alert severity={message.severity} onClose={() => setMessage(null)}>{message.text}</Alert>}
                                    {view === 'day' ? (
                                        <>
                                            <Typography variant='h6' sx={{fontWeight: 700}}>
                                                {formatScheduleDate(date, {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'})}
                                            </Typography>
                                            {!floor.data && <Alert severity='info' action={<Button component={Link} to='/floor-maps' color='inherit'>Floor maps</Button>}>
                                                Activate a floor map to display table columns.
                                            </Alert>}
                                            {windowRange && visibleTables.length > 0 && (
                                                <Box sx={{height: {xs: 440, md: 'clamp(380px, 55vh, 680px)'}, display: 'flex', minWidth: 0}}>
                                                    <ScheduleGrid tables={visibleTables} bookings={bookings} windowStart={windowRange.start}
                                                        windowEnd={windowRange.end} timeZone={timeZone}
                                                        now={date === serviceToday || date === today ? now : NaN} intervalMinutes={intervalMinutes}
                                                        onEdit={editBooking} onMove={(move) => { void moveBooking(move); }} />
                                                </Box>
                                            )}
                                            {unplaced.length > 0 && <Stack spacing={1} sx={{maxHeight: 140, overflow: 'auto'}}>
                                                <Typography variant='h6'>Unassigned or other floor</Typography>
                                                {unplaced.map((booking) => <Button key={booking.id} variant='outlined' onClick={() => editBooking(booking.id)} sx={{justifyContent: 'flex-start'}}>
                                                    {booking.guestName} · {booking.guestsCount} guests · {formatScheduleTime(booking.startsAt, timeZone)}
                                                </Button>)}
                                            </Stack>}
                                            {legacy.length > 0 && <Alert severity='info'>
                                                Event reservations for this date have no recorded duration and cannot be placed on the timeline.
                                                {legacy.map((item) => <Typography key={item.id} variant='body2'>
                                                    {guestDisplayName(guests.find((guest) => guest.id === item.guestId))} · {item.time} · {tables.find((table) => table.id === item.tableId)?.label ?? 'Other or unassigned table'}
                                                </Typography>)}
                                            </Alert>}
                                        </>
                                    ) : <SchedulePeriodOverview dates={dates} selectedDate={date} reservations={filtered} tables={tables}
                                        onSelect={(next) => { selectDate(next); setView('day'); }} />}
                                </Stack>
                            </Box>
                            <ScheduleSummary metrics={metrics} operatingStatus={getVenueOperatingStatus(venue, new Date(now))} />
                            {editor && active.id && active.organizationId && user?.uid && configuredZone && windowRange && (
                                <ScheduleReservationEditor key={editor === 'new' ? 'new' : editor.id}
                                    reservation={editor === 'new' ? undefined : editor} organizationId={active.organizationId} venueId={active.id}
                                    userId={user.uid} serviceDate={date} timeZone={timeZone}
                                    defaultTime={venue.serviceHours ? instantToVenueParts(new Date(windowRange.start).toISOString(), timeZone).time : '12:00'}
                                    tables={tables} guests={guests} operators={operators} onClose={() => setEditor(null)} />
                            )}
                        </>
                    )}
                </Stack>
            </PageScrollArea>
        </PageShell>
    );
}

export default RestaurantSchedulePage;
