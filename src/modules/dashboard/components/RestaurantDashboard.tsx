import {useMemo} from 'react';
import {AlertTitle, Box, CircularProgress, IconButton, Stack, Tooltip, Typography} from '@mui/material';
import {CalendarMonthOutlined} from '@mui/icons-material';
import {Link, useNavigate} from 'react-router-dom';

import AppBanner from '@modules/app/components/AppBanner';
import BannerLinkButton from '@modules/app/components/BannerLinkButton';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useVenue} from '@/hooks/venues.hooks';
import {useActiveFloorMap} from '@/hooks/floorMaps.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useScheduleReservations} from '@/hooks/reservations.hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import {useReservationMode} from '@/hooks/useReservationMode';
import {useEventHolds} from '@/hooks/useTableHolds';
import {getServiceBookingEnd} from '@/utils/operations';
import {getVenueOperatingStatus, getVenueServiceDate, resolveVenueTimeZone} from '@/utils/venue-time';
import type {TableStatus} from '@/types/firestore';
import DashboardStatCard from '@modules/dashboard/components/DashboardStatCard';
import EventFloorPreview from '@modules/dashboard/components/EventFloorPreview';
import type {DashboardMetricCard} from '@modules/dashboard/types';
import {ACTIVE_RESERVATION_STATUSES} from '@modules/dashboard/utils/dashboardOverview';
import {DASHBOARD_POLL_INTERVAL_MS} from '@modules/dashboard/utils/dashboardOverview';
import {deriveTableStatusMap} from '@modules/floorEditor/utils/tableUtils';

function RestaurantDashboard() {
    const navigate = useNavigate();
    const {id, organizationId} = useActiveVenue();
    const venue = useVenue(id);
    const floor = useActiveFloorMap(id, organizationId);
    const tables = useTablesByFloorMap(id, floor.data?.id, {refetchInterval: DASHBOARD_POLL_INTERVAL_MS});
    const {hasCapability, can} = usePermissionGate();
    const {activeEvent, now} = useReservationMode();
    const {bookings: eventBookings} = useEventHolds(activeEvent);

    const {timeZone} = resolveVenueTimeZone(venue.data?.timeZone);
    const date = venue.data ? getVenueServiceDate({...venue.data, timeZone}, new Date(now)) : new Date(now).toISOString().slice(0, 10);

    const reservations = useScheduleReservations(organizationId, id, date, date, {refetchInterval: DASHBOARD_POLL_INTERVAL_MS, context: {kind: 'service'}});
    const data = (reservations.data ?? []).filter((item) => item.bookingType === 'service');
    const active = data.filter((item) => ACTIVE_RESERVATION_STATUSES.includes(item.status));
    const statusMap: Record<string, TableStatus> = useMemo(
        () => deriveTableStatusMap([
            ...(reservations.data ?? []).filter((item) => item.bookingType === 'service' && item.serviceDate === date && getServiceBookingEnd(item) > now),
            ...eventBookings,
        ], true), [reservations.data, date, eventBookings, now]
    );
    const floorTables = tables.data ?? [];
    const seated = floorTables.filter((table) => statusMap[table.id] === 'occupied').length;
    const operatingStatus = venue.data ? getVenueOperatingStatus({...venue.data, timeZone}, new Date(now)) : 'unknown';
    const statusLabels = {open: 'Open', closing_soon: 'Closing soon', closed: 'Closed', unknown: 'Hours not set'};
    const statusColors = {open: 'success.main', closing_soon: 'warning.main', closed: 'error.main', unknown: undefined} as const;
    const metrics: DashboardMetricCard[] = [
        {id: 'reservations', label: 'Reservations', value: String(active.length), description: 'Active reservations', tone: 'primary'},
        {id: 'guests', label: 'Expected Guests', value: String(active.reduce((sum, item) => sum + item.guestsCount, 0)), description: 'Guest count', tone: 'gold'},
        {id: 'occupancy', label: 'Table Occupancy', value: floorTables.length ? `${Math.round(seated / floorTables.length * 100)}%` : '—', description: `${seated} physically seated`, tone: 'success'},
        {id: 'status', label: 'Venue Status', value: venue.data ? statusLabels[operatingStatus] : '—',
            valueColor: statusColors[operatingStatus], description: 'Service hours', tone: 'warning'},
    ];

    if (venue.isError || floor.isError || tables.isError || reservations.isError) {
        return <AppBanner severity='error'>Unable to load restaurant dashboard data.</AppBanner>;
    }

    if (venue.isLoading || floor.isLoading || (floor.data && tables.isLoading) || reservations.isLoading) {
        return <CircularProgress />;
    }

    return (
        <Stack spacing={2} data-testid='restaurant-dashboard'>
            <Stack direction='row' sx={{alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1}}>
                <Typography variant='h6'>Day to day</Typography>
                {can('schedule', PermissionAction.READ) && (
                    <Tooltip title='Open schedule' placement='top-end' arrow describeChild slotProps={{tooltip: {sx: {fontSize: '0.8rem'}}}}>
                        <IconButton component={Link} to='/operations/schedule' aria-label='Open schedule' sx={{color: 'common.white'}}>
                            <CalendarMonthOutlined />
                        </IconButton>
                    </Tooltip>
                )}
            </Stack>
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
            {hasCapability('floorPreview.view') && floor.data && (
                <EventFloorPreview floorMap={floor.data} tables={floorTables} statusMap={statusMap}
                    onOpenFloor={can('reservations', PermissionAction.READ) || can('schedule', PermissionAction.READ) ? (level) => navigate(`/operations/reservations/floor/${floor.data!.id}${level === 2 ? '?level=2' : ''}`) : undefined} />
            )}
        </Stack>
    );
}

export default RestaurantDashboard;
