import {Box} from '@mui/material';
import type {ReactNode} from 'react';

const DEFAULT_BACKGROUND = 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)';

interface PageShellProps {
    children: ReactNode;
    background?: string;
}

function PageShell({children, background = DEFAULT_BACKGROUND}: PageShellProps) {
    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']},
                overflow: 'hidden',
                background,
            }}
        >
            {children}
        </Box>
    );
}

export default PageShell;
