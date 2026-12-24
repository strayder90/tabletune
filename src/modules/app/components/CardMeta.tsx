import type {ReactNode} from 'react';
import {Stack, Typography} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';

interface CardMetaProps {
    Icon: SvgIconComponent;
    children: ReactNode;
}

/** Small icon with text, for the short lines of a list card. */
function CardMeta({Icon, children}: CardMetaProps) {
    return (
        <Stack direction='row' spacing={0.75} sx={{alignItems: 'center', minWidth: 0, color: 'text.secondary'}}>
            <Icon sx={{fontSize: 17, flexShrink: 0}} />
            <Typography variant='body2' noWrap>{children}</Typography>
        </Stack>
    );
}

export default CardMeta;
