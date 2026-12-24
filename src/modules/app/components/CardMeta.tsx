import type {ReactNode} from 'react';
import {Stack, Typography} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';

interface CardMetaProps {
    Icon: SvgIconComponent;
    /** Break a long text over more lines instead of cutting it off. */
    wrap?: boolean;
    children: ReactNode;
}

/** Small icon with text, for the short lines of a list card and the cells of a table. */
function CardMeta({Icon, wrap = false, children}: CardMetaProps) {
    return (
        <Stack direction='row' spacing={0.75} sx={{display: wrap ? 'inline-flex' : 'flex', alignItems: 'center', minWidth: 0, color: 'text.secondary'}}>
            <Icon sx={{fontSize: 17, flexShrink: 0}} />
            <Typography component='div' variant='body2' noWrap={!wrap}>{children}</Typography>
        </Stack>
    );
}

export default CardMeta;
