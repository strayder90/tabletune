import React, {useEffect, useState} from 'react';
import {
    Alert,
    Box,
    Button,
    TextField,
    IconButton,
    InputAdornment,
    OutlinedInput,
    FormControl,
    InputLabel,
} from '@mui/material';
import {Visibility, VisibilityOff} from '@mui/icons-material';
import {useNavigate} from 'react-router-dom';
import {z} from 'zod';

import {loginSchema, type LoginFormValues} from '@modules/authorization/forms/loginSchema';
import {useLoginForm} from '@modules/authorization/forms/useLoginForm';
import {useLoginActions} from '@modules/authorization/hooks/useLoginActions';
import {selectIsAuthenticated} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';

function LoginPage(): React.JSX.Element {
    const isAuthenticated: boolean = useAppSelector(selectIsAuthenticated);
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
            navigate('/dashboard', {replace: true});
        }
    }, [isAuthenticated, navigate]);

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
        <Box component='form' className='login-form' onSubmit={handleSubmit(onSubmit)}>
            {serverError ? <Alert severity='error'>{serverError}</Alert> : null}

            <TextField
                label='Email Address'
                required
                type='email'
                {...register('email')}
                autoComplete='email'
                error={Boolean(errors.email)}
                helperText={errors.email?.message}
            />
            <FormControl variant='outlined'>
                <InputLabel htmlFor='password' required>Password</InputLabel>
                <OutlinedInput
                    id='password'
                    type={showPassword ? 'text' : 'password'}
                    {...register('password')}
                    endAdornment={
                        <InputAdornment position='end'>
                            <IconButton
                                onClick={() => setShowPassword(prev => !prev)}
                                edge='end'
                            >
                                {showPassword ? <VisibilityOff/> : <Visibility/>}
                            </IconButton>
                        </InputAdornment>
                    }
                    label='Password'
                />
                {errors.password ? (
                    <Box component='span' sx={{color: 'error.main', fontSize: '0.75rem', mt: 0.5}}>
                        {errors.password.message}
                    </Box>
                ) : null}
            </FormControl>

            <Button type='submit' variant='contained' disabled={isSubmitting}>
                Log In
            </Button>
        </Box>
    );
}

export default LoginPage;
