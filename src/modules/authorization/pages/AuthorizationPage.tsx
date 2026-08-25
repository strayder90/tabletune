import React, {useEffect, useState} from 'react';
import {Alert, CircularProgress, IconButton, InputAdornment} from '@mui/material';
import {Visibility, VisibilityOff} from '@mui/icons-material';
import {useNavigate} from 'react-router-dom';
import {z} from 'zod';

import {loginSchema, type LoginFormValues} from '@modules/authorization/forms/loginSchema';
import {useLoginForm} from '@modules/authorization/hooks/useLoginForm';
import {useLoginActions} from '@modules/authorization/hooks/useLoginActions';
import {selectIsAuthenticated} from '@redux/authentication/authenticationSelectors';
import {selectIsOnboardingComplete} from '@redux/venue/venueSelectors';
import {useAppSelector} from '@redux/hooks';
import {Form, StyledTextField, SubmitButton} from '@modules/authorization/styles/AuthorizationPage.styles';

function AuthorizationPage(): React.JSX.Element {
    const isAuthenticated: boolean = useAppSelector(selectIsAuthenticated);
    const isOnboardingComplete = useAppSelector(selectIsOnboardingComplete);
    const navigate: ReturnType<typeof useNavigate> = useNavigate();
    const {submitLogin, serverError} = useLoginActions();

    const {
        register,
        handleSubmit,
        formState: {errors, isSubmitting},
        setError,
    }: ReturnType<typeof useLoginForm> = useLoginForm();

    const [showPassword, setShowPassword] = useState<boolean>(false);

    useEffect(() => {
        if (isAuthenticated) {
            navigate(isOnboardingComplete ? '/venues' : '/onboarding', {replace: true});
        }
    }, [isAuthenticated, isOnboardingComplete, navigate]);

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
                <Alert
                    severity='error'
                    sx={{
                        width: '100%',
                        gap: 1,
                        m: 1,
                        color: 'common.white',
                }}>
                    {serverError}
                </Alert> : null
            }

            <StyledTextField
                label='Email Address'
                required
                type='email'
                {...register('email')}
                autoComplete='email'
                error={Boolean(errors.email)}
                helperText={errors.email?.message}
                fullWidth
                disabled={isSubmitting}
            />

            <StyledTextField
                label='Password'
                required
                type={showPassword ? 'text' : 'password'}
                {...register('password')}
                autoComplete='current-password'
                error={Boolean(errors.password)}
                helperText={errors.password?.message}
                fullWidth
                disabled={isSubmitting}
                slotProps={{
                    input: {
                        endAdornment: (
                            <InputAdornment position='end'>
                                <IconButton
                                    onClick={() => setShowPassword(prev => !prev)}
                                    edge='end'
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                >
                                    {showPassword ? <VisibilityOff/> : <Visibility/>}
                                </IconButton>
                            </InputAdornment>
                        ),
                    },
                }}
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

export default AuthorizationPage;
