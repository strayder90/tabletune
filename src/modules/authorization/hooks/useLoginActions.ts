import {useCallback, useState} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';

import type {LoginFormValues} from '@modules/authorization/forms/loginSchema';
import type {LocationState} from '@modules/authorization/types';
import {loginWithEmailThunk} from '@redux/authentication/authenticationActions';
import {useAppDispatch} from '@redux/hooks';

export function useLoginActions() {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    const [serverError, setServerError] = useState<{code: string} | null>(null);

    const submitLogin = useCallback(async (values: LoginFormValues): Promise<void> => {
        setServerError(null);

        const action = await dispatch(loginWithEmailThunk({email: values.email, password: values.password}));

        if (loginWithEmailThunk.rejected.match(action)) {
            setServerError({code: action.payload ?? 'auth/unknown'});

            return;
        }

        const fromPath = (location.state as LocationState | undefined)?.from?.pathname ?? '/dashboard';

        try {
            navigate(fromPath, {replace: true});
        } catch {
            // Safari refuses this after a hundred changes of the address within half a minute.
            setServerError({code: 'unknown'});
        }
    }, [dispatch, location.state, navigate]);

    return {
        submitLogin,
        serverError,
    };
}
