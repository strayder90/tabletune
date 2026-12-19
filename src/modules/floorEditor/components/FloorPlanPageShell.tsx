import type {ReactNode} from 'react';
import {Box} from '@mui/material';

import {NAV_CONTENT_HEIGHT_XS} from '@utils/layout/constants';

function FloorPlanPageShell({children, footer}: {children: ReactNode; footer?: ReactNode}) {
    return (
        <Box sx={{
            display: 'flex', flexDirection: 'column',
            height: {xs: ['100vh', 'calc(100dvh)'], sm: ['100vh', '100dvh']},
            overflow: 'hidden',
            background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
        }}>
            <Box sx={{
                display: 'flex', flexDirection: 'column',
                height: {xs: NAV_CONTENT_HEIGHT_XS, sm: ['100vh', '100dvh']},
                overflow: 'hidden',
            }}>
                {children}
            </Box>
            {footer}
        </Box>
    );
}

export default FloorPlanPageShell;
