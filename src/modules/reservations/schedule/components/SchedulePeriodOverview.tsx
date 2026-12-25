import {alpha, Box, Button, Typography} from '@mui/material';

import type {Event, ScheduleReservation} from '@/types/firestore';
import {getScheduleMetrics, reservationDate} from '@modules/reservations/schedule/utils/scheduleData';
import {formatScheduleDate} from '@modules/reservations/schedule/utils/scheduleLayout';
import type {ScheduleTable} from '@modules/reservations/schedule/types';

interface SchedulePeriodOverviewProps {
    dates: string[];
    selectedDate: string;
    reservations: ScheduleReservation[];
    tables: ScheduleTable[];
    /** The event whose bookings are shown. */
    event?: Event | null;
    matchedDates?: ReadonlySet<string>;
    onSelect: (date: string) => void;
}

function SchedulePeriodOverview({dates, selectedDate, reservations, tables, event, matchedDates, onSelect}: SchedulePeriodOverviewProps) {
    return (
        <Box sx={{overflowX: 'auto', border: '1px solid', borderColor: (theme) => alpha(theme.palette.primary.main, 0.35), borderRadius: '16px'}}>
            <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(7, minmax(105px, 1fr))', minWidth: 735}}>
                {dates.slice(0, 7).map((date) => (
                    <Typography key={date} variant='body2' sx={{textAlign: 'center', py: 1.5, fontWeight: 700, color: 'text.secondary', bgcolor: 'backgroundSurfaceLight'}}>
                        {formatScheduleDate(date, {weekday: 'short'})}
                    </Typography>
                ))}
                {dates.map((date) => {
                    const metrics = getScheduleMetrics(reservations.filter((reservation) => reservationDate(reservation, event) === date), tables);

                    return (
                        <Button
                            key={date}
                            onClick={() => onSelect(date)}
                            aria-label={`Open ${date}, ${metrics.reservations} reservations`}
                            sx={{
                                display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'flex-start',
                                minHeight: 128, p: 1.5, borderTop: '1px solid', borderRight: '1px solid', borderColor: 'glassBorder',
                                borderRadius: 0, textTransform: 'none', color: date.slice(0, 7) === selectedDate.slice(0, 7) ? 'text.primary' : 'text.secondary',
                                bgcolor: (theme) => date === selectedDate ? alpha(theme.palette.primary.main, 0.16) : 'transparent',
                                boxShadow: (theme) => matchedDates?.has(date) ? `inset 0 0 0 2px ${theme.palette.error.main}` : 'none',
                            }}
                        >
                            <Typography variant='body1' sx={{fontWeight: 700}}>{formatScheduleDate(date, {day: 'numeric', month: 'short'})}</Typography>
                            <Typography variant='body2' sx={{fontWeight: 600, color: 'secondary.main'}}>{metrics.reservations} reservations</Typography>
                            <Typography variant='body2' sx={{fontWeight: 600, color: 'success.main'}}>{metrics.guests} guests</Typography>
                            <Typography variant='body2' sx={{fontWeight: 600, color: 'warning.main'}}>{metrics.seatedTables} seated</Typography>
                        </Button>
                    );
                })}
            </Box>
        </Box>
    );
}

export default SchedulePeriodOverview;
