import React from 'react';
import {CircularProgress} from '@mui/material';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import type {z} from 'zod';

import AppBanner from '@modules/app/components/AppBanner';
import FormField from '@modules/app/components/FormField';
import PasswordField from '@modules/app/components/PasswordField';
import {loginSchema, type LoginFormValues} from '@modules/authorization/forms/loginSchema';
import {useLoginForm} from '@modules/authorization/hooks/useLoginForm';
import {Form, SubmitButton} from '@modules/authorization/styles/AuthorizationPage.styles';

interface LoginFormProps {
    serverError: string | null;
    submitLogin: (values: LoginFormValues) => Promise<void>;
}

function LoginForm({serverError, submitLogin}: LoginFormProps): React.JSX.Element {
    const {
        register,
        handleSubmit,
        formState: {errors, isSubmitting},
        setError,
    }: ReturnType<typeof useLoginForm> = useLoginForm();

    async function onSubmit(values: LoginFormValues): Promise<void> {
        const validationResult: z.ZodSafeParseResult<LoginFormValues> = loginSchema.safeParse(values);

        if (!validationResult.success) {
            const emailError: string | undefined = validationResult.error.flatten().fieldErrors.email?.[0];
            const passwordError: string | undefined = validationResult.error.flatten().fieldErrors.password?.[0];

            if (emailError) {
                setError('email', {type: 'manual', message: emailError});
            }

            if (passwordError) {
                setError('password', {type: 'manual', message: passwordError});
            }

            return;
        }

        await submitLogin(values);
    }

    return (
        <Form onSubmit={handleSubmit(onSubmit)} noValidate>
            {serverError ?
                <AppBanner severity='error'>{serverError}</AppBanner> : null
            }

            <FormField
                label='Email Address'
                Icon={EmailOutlined}
                required
                type='email'
                {...register('email')}
                autoComplete='email'
                error={Boolean(errors.email)}
                helperText={errors.email?.message}
                disabled={isSubmitting}
            />

            <PasswordField
                label='Password'
                required
                {...register('password')}
                autoComplete='current-password'
                error={Boolean(errors.password)}
                helperText={errors.password?.message}
                disabled={isSubmitting}
            />

            <SubmitButton
                type='submit'
                variant='contained'
                disabled={isSubmitting}
            >
                {isSubmitting ? <><CircularProgress size={20} sx={{color: 'inherit', mr: 1}} /> Log In</> : 'Log In'}
            </SubmitButton>
        </Form>
    );
}

export default LoginForm;
