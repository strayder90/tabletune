import {useCallback, useState} from 'react';
import {useNavigate} from 'react-router-dom';

import {logoutThunk} from '@redux/authentication/authenticationActions';
import {useAppDispatch} from '@redux/hooks';
import type {UseDashboardActionsResult} from '@modules/dashboard/types';
import {toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';

export function useDashboardActions(): UseDashboardActionsResult {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
    const [logoutError, setLogoutError] = useState<ShownError | null>(null);

    const handleLogout = useCallback(async (): Promise<void> => {
        setLogoutError(null);
        setIsLoggingOut(true);

        try {
            const action = await dispatch(logoutThunk());

            if (logoutThunk.rejected.match(action)) {
                setLogoutError(toShownError({code: action.payload ?? 'auth/unknown'}, 'sign-out'));

                return;
            }

            navigate('/', {replace: true});
        } finally {
            setIsLoggingOut(false);
        }
    }, [dispatch, navigate]);

    const handleOpenEventFloor = useCallback((eventId: string, floorMapSnapshotId?: string | null, level?: 1 | 2): void => {
        if (floorMapSnapshotId) {
            navigate(`/operations/events/${eventId}/floors/${floorMapSnapshotId}${level === 2 ? '?level=2' : ''}`);
        }
    }, [navigate]);

    return {
        handleLogout,
        handleOpenEventFloor,
        isLoggingOut,
        logoutError,
    };
}
