import type {ReactNode} from 'react';
import {alpha, Box, Button, ButtonBase, Stack, Typography, useTheme} from '@mui/material';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import ArrowForward from '@mui/icons-material/ArrowForward';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import GridViewRounded from '@mui/icons-material/GridViewRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import RestaurantRounded from '@mui/icons-material/RestaurantRounded';
import TableRestaurantOutlined from '@mui/icons-material/TableRestaurantOutlined';
import type {SvgIconComponent} from '@mui/icons-material';
import {Link} from 'react-router-dom';

import StatusPill from '@modules/app/components/StatusPill';
import type {getScheduleMetrics} from '@modules/reservations/schedule/utils/scheduleData';
import type {getVenueOperatingStatus} from '@/utils/venue-time';
import type {FloorLevel} from '@/utils/floorLevels';
import {STATUS_DISABLED} from '@utils/mui/colorTokens';

interface ScheduleSummaryProps {
    metrics: ReturnType<typeof getScheduleMetrics>;
    operatingStatus: ReturnType<typeof getVenueOperatingStatus>;
    floorId?: string;
    eventFloorPath?: string;
    floorUnavailable?: boolean;
    date: string;
    level?: FloorLevel;
    /** Without these the two cards only show their numbers. */
    onShowGuests?: () => void;
    onShowReservations?: () => void;
}

interface SummaryCard {
    label: string;
    value: ReactNode;
    note?: string;
    Icon: SvgIconComponent;
    color: string;
    /** Makes the card a button. */
    onClick?: () => void;
}

const STATUS_LABELS = {open: 'Open', closing_soon: 'Closing soon', closed: 'Closed', unknown: 'Hours not set'};

function ScheduleSummary({metrics, operatingStatus, floorId, eventFloorPath, floorUnavailable, date, level, onShowGuests, onShowReservations}: ScheduleSummaryProps) {
    const floorPath = eventFloorPath ?? `/operations/reservations/floor${floorId ? `/${encodeURIComponent(floorId)}` : ''}?date=${encodeURIComponent(date)}${level ? `&level=${level}` : ''}`;
    const {palette} = useTheme();
    const statusColor = {
        open: palette.success.main, closing_soon: palette.warning.main, closed: STATUS_DISABLED, unknown: STATUS_DISABLED,
    }[operatingStatus];
    const cards: SummaryCard[] = [
        {label: 'Total Guests', value: metrics.guests, Icon: GroupsRounded, color: palette.primary.main, onClick: onShowGuests},
        {label: 'Reservations', value: metrics.reservations, Icon: RestaurantRounded, color: palette.secondary.main, onClick: onShowReservations},
        {
            label: 'Table Occupancy', value: `${metrics.occupancy}%`, Icon: TableRestaurantOutlined, color: palette.primary.main,
            note: `${metrics.seatedTables} of ${metrics.totalTables} seated`,
        },
        {
            label: 'Restaurant Status', value: <StatusPill label={STATUS_LABELS[operatingStatus]} color={statusColor} />,
            Icon: operatingStatus === 'open' ? CheckCircleOutlined : AccessTimeOutlined, color: statusColor,
        },
    ];

    return (
        <Box sx={{display: 'grid', gridTemplateColumns: {xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr)) minmax(0, 1.2fr)'}, gap: 1.5}}>
            {cards.map(({label, value, note, Icon, color, onClick}) => (
                <Stack key={label} direction='row' {...(onClick && {component: ButtonBase, onClick, 'aria-haspopup': 'dialog'})} sx={{
                    position: 'relative', justifyContent: 'flex-start', textAlign: 'left',
                    alignItems: 'center', gap: {xs: 1.25, sm: 2}, px: {xs: 1.5, sm: 2}, py: 1.5, minHeight: 88, minWidth: 0,
                    border: 1, borderColor: 'glassBorder', borderRadius: '16px', bgcolor: 'backgroundSurface',
                    ...(onClick && {
                        transition: 'border-color 200ms ease, background-color 200ms ease',
                        '&:hover, &:focus-visible': {borderColor: color, bgcolor: alpha(color, 0.08)},
                    }),
                }}>
                    <Icon sx={{fontSize: {xs: 26, sm: 32}, flexShrink: 0, color}} />
                    <Box sx={{minWidth: 0}}>
                        <Typography variant='body2' sx={{color: 'text.secondary'}}>{label}</Typography>
                        <Typography component='div' variant='h6' sx={{fontWeight: 700, lineHeight: 1.4}}>{value}</Typography>
                        {note && <Typography variant='caption' sx={{color: 'textMuted'}}>{note}</Typography>}
                    </Box>
                    {/* Beside the text there is no room on a phone, so there it moves to the corner. */}
                    {onClick && (
                        <Box aria-hidden sx={{
                            display: 'grid', placeItems: 'center', flexShrink: 0, borderRadius: '50%', color: 'text.secondary',
                            position: {xs: 'absolute', sm: 'static'}, top: 10, right: 10, ml: {sm: 'auto'},
                            width: {sm: 34}, height: {sm: 34}, border: {sm: 1}, borderColor: {sm: 'glassBorder'}, bgcolor: {sm: 'glassBackground'},
                            '@media (max-width: 359px)': {display: 'none'},
                        }}>
                            <ArrowForward sx={{fontSize: 18}} />
                        </Box>
                    )}
                </Stack>
            ))}
            <Button
                component={Link}
                to={floorPath}
                disabled={floorUnavailable}
                state={{fromRestaurantSchedule: true}}
                variant='outlined'
                startIcon={<GridViewRounded />}
                endIcon={<ArrowForward />}
                sx={{
                    gridColumn: {xs: '1 / -1', lg: 'auto'}, minHeight: {xs: 56, lg: 88}, px: 2.5, borderRadius: '16px', fontSize: 15, textTransform: 'none',
                    background: `linear-gradient(135deg, ${palette.backgroundSurface} 45%, ${alpha(palette.secondary.main, 0.28)})`,
                    '& .MuiButton-endIcon': {ml: 'auto'},
                }}
            >
                View Floor Plan
            </Button>
        </Box>
    );
}

export default ScheduleSummary;
