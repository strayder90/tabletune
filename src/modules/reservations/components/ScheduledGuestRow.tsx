import {Box, Typography} from '@mui/material';

import type {ScheduledReservationOption} from '@modules/reservations/utils/scheduledReservationOption';

/** Somebody who can be given a table, in the list of booked guests. */
function ScheduledGuestRow({option}: {option: ScheduledReservationOption}) {
    return (
        <Box sx={{minWidth: 0, py: 0.25, color: 'text.primary'}}>
            <Typography variant='body1' noWrap sx={{fontWeight: 700}}>{option.name}</Typography>
            <Typography variant='body2' sx={{color: 'text.secondary'}}>{option.details}</Typography>
        </Box>
    );
}

export default ScheduledGuestRow;
