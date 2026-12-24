import type {ReactNode} from 'react';
import {Avatar} from '@mui/material';

/** Round brand-coloured avatar for a person's initials or an icon. */
function GradientAvatar({children}: {children: ReactNode}) {
    return (
        <Avatar sx={{width: 56, height: 56, fontSize: '1.2rem', fontWeight: 700, color: 'common.white', background: ({palette}) => palette.gradientPrimary}}>
            {children}
        </Avatar>
    );
}

export default GradientAvatar;
