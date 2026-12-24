import {useEffect, useRef} from 'react';

import AppBanner from '@modules/app/components/AppBanner';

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
        <AppBanner severity='error' onClose={onClose}>{message}</AppBanner>
    );
}

export default ErrorBanner;
