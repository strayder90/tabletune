import {useState} from 'react';
import {Alert, Box, Button, CircularProgress, IconButton, InputAdornment, Stack, TextField, Typography} from '@mui/material';
import {Visibility, VisibilityOff} from '@mui/icons-material';

import {useChangeEmailForm} from '@modules/settings/hooks/useChangeEmailForm';
import {resolveAuthFieldProps} from '@modules/settings/utils/authErrorMapping';
import {settingsActionBarSx, settingsActionButtonSx, settingsFieldSx} from '@modules/settings/styles/Settings.styles';
import type {ChangeEmailFormProps} from '@modules/settings/types';

/**
 * Change-email surface (rendered inside a `SettingsSectionCard`).
 *
 * The current address is shown as read-only context above the form: the field
 * below it is a NEW address, and the user must be able to see what they are
 * replacing without leaving the page.
 *
 * The password field is required because the immediate `updateEmail` needs a
 * recent login — the hook re-authenticates with it first and never stores it.
 */
function ChangeEmailForm({user}: ChangeEmailFormProps): React.JSX.Element {
    const {register, errors, onSubmit, isPending, submitError, isSaved, authFieldError} =
        useChangeEmailForm(user);
    const [isPasswordVisible, setIsPasswordVisible] = useState(false);

    return (
        <Box component='form' onSubmit={onSubmit} noValidate>
            <Stack spacing={1.5}>
                <Typography variant='body2' sx={{color: 'text.secondary'}}>
                    Current address: {user.email}
                </Typography>

                <TextField
                    label='New email address'
                    type='email'
                    required
                    fullWidth
                    size='small'
                    autoComplete='email'
                    disabled={isPending}
                    sx={(theme) => settingsFieldSx(theme)}
                    {...register('newEmail')}
                    {...resolveAuthFieldProps('email', errors.newEmail?.message, authFieldError)}
                />

                <TextField
                    label='Current password'
                    type={isPasswordVisible ? 'text' : 'password'}
                    required
                    fullWidth
                    size='small'
                    autoComplete='current-password'
                    disabled={isPending}
                    sx={(theme) => settingsFieldSx(theme)}
                    {...register('currentPassword')}
                    {...resolveAuthFieldProps('currentPassword', errors.currentPassword?.message, authFieldError)}
                    slotProps={{
                        input: {
                            endAdornment: (
                                <InputAdornment position='end'>
                                    <IconButton
                                        onClick={() => setIsPasswordVisible((previous) => !previous)}
                                        edge='end'
                                        aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
                                    >
                                        {isPasswordVisible ? <VisibilityOff /> : <Visibility />}
                                    </IconButton>
                                </InputAdornment>
                            ),
                        },
                    }}
                />

                {submitError && <Alert severity='error'>{submitError}</Alert>}
                {isSaved && <Alert severity='success'>Email address updated.</Alert>}

                <Box sx={settingsActionBarSx}>
                    <Button
                        type='submit'
                        variant='outlined'
                        color='primary'
                        size='small'
                        disabled={isPending}
                        startIcon={isPending ? <CircularProgress size={18} sx={{color: 'inherit'}} /> : undefined}
                        sx={settingsActionButtonSx}
                    >
                        Update email
                    </Button>
                </Box>
            </Stack>
        </Box>
    );
}

export default ChangeEmailForm;
