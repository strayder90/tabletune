import {useRef, useState} from 'react';
import {useForm} from 'react-hook-form';
import {useSearchParams} from 'react-router-dom';

import {loginSchema, type LoginFormValues} from '@modules/authorization/forms/loginSchema';
import {sendRecoveryEmail} from '@/services/passwordRecovery';
import {toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';
import {zodResolver} from '@utils/zodResolver';

type Address = Pick<LoginFormValues, 'email'>;
const schema = loginSchema.pick({email: true});

export function useRecoveryForm() {
    const [params] = useSearchParams();
    // Set by the expired link of a new customer, who never had a password.
    const setup = params.get('flow') === 'onboarding';
    const {register, handleSubmit, formState: {errors}} = useForm<Address>({resolver: zodResolver(schema)});
    const [failure, setFailure] = useState<ShownError | null>(null);
    const [status, setStatus] = useState<'idle' | 'pending' | 'sent'>('idle');
    const pending = useRef(false);

    const submit = handleSubmit(async ({email}) => {
        if (pending.current) return;
        pending.current = true;
        setStatus('pending');
        setFailure(null);

        try {
            await sendRecoveryEmail(email, setup);
            setStatus('sent');
        } catch (error) {
            setFailure(toShownError(error, 'sign-in'));
            setStatus('idle');
        } finally {
            pending.current = false;
        }
    });

    const address = register('email', {onChange: () => {
        setStatus('idle');
        setFailure(null);
    }});

    return {setup, address, submit, error: errors.email?.message, failure, sent: status === 'sent', busy: status === 'pending'};
}
