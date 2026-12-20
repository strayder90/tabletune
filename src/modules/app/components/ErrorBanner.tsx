import {useEffect, useRef} from 'react';
import {Alert} from '@mui/material';

export const TABLE_CONFLICT_MESSAGE = 'This table is already reserved during that time.';

interface ErrorBannerProps {
    message: string;
    onClose?: () => void;
    resetKey?: unknown;
}

function ErrorBanner({message, onClose, resetKey}: ErrorBannerProps) {
    const closeRef = useRef(onClose);

    useEffect(() => { closeRef.current = onClose; }, [onClose]);
    useEffect(() => {
        if (message !== TABLE_CONFLICT_MESSAGE) return;

        const timer = window.setTimeout(() => closeRef.current?.(), 5000);

        return () => window.clearTimeout(timer);
    }, [message, resetKey]);

    return (
        <Alert severity='error' onClose={onClose} sx={(theme) => ({
            borderRadius: 2,
            backgroundColor: theme.palette.backgroundInput,
            border: `1px solid ${theme.palette.borderPrimary}`,
            borderLeft: `4px solid ${theme.palette.error.main}`,
            '& .MuiAlert-message': {color: theme.palette.text.primary},
            '& .MuiAlert-icon': {color: theme.palette.error.main},
        })}>
            {message}
        </Alert>
    );
}

export default ErrorBanner;
