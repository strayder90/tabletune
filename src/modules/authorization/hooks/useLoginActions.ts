import {useCallback, useState} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';

import type {LoginFormValues} from '@modules/authorization/forms/loginSchema';
import {loginWithEmailThunk} from '@redux/authentication/authenticationActions';
import {useAppDispatch} from '@redux/hooks';

interface LocationState {
    from?: {
        pathname?: string;
    };
}

export function useLoginActions() {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    const [serverError, setServerError] = useState<string | null>(null);

    const submitLogin = useCallback(async (values: LoginFormValues): Promise<void> => {
        setServerError(null);

        try {
            const action = await dispatch(loginWithEmailThunk({email: values.email, password: values.password}));

            if (loginWithEmailThunk.rejected.match(action)) {
                setServerError(action.payload ?? 'Unable to sign in. Please try again.');

                return;
            }

            const fromPath = (location.state as LocationState | undefined)?.from?.pathname ?? '/dashboard';
            navigate(fromPath, {replace: true});
        } catch (error: unknown) {
            const fallback: string = 'Unable to sign in. Please try again.';

            if (error instanceof Error) {
                setServerError(error.message);

                return;
            }

            setServerError(fallback);
        }
    }, [dispatch, location.state, navigate]);

    return {
        submitLogin,
        serverError,
    };
}
