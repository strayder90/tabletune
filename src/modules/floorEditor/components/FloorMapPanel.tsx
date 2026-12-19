import type {ReactNode} from 'react';
import {Alert, Box, Typography} from '@mui/material';
import TableBarOutlined from '@mui/icons-material/TableBarOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';

import LoadingSpinner from '@modules/app/components/LoadingSpinner';

export function FloorMapPanel({loading, hasFloorMap, children}: {
    loading: boolean;
    hasFloorMap: boolean;
    children: ReactNode;
}) {
    return (
        <Box sx={{flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0}}>
            {loading ? <LoadingSpinner /> : !hasFloorMap ? <NoFloorMap /> : children}
        </Box>
    );
}

export function NoFloorMap({description = "This event doesn't have a floor map yet.", compact = false}: {
    description?: string;
    compact?: boolean;
}) {
    return (
        <Box sx={{textAlign: 'center', py: 8, ...(!compact && {flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center'})}}>
            <TableBarOutlined sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4, mb: 1.5}} />
            <Typography variant='h6' sx={{color: 'text.primary', fontWeight: 600, mb: 0.5}}>No Floor Map Assigned</Typography>
            <Typography variant='body2' sx={{color: 'text.disabled', maxWidth: 360, mx: 'auto'}}>
                {description}
            </Typography>
        </Box>
    );
}

export function FloorMapNotice({message}: {message: string}) {
    return (
        <Alert severity='info' icon={<InfoOutlined />} sx={(theme) => ({
            position: 'absolute', top: 8, left: 0, right: 0, mx: 1, maxWidth: 'none', borderRadius: 2,
            backgroundColor: theme.palette.backgroundInput, border: `1px solid ${theme.palette.borderPrimary}`,
            '& .MuiAlert-message': {color: theme.palette.text.primary, fontSize: '0.8rem', textAlign: 'center', width: '100%'},
            '& .MuiAlert-icon': {color: theme.palette.primary.main},
        })}>
            {message}
        </Alert>
    );
}
