import type {ReactNode} from 'react';
import {Box, Typography} from '@mui/material';

function EmptyListMessage({icon, title, description}: {icon: ReactNode; title: string; description: ReactNode}) {
    return (
        <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, textAlign: 'center'}}>
            {icon}
            <Typography sx={{fontSize: '18px', fontWeight: 600, color: 'text.secondary'}}>{title}</Typography>
            <Typography sx={{fontSize: '14px', color: 'textMuted', textAlign: 'center', maxWidth: '320px'}}>
                {description}
            </Typography>
        </Box>
    );
}

export default EmptyListMessage;
