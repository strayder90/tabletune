import {Chip} from '@mui/material';

import {TAG_BG_COLORS, TAG_COLORS} from '@modules/reservations/types';

function ReservationTagChip({tag}: {tag: string}) {
    return (
        <Chip
            label={tag}
            size='small'
            sx={{
                height: 22,
                fontSize: '0.7rem',
                fontWeight: 600,
                textTransform: 'uppercase',
                color: TAG_COLORS[tag] ?? 'statusDisabled',
                bgcolor: TAG_BG_COLORS[tag] ?? 'glassBackground',
            }}
        />
    );
}

export default ReservationTagChip;
