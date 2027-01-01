import {Box, Typography} from '@mui/material';
import {useTheme} from '@mui/material/styles';

import {ChartEmpty} from '@modules/analytics/components/ChartCard';
import type {AnalyticsBookingTypeDatum} from '@modules/analytics/types';

/** Of the 100 units around the ring: the space between two parts. */
const GAP = 1.5;

/** Planned and walk-in bookings as a ring. Drawn by hand, because the pie of the chart library is a download for two arcs. */
function BookingTypesChart({data}: {data: readonly AnalyticsBookingTypeDatum[]}) {
    const {palette} = useTheme();
    const total = data.reduce((sum, {count}) => sum + count, 0);
    const colors = {planned: palette.primary.main, walkIn: palette.beige.main};
    const shown = data.filter(({count}) => count > 0);
    const gap = shown.length > 1 ? GAP : 0;

    if (total === 0) return <ChartEmpty />;

    const arcs = shown.map(({key, count}, index) => ({
        key,
        length: Math.max(count / total * 100 - gap, 0.5),
        start: shown.slice(0, index).reduce((sum, part) => sum + part.count, 0) / total * 100,
    }));

    return (
        <Box sx={{display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: {xs: 2, sm: 5}, py: 2}}>
            <Box sx={{position: 'relative', width: 200, height: 200}}>
                <svg viewBox='0 0 120 120' width='100%' height='100%' role='img'
                    aria-label={`Booking types: ${data.map(({label, count}) => `${label} ${count}`).join(', ')}`}>
                    {arcs.map(({key, length, start}) => (
                        <circle key={key} cx={60} cy={60} r={50} fill='none' stroke={colors[key]} strokeWidth={14} pathLength={100}
                            strokeDasharray={`${length} ${100 - length}`} strokeDashoffset={-start} transform='rotate(-90 60 60)' />
                    ))}
                </svg>
                <Box sx={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
                    <Typography sx={{color: 'text.primary', fontWeight: 700, fontSize: 30, lineHeight: 1.1}}>{total}</Typography>
                    <Typography variant='caption' sx={{color: 'text.secondary'}}>{total === 1 ? 'reservation' : 'reservations'}</Typography>
                </Box>
            </Box>
            <Box component='ul' sx={{listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 180}}>
                {data.map(({key, label, count, share}) => (
                    <Box component='li' key={key} sx={{display: 'flex', alignItems: 'center', gap: 1}}>
                        <Box sx={{width: 12, height: 12, borderRadius: '3px', flexShrink: 0, bgcolor: colors[key]}} />
                        <Typography variant='body2' sx={{color: 'text.secondary', flex: 1}}>{label}</Typography>
                        <Typography variant='body2' sx={{color: 'text.primary', fontWeight: 700}}>{count}</Typography>
                        <Typography variant='body2' sx={{color: 'text.secondary', width: 56, textAlign: 'right'}}>{share.toFixed(1)}%</Typography>
                    </Box>
                ))}
            </Box>
        </Box>
    );
}

export default BookingTypesChart;
