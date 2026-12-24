import {Box, Stack, Typography} from '@mui/material';

import type {StaffStatus} from '@modules/staff/types';
import {STATUS_STYLE} from '@modules/staff/styles/staffColors';

function StaffStatusPill({status}: {status: StaffStatus}) {
    const {bg, dot, label, text} = STATUS_STYLE[status];

    return (
        <Stack direction='row' spacing={1} sx={{alignItems: 'center', px: 1.5, py: 0.5, borderRadius: '999px', bgcolor: bg, color: text}}>
            <Box sx={{width: 8, height: 8, borderRadius: '50%', bgcolor: dot}} />
            <Typography variant='caption' sx={{fontWeight: 700, textTransform: 'uppercase', color: 'inherit'}}>{label}</Typography>
        </Stack>
    );
}

export default StaffStatusPill;
