import {useEffect} from 'react';

import {initializeAuthState, teardownAuthStateListener} from '@redux/authentication/authenticationActions';
import {useAppDispatch} from '@redux/hooks';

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
