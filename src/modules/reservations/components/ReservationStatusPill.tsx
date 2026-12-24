import {Box, Stack, Typography} from '@mui/material';
import {alpha} from '@mui/material/styles';

import {reservationStatusStyle} from '@modules/reservations/types';

interface ReservationStatusPillProps {
    status: string;
    bookingType?: 'event' | 'service';
}

function ReservationStatusPill({status, bookingType}: ReservationStatusPillProps) {
    const {bg, dot, label} = reservationStatusStyle(status, bookingType);

    return (
        <Stack direction='row' spacing={1} sx={{
            alignItems: 'center', px: 1.25, py: 0.25, borderRadius: '999px', bgcolor: bg, color: dot, border: `1px solid ${alpha(dot, 0.35)}`,
        }}>
            <Box sx={{width: 8, height: 8, borderRadius: '50%', bgcolor: dot}} />
            <Typography variant='caption' sx={{fontWeight: 700, textTransform: 'uppercase', color: 'inherit'}}>{label}</Typography>
        </Stack>
    );
}

export default ReservationStatusPill;
