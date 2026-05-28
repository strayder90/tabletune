import {useCallback, useState} from 'react';
import {useNavigate} from 'react-router-dom';

import {logoutThunk} from '@redux/authentication/authenticationActions';
import {useAppDispatch} from '@redux/hooks';

interface UseDashboardActionsResult {
    handleLogout: () => Promise<void>;
    // eslint-disable-next-line no-unused-vars
    handleOpenEventFloor(eventIdentifier: string): void;
    isLoggingOut: boolean;
    logoutError: string | null;
}

export function useDashboardActions(): UseDashboardActionsResult {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
    const [logoutError, setLogoutError] = useState<string | null>(null);

    const handleLogout = useCallback(async (): Promise<void> => {
        setLogoutError(null);
        setIsLoggingOut(true);

        try {
            const action = await dispatch(logoutThunk());

            if (logoutThunk.rejected.match(action)) {
                setLogoutError(action.payload ?? 'Unable to log out. Please try again.');

                return;
            }

            navigate('/', {replace: true});
        } finally {
            setIsLoggingOut(false);
        }
    }, [dispatch, navigate]);

    const handleOpenEventFloor = useCallback((eventId: string): void => {
        navigate(`/events/${eventId}/floor`);
    }, [navigate]);

    return {
        handleLogout,
        handleOpenEventFloor,
        isLoggingOut,
        logoutError,
    };
}
