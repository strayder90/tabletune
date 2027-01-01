import {Box, Button, Container, Typography} from '@mui/material';

import ErrorDetails from '@modules/app/components/ErrorDetails';
import {useShowsError} from '@modules/app/hooks/shownErrors';
import type {AppError} from '@utils/errors/types';
import {MOBILE_NAV_LIFT} from '@utils/layout/constants';

interface PageLoadErrorProps {
    error: AppError | null;
    /** For a page that can say more exactly what is missing. */
    title?: string;
    description?: string;
    onAction: () => void;
    actionLabel?: string;
}

function PageLoadError({error, title = error?.title, description = error?.message, onAction, actionLabel = 'Retry'}: PageLoadErrorProps) {
    useShowsError(error);

    return (
        <Box sx={{
            minHeight: '100vh',
            pb: {xs: MOBILE_NAV_LIFT, md: 0},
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
                    <Typography variant='body2' color='text.secondary' sx={{maxWidth: 480}}>{description}</Typography>
                    <Button variant='contained' onClick={onAction} sx={{minHeight: 44}}>{actionLabel}</Button>
                    {error && <Box sx={{width: '100%', maxWidth: 480}}><ErrorDetails key={error.reference} error={error} /></Box>}
                </Box>
            </Container>
        </Box>
    );
}

export default PageLoadError;
