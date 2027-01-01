import {useEffect, useRef} from 'react';
import {AlertTitle, Button} from '@mui/material';

import AppBanner from '@modules/app/components/AppBanner';
import ErrorDetails from '@modules/app/components/ErrorDetails';
import {useShowsError} from '@modules/app/hooks/shownErrors';
import type {ShownError} from '@utils/errors/types';

const TABLE_TAKEN = 'TT-RES-001';

interface ErrorBannerProps {
    /** A failure, or a sentence that the form itself has written. */
    error: ShownError;
    /** What to do about it here, such as looking whether it was saved after all. */
    action?: {label: string; busy?: boolean; onClick: () => void};
    onClose?: () => void;
}

function ErrorBanner({error, action, onClose}: ErrorBannerProps) {
    const closeRef = useRef(onClose);
    const failure = typeof error === 'string' ? null : error;

    useShowsError(failure);
    useEffect(() => { closeRef.current = onClose; }, [onClose]);
    useEffect(() => {
        if (failure?.code !== TABLE_TAKEN) return undefined;

        const timer = window.setTimeout(() => closeRef.current?.(), 5000);

        return () => window.clearTimeout(timer);
    }, [failure]);

    return (
        <AppBanner severity={failure?.severity ?? 'error'} onClose={onClose} sx={{'& .MuiAlert-message': {flex: 1, minWidth: 0, overflowWrap: 'anywhere'}}}>
            {failure && <AlertTitle sx={{mb: 0.25}}>{failure.title}</AlertTitle>}
            {typeof error === 'string' ? error : error.message}
            {action && (
                <Button type='button' variant='outlined' size='small' disabled={action.busy} onClick={action.onClick}
                    sx={{display: 'flex', minHeight: 44, mt: 1, textTransform: 'none'}}>
                    {action.label}
                </Button>
            )}
            {/* Whoever can solve it alone needs no code for support. */}
            {failure && (failure.severity === 'error' || failure.outcome !== 'failed') && <ErrorDetails key={failure.reference} error={failure} />}
        </AppBanner>
    );
}

export default ErrorBanner;
