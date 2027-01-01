import {Box} from '@mui/material';
import {useNavigate} from 'react-router-dom';

import ErrorState from '@modules/app/components/ErrorState';
import type {AppError} from '@utils/errors/types';

/** For a page that can show nothing at all without the data it could not read. */
function FullPageError({error, onRetry}: {error: AppError | null; onRetry: () => void}) {
    const navigate = useNavigate();

    return (
        <Box sx={{display: 'flex', flexDirection: 'column', minHeight: ['100vh', '100dvh']}}>
            <ErrorState error={error} onRetry={onRetry} secondaryAction={{label: 'Go Back', onClick: () => navigate(-1)}} />
        </Box>
    );
}

export default FullPageError;
