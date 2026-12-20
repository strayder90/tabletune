import {useEffect, useMemo, useState} from 'react';
import {Alert, Box, Button, CircularProgress, Stack, Typography} from '@mui/material';
import {CalendarMonthOutlined} from '@mui/icons-material';
import {Link, useNavigate} from 'react-router-dom';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useVenue} from '@/hooks/venues.hooks';
import {useActiveFloorMap} from '@/hooks/floorMaps.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useScheduleReservations} from '@/hooks/reservations.hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {getVenueOperatingStatus, getVenueServiceDate} from '@/utils/venue-time';
import type {TableStatus} from '@/types/firestore';
import DashboardStatCard from '@modules/dashboard/components/DashboardStatCard';
import EventFloorPreview from '@modules/dashboard/components/EventFloorPreview';
import type {DashboardMetricCard} from '@modules/dashboard/types';
import {ACTIVE_RESERVATION_STATUSES} from '@modules/dashboard/utils/dashboardOverview';
import {DASHBOARD_POLL_INTERVAL_MS} from '@modules/dashboard/utils/dashboardOverview';

function RestaurantDashboard() {
    const navigate = useNavigate();
    const {id, organizationId} = useActiveVenue();
    const venue = useVenue(id);
    const floor = useActiveFloorMap(id, organizationId);
    const tables = useTablesByFloorMap(id, floor.data?.id, {refetchInterval: DASHBOARD_POLL_INTERVAL_MS});
    const {hasCapability, can} = usePermissionGate();
    const [now, setNow] = useState(Date.now);
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), DASHBOARD_POLL_INTERVAL_MS);

        return () => window.clearInterval(timer);
    }, []);

    let date = new Date(now).toISOString().slice(0, 10);

    if (venue.data?.timeZone) {
        try {
            date = getVenueServiceDate(venue.data, new Date(now));
        } catch {
            // Invalid or unavailable timezone falls back to the UTC calendar date.
        }
    }

    const reservations = useScheduleReservations(organizationId, id, date, date, {refetchInterval: DASHBOARD_POLL_INTERVAL_MS});
    const data = (reservations.data ?? []).filter((item) => item.bookingType === 'service');
    const active = data.filter((item) => ACTIVE_RESERVATION_STATUSES.includes(item.status));
    const statusMap = useMemo(() => {
        const result: Record<string, TableStatus> = {};

        for (const item of data) {
            if (!item.tableId || !ACTIVE_RESERVATION_STATUSES.includes(item.status)) continue;

            if (item.status === 'checked_in') result[item.tableId] = 'occupied';
            else if (!result[item.tableId]) result[item.tableId] = 'reserved';
        }

        return result;
    }, [data]);
    const floorTables = tables.data ?? [];
    const seated = floorTables.filter((table) => statusMap[table.id] === 'occupied').length;
    const metrics: DashboardMetricCard[] = [
        {id: 'reservations', label: 'Reservations', value: String(active.length), description: 'Active service bookings', tone: 'primary'},
        {id: 'guests', label: 'Expected Guests', value: String(active.reduce((sum, item) => sum + item.guestsCount, 0)), description: 'Active bookings', tone: 'gold'},
        {id: 'occupancy', label: 'Table Occupancy', value: floorTables.length ? `${Math.round(seated / floorTables.length * 100)}%` : '—', description: `${seated} physically seated`, tone: 'success'},
        {id: 'status', label: 'Venue Status', value: venue.data ? ({
            open: 'Open', closing_soon: 'Closing soon', closed: 'Closed', unknown: 'Hours not set',
        })[getVenueOperatingStatus(venue.data, new Date(now))] : '—', description: 'Service hours', tone: 'warning'},
    ];

    if (venue.isError || floor.isError || tables.isError || reservations.isError) {
        return <Alert severity='error'>Unable to load restaurant dashboard data.</Alert>;
    }

    if (venue.isLoading || floor.isLoading || (floor.data && tables.isLoading) || reservations.isLoading) {
        return <CircularProgress />;
    }

    return (
        <Stack spacing={2} data-testid='restaurant-dashboard'>
            <Stack direction='row' sx={{alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1}}>
                <Typography variant='h6'>Restaurant service</Typography>
                {can('reservations', 1) && <Button component={Link} to='/operations/reservations/schedule' startIcon={<CalendarMonthOutlined />}>Open schedule</Button>}
            </Stack>
            <Box sx={{display: 'grid', gridTemplateColumns: {xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))'}, gap: 2}}>
                {metrics.map((metric) => <DashboardStatCard key={metric.id} metric={metric} />)}
            </Box>
            {hasCapability('floorPreview.view') && floor.data && (
                <EventFloorPreview floorMap={floor.data} tables={floorTables} statusMap={statusMap}
                    onOpenFloor={() => navigate('/floor-maps')} />
            )}
        </Stack>
    );
}

export default RestaurantDashboard;
