import React, {useEffect, useState} from 'react';
import {Alert, CircularProgress, IconButton, InputAdornment} from '@mui/material';
import {Visibility, VisibilityOff} from '@mui/icons-material';
import {useNavigate} from 'react-router-dom';
import {z} from 'zod';

import ErrorState from '@modules/app/components/ErrorState';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {loginSchema, type LoginFormValues} from '@modules/authorization/forms/loginSchema';
import {useLoginForm} from '@modules/authorization/hooks/useLoginForm';
import {useLoginActions} from '@modules/authorization/hooks/useLoginActions';
import {useOnboardingGate} from '@modules/authorization/hooks/useOnboardingGate';
import {selectIsAuthenticated, selectAuthInitialized, selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {selectVenue} from '@redux/venue/VenueSlice';
import {Form, StyledTextField, SubmitButton} from '@modules/authorization/styles/AuthorizationPage.styles';
import {useUser} from '@/hooks/users.hooks';
import {isStaffRole} from '@utils/roleUtils';

function AuthorizationPage(): React.JSX.Element {
    const isAuthenticated: boolean = useAppSelector(selectIsAuthenticated);
    const authInitialized: boolean = useAppSelector(selectAuthInitialized);
    const authUser = useAppSelector(selectUser);
    const {hasVenues, venues, isError, refetch} = useOnboardingGate();
    const navigate: ReturnType<typeof useNavigate> = useNavigate();
    const dispatch = useAppDispatch();
    const {submitLogin, serverError} = useLoginActions();

    // The Firestore profile carries role + venueIds, which routing needs to send
    // org-assigned staff straight to /dashboard instead of onboarding.
    const {data: profile} = useUser(authUser?.uid);
    const isStaff: boolean = isStaffRole(profile?.role);

    const {
        register,
        handleSubmit,
        formState: {errors, isSubmitting},
        setError,
    }: ReturnType<typeof useLoginForm> = useLoginForm();

    const [showPassword, setShowPassword] = useState<boolean>(false);

    useEffect(() => {
        if (!authInitialized || !isAuthenticated) {
            return;
        }

        // Wait for the Firestore profile before any routing decision: it carries
        // the role that decides owner flow vs staff flow.
        if (profile === undefined) {
            return;
        }

        // Org-assigned team members (manager / hostess / staff) skip onboarding:
        // they were created by a venue_owner and belong straight on /dashboard.
        // Their venues come from the user doc `venueIds`, never `ownerId`, so the
        // owner-centric venue gate below does not apply to them.
        if (isStaffRole(profile?.role)) {
            navigate('/dashboard', {replace: true});

            return;
        }

        if (hasVenues === null) {
            return;
        }

        if (!hasVenues) {
            navigate('/onboarding', {replace: true});

            return;
        }

        if (venues === undefined) {
            return;
        }

        if (venues.length === 1) {
            dispatch(selectVenue(venues[0].id));
            navigate('/dashboard', {replace: true});

            return;
        }

        navigate('/venues', {replace: true});
    }, [authInitialized, isAuthenticated, profile, hasVenues, venues, navigate, dispatch]);

    // Don't render the login form at "/" when already authenticated.
    // The useEffect above handles navigation to the correct route.
    // Without this early return, the login form briefly flashes before
    // navigation completes. Placed after the effect so hook order stays
    // consistent across renders (Rules of Hooks).
    if (authInitialized && isAuthenticated) {
        // Wait for the Firestore profile before routing: staff must never flash
        // through /onboarding while their role is still resolving.
        if (profile === undefined) {
            return <LoadingSpinner />;
        }

        // Error recovery while the venue gate resolves at "/".
        // Covers first-run (hasVenues null) AND persisted-flag (hasVenues true) failures —
        // a query failure with persisted hasVenues=true must not spin forever.
        // Staff skip this entirely — their routing never depends on owned venues.
        if (!isStaff && isError && (hasVenues === null || (hasVenues && venues === undefined))) {
            return <ErrorState onRetry={refetch} />;
        }

        // Loading indicator under the logo until the gate resolves AND the effect
        // navigates. Never render blank: the spinner persists until the component
        // unmounts on navigation, so there is no logo-only flash between loading
        // and the destination page.
        return <LoadingSpinner />;
    }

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
                    sx={(t) => ({
                        width: '100%',
                        m: 1,
                        borderRadius: 2,
                        color: 'text.primary',
                        border: '1px solid',
                        borderColor: 'rgba(239, 68, 68, 0.45)',
                        bgcolor: 'rgba(239, 68, 68, 0.10)',
                        boxShadow: `0 8px 24px ${t.palette.error.main}55`,
                        '& .MuiAlert-icon': {
                            color: 'error.light',
                            fontSize: 22,
                        },
                        '& .MuiAlert-message': {
                            fontSize: '0.9rem',
                            fontWeight: 500,
                            lineHeight: 1.5,
                        },
                    })}
                >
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
