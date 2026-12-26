import {useEffect, useRef} from 'react';
import {useQueryClient} from '@tanstack/react-query';

import {initializeAuthState, teardownAuthStateListener} from '@redux/authentication/authenticationActions';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {closeLiveQueries} from '@/hooks/liveQuery';

/**
 * Initializes the Firebase auth state listener at app startup.
 *
 * Dispatches `initializeAuthState` on mount to subscribe to Firebase `onAuthStateChanged`
 * and syncs authentication state into Redux. Cleans up the listener on unmount to prevent
 * memory leaks.
 *
 * Rendered once in `main.tsx` outside `PersistGate` so auth state resolves before the rest
 * of the app renders — preventing route guard flash-of-redirect on first load.
 */
function AuthStateBootstrap(): null {
    const dispatch = useAppDispatch();

    useEffect(() => {
        void dispatch(initializeAuthState());

        return () => {
            teardownAuthStateListener();
        };
    }, [dispatch]);

    // On a shared tablet the next person must not find the guests and bookings that the last one loaded.
    const queryClient = useQueryClient();
    const uid = useAppSelector(selectUser)?.uid;
    const lastUid = useRef(uid);

    useEffect(() => {
        if (lastUid.current && lastUid.current !== uid) {
            closeLiveQueries(queryClient);
            queryClient.clear();
        }

        lastUid.current = uid;
    }, [uid, queryClient]);

    return null;
}

export default AuthStateBootstrap;
