import {useForm} from 'react-hook-form';

import type {LoginFormValues} from '@modules/authorization/forms/loginSchema';

export function useLoginForm() {
    return useForm<LoginFormValues>({
        mode: 'onBlur',
        defaultValues: {
            email: '',
            password: '',
        },
    });
}
