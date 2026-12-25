import {Box, Stack, Typography} from '@mui/material';
import GroupRounded from '@mui/icons-material/GroupRounded';

import InfoTooltip from '@modules/app/components/InfoTooltip';
import type {EventDisplayData} from '@modules/events/types';

type EventGuestCountProps = Pick<EventDisplayData, 'guestsConfirmed' | 'guestsTotal' | 'guestsWaiting'>;

/** Checked-in guests out of all expected ones, with a breakdown behind the info icon. */
function EventGuestCount({guestsConfirmed, guestsTotal, guestsWaiting}: EventGuestCountProps) {
    const breakdown = [
        {label: 'Checked in', count: guestsConfirmed},
        {label: 'Booked, not here yet', count: guestsTotal - guestsConfirmed - guestsWaiting},
        {label: 'Wait list', count: guestsWaiting},
    ];

    return (
        <Stack direction='row' spacing={0.75} sx={{alignItems: 'center', color: 'text.secondary', whiteSpace: 'nowrap'}}>
            <GroupRounded sx={{fontSize: 22, mr: 0.5}} />
            <Typography sx={{fontWeight: 700, color: 'text.primary'}}>{guestsConfirmed}</Typography>
            <Typography variant='body2'>/ {guestsTotal}</Typography>
            <Typography variant='body2'>guests</Typography>
            {guestsTotal > 0 && (
                // Full-size touch target whose empty edges take no room in the row.
                <InfoTooltip label='About guests' sx={{width: 44, height: 44, m: '-8px -12px -8px -6px !important', color: 'textMuted'}}>
                    {breakdown.map(({label, count}) => (
                        <Box key={label} sx={{display: 'flex', justifyContent: 'space-between', gap: 2, lineHeight: 1.7}}>
                            <span>{label}:</span>
                            <strong>{count} {count === 1 ? 'guest' : 'guests'}</strong>
                        </Box>
                    ))}
                </InfoTooltip>
            )}
        </Stack>
    );
}

export default EventGuestCount;
