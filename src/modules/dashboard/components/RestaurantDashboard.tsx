import {useMemo} from 'react';
import {AlertTitle, Box, Stack} from '@mui/material';
import {useNavigate} from 'react-router-dom';

import AppBanner from '@modules/app/components/AppBanner';
import BannerLinkButton from '@modules/app/components/BannerLinkButton';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useVenue} from '@/hooks/venues.hooks';
import {useActiveFloorMap} from '@/hooks/floorMaps.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useScheduleReservations} from '@/hooks/reservations.hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import {useBookingGuests} from '@/hooks/guests.hooks';
import {useReservationMode} from '@/hooks/useReservationMode';
import {useEventHolds, useServiceHolds} from '@/hooks/useTableHolds';
import {joinQueries} from '@/utils/react-query/joinQueries';
import {addLocalDays, getCurrentWorkDate, getVenueOperatingStatus, resolveVenueTimeZone} from '@/utils/venue-time';
import type {TableStatus} from '@/types/firestore';
import DashboardStatCard from '@modules/dashboard/components/DashboardStatCard';
import EventFloorPreview from '@modules/dashboard/components/lazyFloorPreview';
import type {DashboardMetricCard} from '@modules/dashboard/types';
import {ACTIVE_RESERVATION_STATUSES} from '@modules/dashboard/utils/dashboardOverview';
import {deriveTableStatusMap} from '@modules/floorEditor/utils/tableUtils';
import {toAppError} from '@utils/errors/appError';
import ErrorBanner from '@modules/app/components/ErrorBanner';

interface RestaurantDashboardProps {
    /** True while the page cannot say yet whether it is about an event. The data already loads, so that nobody waits for one after the other. */
    isUndecided?: boolean;
}

function RestaurantDashboard({isUndecided = false}: RestaurantDashboardProps) {
    const navigate = useNavigate();
    const {id, organizationId} = useActiveVenue();
    const venue = useVenue(id);
    const floor = useActiveFloorMap(id, organizationId);
    const tables = useTablesByFloorMap(id, floor.data?.id);
    const {hasCapability, can} = usePermissionGate();
    const mode = useReservationMode();
    const {tableEvent, now} = mode;
    const eventHolds = useEventHolds(tableEvent);
    const {bookings: eventBookings} = eventHolds;
    // Without tonight's event and its guests nobody can say which tables are free. The bookings of the restaurant are right all the same.
    const isFloorUnknown = mode.error || eventHolds.isError;

    const {timeZone} = resolveVenueTimeZone(venue.data?.timeZone);
    const date = getCurrentWorkDate(venue.data, now);

    // Guests from the evening before can still sit at their table.
    const reservations = useScheduleReservations(organizationId, id, addLocalDays(date, -1), date, {context: {kind: 'service'}});
    const data = (reservations.data ?? []).filter((item) => item.bookingType === 'service' && item.serviceDate === date);
    const keptNow = useServiceHolds(reservations.data);
    const active = data.filter((item) => ACTIVE_RESERVATION_STATUSES.includes(item.status));
    const statusMap: Record<string, TableStatus> = useMemo(
        () => deriveTableStatusMap([...keptNow, ...eventBookings], true), [keptNow, eventBookings]
    );
    const bookings = [...keptNow, ...eventBookings];
    const canViewReservations = can('reservations', PermissionAction.READ) || can('schedule', PermissionAction.READ);
    const guests = useBookingGuests(canViewReservations && hasCapability('floorPreview.view') ? organizationId : null, keptNow, eventBookings);
    const floorTables = tables.data ?? [];
    const seated = floorTables.filter((table) => statusMap[table.id] === 'occupied').length;
    const operatingStatus = venue.data ? getVenueOperatingStatus({...venue.data, timeZone}, new Date(now)) : 'unknown';
    const statusLabels = {open: 'Open', closing_soon: 'Closing soon', closed: 'Closed', unknown: 'Hours not set'};
    const statusColors = {open: 'success.main', closing_soon: 'warning.main', closed: 'error.main', unknown: undefined} as const;
    const metrics: DashboardMetricCard[] = [
        {id: 'reservations', label: 'Reservations', value: String(active.length), description: 'Active reservations', tone: 'primary'},
        {id: 'guests', label: 'Expected Guests', value: String(active.reduce((sum, item) => sum + item.guestsCount, 0)), description: 'Guest count', tone: 'gold'},
        {id: 'occupancy', label: 'Table Occupancy', tone: 'success',
            value: floorTables.length && !isFloorUnknown ? `${Math.round(seated / floorTables.length * 100)}%` : '—',
            description: isFloorUnknown ? 'Not known right now' : `${seated} physically seated`},
        {id: 'status', label: 'Venue Status', value: venue.data ? statusLabels[operatingStatus] : '—',
            valueColor: statusColors[operatingStatus], description: 'Service hours', tone: 'warning'},
    ];

    if (isUndecided) return <LoadingSpinner />;

    const own = joinQueries([venue, floor, tables, reservations]);

    function retry() {
        own.refetch();

        if (mode.error) mode.retry();
        else if (eventHolds.isError) eventHolds.refetch();
    }

    const retryAction = {label: 'Retry', onClick: retry};
    const failure = toAppError(mode.error ? mode.failure : eventHolds.error, 'load-dashboard');
    // Trying again changes nothing for somebody who lost the permission, so they read what does.
    const floorFailure = failure.category === 'permission' ? failure
        : {...failure, message: 'Tonight’s event could not be loaded, so nobody can say which tables are free.'};

    if (own.isError) return <ErrorBanner error={toAppError(own.error, 'load-dashboard')} action={retryAction} />;

    if (own.isLoading || eventHolds.isLoading) return <LoadingSpinner />;

    return (
        <Stack spacing={2} data-testid='restaurant-dashboard'>
            {isFloorUnknown && (
                <ErrorBanner
                    error={{...floorFailure, title: 'The floor is not up to date'}}
                    action={retryAction}
                />
            )}
            {floor.data === null ? (
                <AppBanner severity='info' action={<BannerLinkButton to='/floor-maps' resource='floors'>Floors</BannerLinkButton>}>
                    <AlertTitle>No active floor</AlertTitle>
                    Activate a floor to see today&#39;s operations here.
                </AppBanner>
            ) : (
                <Box sx={{display: 'grid', gridTemplateColumns: {xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))'}, gap: 2}}>
                    {metrics.map((metric) => <DashboardStatCard key={metric.id} metric={metric} />)}
                </Box>
            )}
            {hasCapability('floorPreview.view') && floor.data && !isFloorUnknown && (
                <EventFloorPreview floorMap={floor.data} tables={floorTables} statusMap={statusMap}
                    bookings={bookings} guests={canViewReservations ? guests.data ?? [] : undefined}
                    onOpenFloor={canViewReservations ? (level) => navigate(`/operations/reservations/floor/${floor.data!.id}${level === 2 ? '?level=2' : ''}`) : undefined} />
            )}
        </Stack>
    );
}

export default RestaurantDashboard;
