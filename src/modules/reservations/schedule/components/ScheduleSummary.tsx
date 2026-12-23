import {Box, Button, CircularProgress, Stack, Typography} from '@mui/material';
import {AccessTimeOutlined, ArrowForward, GroupsOutlined, RestaurantOutlined, TableRestaurantOutlined} from '@mui/icons-material';
import {Link} from 'react-router-dom';

import type {getScheduleMetrics} from '@modules/reservations/schedule/utils/scheduleData';
import type {getVenueOperatingStatus} from '@/utils/venue-time';
import type {FloorLevel} from '@/utils/floorLevels';

interface ScheduleSummaryProps {
    metrics: ReturnType<typeof getScheduleMetrics>;
    operatingStatus: ReturnType<typeof getVenueOperatingStatus>;
    floorId?: string;
    eventFloorPath?: string;
    floorUnavailable?: boolean;
    date: string;
    level?: FloorLevel;
}

const STATUS_LABELS = {open: 'Open', closing_soon: 'Closing soon', closed: 'Closed', unknown: 'Hours not set'};

function ScheduleSummary({metrics, operatingStatus, floorId, eventFloorPath, floorUnavailable, date, level}: ScheduleSummaryProps) {
    const floorPath = eventFloorPath ?? `/operations/reservations/floor${floorId ? `/${encodeURIComponent(floorId)}` : ''}?date=${encodeURIComponent(date)}${level ? `&level=${level}` : ''}`;
    const cards = [
        {label: 'Total Guests', value: metrics.guests, icon: <GroupsOutlined />, color: 'primary.main'},
        {label: 'Reservations', value: metrics.reservations, icon: <RestaurantOutlined />, color: 'secondary.main'},
        {label: 'Table occupancy', value: `${metrics.occupancy}%`, icon: <TableRestaurantOutlined />},
        {label: 'Restaurant Status', value: STATUS_LABELS[operatingStatus], icon: <AccessTimeOutlined />,
            color: operatingStatus === 'open' ? 'success.main' : operatingStatus === 'closing_soon' ? 'warning.main' : 'text.secondary'},
    ];

    return (
        <Box sx={{display: 'grid', gridTemplateColumns: {xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr)) minmax(0, 1.2fr)'}, gap: 1}}>
            {cards.map(({label, value, icon, color}) => (
                <Stack key={label} direction='row' spacing={1.5} sx={{alignItems: 'center', p: {xs: 1, sm: 1.5}, minWidth: 0, border: '1px solid', borderColor: 'borderPrimary', borderRadius: 2, bgcolor: 'backgroundSurfaceLight'}}>
                    {label === 'Table occupancy' ? (
                        <CircularProgress variant='determinate' value={metrics.occupancy} size={36} />
                    ) : (
                        <Box sx={{color, display: 'flex'}}>{icon}</Box>
                    )}
                    <Box sx={{minWidth: 0}}>
                        <Typography variant='caption' color='text.secondary'>{label}</Typography>
                        <Typography variant='h6' sx={{fontWeight: 700, lineHeight: 1.3}}>{value}</Typography>
                        {label === 'Table occupancy' && (
                            <Typography variant='caption' color='text.secondary'>{metrics.seatedTables} of {metrics.totalTables} seated</Typography>
                        )}
                    </Box>
                </Stack>
            ))}
            <Button component={Link} to={floorPath} disabled={floorUnavailable} state={{fromRestaurantSchedule: true}} variant='outlined' endIcon={<ArrowForward />} sx={{borderRadius: 2, minHeight: 64, bgcolor: 'backgroundSurfaceLight', justifyContent: 'space-between', textTransform: 'none'}}>
                <Stack direction='row' spacing={1} sx={{alignItems: 'center'}}>
                    <Box aria-hidden sx={{display: 'grid', gridTemplateColumns: 'repeat(2, 9px)', gap: '3px'}}>
                        {[0, 1, 2, 3].map((item) => <Box key={item} sx={{width: 9, height: 9, border: '1px solid', borderColor: 'primary.main', borderRadius: 0.5}} />)}
                    </Box>
                    <Typography variant='body2'>View Floor Plan</Typography>
                </Stack>
            </Button>
        </Box>
    );
}

export default ScheduleSummary;
