import {Box, Button, Typography} from '@mui/material';

import type {ScheduleReservation} from '@/types/firestore';
import {getScheduleMetrics, reservationDate} from '@modules/reservations/schedule/utils/scheduleData';
import {formatScheduleDate} from '@modules/reservations/schedule/utils/scheduleLayout';
import type {ScheduleTable} from '@modules/reservations/schedule/types';

interface SchedulePeriodOverviewProps {
    dates: string[];
    selectedDate: string;
    reservations: ScheduleReservation[];
    tables: ScheduleTable[];
    onSelect: (date: string) => void;
}

function SchedulePeriodOverview({dates, selectedDate, reservations, tables, onSelect}: SchedulePeriodOverviewProps) {
    return (
        <Box sx={{overflowX: 'auto', border: '1px solid', borderColor: 'borderPrimary', borderRadius: 2}}>
            <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(7, minmax(105px, 1fr))', minWidth: 735}}>
                {dates.slice(0, 7).map((date) => (
                    <Typography key={date} variant='caption' sx={{textAlign: 'center', py: 1, color: 'text.secondary', bgcolor: 'backgroundSurfaceLight'}}>
                        {formatScheduleDate(date, {weekday: 'short'})}
                    </Typography>
                ))}
                {dates.map((date) => {
                    const metrics = getScheduleMetrics(reservations.filter((reservation) => reservationDate(reservation) === date), tables);

                    return (
                        <Button
                            key={date}
                            onClick={() => onSelect(date)}
                            aria-label={`Open ${date}, ${metrics.reservations} reservations`}
                            sx={{
                                display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'flex-start',
                                minHeight: 112, p: 1.5, borderTop: '1px solid', borderRight: '1px solid', borderColor: 'borderPrimary',
                                borderRadius: 0, textTransform: 'none', color: date.slice(0, 7) === selectedDate.slice(0, 7) ? 'text.primary' : 'text.secondary',
                                bgcolor: date === selectedDate ? 'backgroundSurfaceLight' : 'backgroundSurface',
                            }}
                        >
                            <Typography variant='body2' sx={{fontWeight: 700}}>{formatScheduleDate(date, {day: 'numeric', month: 'short'})}</Typography>
                            <Typography variant='caption'>{metrics.reservations} reservations</Typography>
                            <Typography variant='caption' color='text.secondary'>{metrics.guests} guests</Typography>
                            <Typography variant='caption' color='text.secondary'>{metrics.seatedTables} seated</Typography>
                        </Button>
                    );
                })}
            </Box>
        </Box>
    );
}

export default SchedulePeriodOverview;
