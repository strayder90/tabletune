import {Box, Button, Container, Typography} from '@mui/material';
import type {ReactNode} from 'react';

import {MOBILE_NAV_LIFT} from '@utils/layout/constants';

interface PageLoadErrorProps {
    title: string;
    description: string;
    onAction: () => void;
    actionLabel?: string;
    reserveNav?: boolean;
    footer?: ReactNode;
}

function PageLoadError({title, description, onAction, actionLabel = 'Retry', reserveNav = true, footer}: PageLoadErrorProps) {
    return (
        <Box sx={{
            minHeight: '100vh',
            pb: {xs: reserveNav ? MOBILE_NAV_LIFT : 0, md: 0},
            background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
        }}>
            <Container maxWidth='lg' sx={{py: {xs: 3, md: 4}}}>
                <Box sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '60vh',
                    gap: 2,
                    textAlign: 'center',
                }}>
                    <Typography variant='h5' sx={{fontWeight: 600, color: 'text.primary'}}>{title}</Typography>
                    <Typography variant='body2' color='text.secondary'>{description}</Typography>
                    <Button variant='contained' onClick={onAction}>{actionLabel}</Button>
                </Box>
            </Container>
            {footer}
        </Box>
    );
}

export default PageLoadError;
