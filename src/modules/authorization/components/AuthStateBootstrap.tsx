import {useEffect} from 'react';

import {initializeAuthState, teardownAuthStateListener} from '@redux/authentication/authenticationActions';
import {useAppDispatch} from '@redux/hooks';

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

    return null;
}

export default AuthStateBootstrap;
