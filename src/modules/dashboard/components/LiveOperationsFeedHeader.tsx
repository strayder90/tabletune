import React from 'react';
import {Stack, Typography} from '@mui/material';

import type {LiveOperationsFeedHeaderProps} from '@modules/dashboard/types';

function LiveOperationsFeedHeader({title, description}: LiveOperationsFeedHeaderProps): React.JSX.Element {
    return (
        <Stack spacing={0.2} sx={{minWidth: 0, textAlign: 'center'}}>
            <Typography variant='h5' sx={{color: 'text.primary', fontWeight: 700}}>
                {title}
            </Typography>
            <Typography variant='body2' sx={{color: 'text.secondary'}}>
                {description}
            </Typography>
        </Stack>
    );
}

export default LiveOperationsFeedHeader;
