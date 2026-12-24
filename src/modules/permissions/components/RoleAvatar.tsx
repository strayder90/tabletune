import {Box, useTheme} from '@mui/material';
import {alpha} from '@mui/material/styles';

import type {Role} from '@/types/firestore';
import {getRoleLook} from '@/modules/permissions/utils/roleLook';

/** Round icon in the colour of the role. */
function RoleAvatar({role, size}: {role: Role; size: number | {xs: number; sm: number}}) {
    const {accent, Icon} = getRoleLook(role, useTheme());

    return (
        <Box
            aria-hidden
            sx={{
                width: size, height: size, flexShrink: 0, display: 'grid', placeItems: 'center',
                borderRadius: '50%', border: 1, borderColor: alpha(accent, 0.7), color: 'common.white',
                background: `linear-gradient(145deg, ${alpha(accent, 0.7)}, ${alpha(accent, 0.35)})`,
                '& svg': {width: '54%', height: '54%'},
            }}
        >
            <Icon />
        </Box>
    );
}

export default RoleAvatar;
