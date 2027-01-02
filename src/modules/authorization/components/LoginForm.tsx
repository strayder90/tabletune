import React from 'react';
import {Button, CircularProgress} from '@mui/material';
import {Link} from 'react-router-dom';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import {z} from 'zod';

import FormField from '@modules/app/components/FormField';
import PasswordField from '@modules/app/components/PasswordField';
import {loginSchema, type LoginFormValues} from '@modules/authorization/forms/loginSchema';
import {useLoginForm} from '@modules/authorization/hooks/useLoginForm';
import {Form, SubmitButton} from '@modules/authorization/styles/AuthorizationPage.styles';
import {toShownError} from '@utils/errors/appError';
import ErrorBanner from '@modules/app/components/ErrorBanner';

interface LoginFormProps {
    /** What Firebase answered. */
    serverError: {code: string} | null;
    submitLogin: (values: LoginFormValues) => Promise<void>;
}

function LoginForm({serverError, submitLogin}: LoginFormProps): React.JSX.Element {
    const {
        register,
        handleSubmit,
        formState: {errors, isSubmitting},
        setError,
    }: ReturnType<typeof useLoginForm> = useLoginForm();

    const failure = toShownError(serverError, 'sign-in');

    async function onSubmit(values: LoginFormValues): Promise<void> {
        const validationResult: z.ZodSafeParseResult<LoginFormValues> = loginSchema.safeParse(values);

        if (!validationResult.success) {
            const {fieldErrors} = z.flattenError(validationResult.error);
            const emailError = fieldErrors.email?.[0];
            const passwordError = fieldErrors.password?.[0];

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
            {failure && <ErrorBanner error={failure} />}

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
            <Button component={Link} to='/?forgot=1' disabled={isSubmitting}
                sx={{alignSelf: 'center', minHeight: 44, textTransform: 'none'}}>
                Forgot password?
            </Button>
        </Form>
    );
}

export default LoginForm;
