import {useState} from 'react';
import {Alert, Box, Button, CircularProgress, IconButton, InputAdornment, Stack, TextField} from '@mui/material';
import {Visibility, VisibilityOff} from '@mui/icons-material';

import {useChangePasswordForm} from '@modules/settings/hooks/useChangePasswordForm';
import {resolveAuthFieldProps} from '@modules/settings/utils/authErrorMapping';
import {settingsActionBarSx, settingsActionButtonSx, settingsFieldSx} from '@modules/settings/styles/Settings.styles';
import type {PasswordFieldName} from '@modules/settings/types';

/** All passwords start hidden; each has its own toggle. */
const PASSWORDS_HIDDEN: Record<PasswordFieldName, boolean> = {
    currentPassword: false,
    newPassword: false,
    confirmPassword: false,
};

/**
 * The show/hide adornment of one password input.
 *
 * Declared at module level (not as a component) so the three inputs share one
 * implementation without adding a component to the module's surface — the same
 * shape `AuthorizationPage` uses for its single password field.
 */
function passwordAdornment(label: string, isVisible: boolean, onToggle: () => void): React.JSX.Element {
    return (
        <InputAdornment position='end'>
            <IconButton onClick={onToggle} edge='end' aria-label={`${isVisible ? 'Hide' : 'Show'} ${label}`}>
                {isVisible ? <VisibilityOff /> : <Visibility />}
            </IconButton>
        </InputAdornment>
    );
}

/**
 * Change-password surface (rendered inside a `SettingsSectionCard`).
 *
 * Schema validation and an auth failure attributed to an input both render on
 * the field itself (`resolveAuthFieldProps` collapses the two sources); an
 * unattributable auth failure — `auth/requires-recent-login`, throttling —
 * renders in the form-level alert instead, so the message never lands on an
 * input the user does not have to change.
 */
function ChangePasswordForm(): React.JSX.Element {
    const {register, errors, onSubmit, isPending, submitError, isSaved, authFieldError} =
        useChangePasswordForm();
    const [visible, setVisible] = useState<Record<PasswordFieldName, boolean>>(PASSWORDS_HIDDEN);

    function toggleVisibility(field: PasswordFieldName): void {
        setVisible((previous) => ({...previous, [field]: !previous[field]}));
    }

    return (
        <Box component='form' onSubmit={onSubmit} noValidate>
            <Stack spacing={1.5}>
                <TextField
                    label='Current password'
                    type={visible.currentPassword ? 'text' : 'password'}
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
                            endAdornment: passwordAdornment('current password', visible.currentPassword, () =>
                                toggleVisibility('currentPassword')
                            ),
                        },
                    }}
                />

                <TextField
                    label='New password'
                    type={visible.newPassword ? 'text' : 'password'}
                    required
                    fullWidth
                    size='small'
                    autoComplete='new-password'
                    disabled={isPending}
                    sx={(theme) => settingsFieldSx(theme)}
                    {...register('newPassword')}
                    {...resolveAuthFieldProps('newPassword', errors.newPassword?.message, authFieldError)}
                    slotProps={{
                        input: {
                            endAdornment: passwordAdornment('new password', visible.newPassword, () =>
                                toggleVisibility('newPassword')
                            ),
                        },
                    }}
                />

                <TextField
                    label='Confirm new password'
                    type={visible.confirmPassword ? 'text' : 'password'}
                    required
                    fullWidth
                    size='small'
                    autoComplete='new-password'
                    disabled={isPending}
                    sx={(theme) => settingsFieldSx(theme)}
                    {...register('confirmPassword')}
                    error={Boolean(errors.confirmPassword)}
                    helperText={errors.confirmPassword?.message}
                    slotProps={{
                        input: {
                            endAdornment: passwordAdornment('confirm password', visible.confirmPassword, () =>
                                toggleVisibility('confirmPassword')
                            ),
                        },
                    }}
                />

                {submitError && <Alert severity='error'>{submitError}</Alert>}
                {isSaved && <Alert severity='success'>Password updated.</Alert>}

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
                        Update password
                    </Button>
                </Box>
            </Stack>
        </Box>
    );
}

export default ChangePasswordForm;
