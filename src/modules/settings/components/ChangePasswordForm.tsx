import {Box, Stack} from '@mui/material';

import PasswordField from '@modules/app/components/PasswordField';
import SettingsFormActions from '@modules/settings/components/SettingsFormActions';
import {useChangePasswordForm} from '@modules/settings/hooks/useChangePasswordForm';
import {resolveAuthFieldProps} from '@modules/settings/utils/authErrorMapping';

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

    return (
        <Box component='form' onSubmit={onSubmit} noValidate>
            <Stack spacing={1.5}>
                <PasswordField
                    label='Current password'
                    toggleName='current password'
                    required
                    autoComplete='current-password'
                    disabled={isPending}
                    {...register('currentPassword')}
                    {...resolveAuthFieldProps('currentPassword', errors.currentPassword?.message, authFieldError)}
                />

                <PasswordField
                    label='New password'
                    toggleName='new password'
                    required
                    autoComplete='new-password'
                    disabled={isPending}
                    {...register('newPassword')}
                    {...resolveAuthFieldProps('newPassword', errors.newPassword?.message, authFieldError)}
                />

                <PasswordField
                    label='Confirm new password'
                    toggleName='confirm password'
                    required
                    autoComplete='new-password'
                    disabled={isPending}
                    {...register('confirmPassword')}
                    error={Boolean(errors.confirmPassword)}
                    helperText={errors.confirmPassword?.message}
                />

                <SettingsFormActions
                    pending={isPending}
                    error={submitError}
                    saved={isSaved}
                    successMessage='Password updated.'
                    submitLabel='Update password'
                />
            </Stack>
        </Box>
    );
}

export default ChangePasswordForm;
