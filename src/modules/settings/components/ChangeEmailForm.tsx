import {Box, Stack, Typography} from '@mui/material';
import EmailOutlined from '@mui/icons-material/EmailOutlined';

import FormField from '@modules/app/components/FormField';
import PasswordField from '@modules/app/components/PasswordField';
import SettingsFormActions from '@modules/settings/components/SettingsFormActions';
import {useChangeEmailForm} from '@modules/settings/hooks/useChangeEmailForm';
import {resolveAuthFieldProps} from '@modules/settings/utils/authErrorMapping';
import type {ChangeEmailFormProps} from '@modules/settings/types';

/**
 * Change-email surface (belongs inside a `SettingsPanel`).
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

    return (
        <Box component='form' onSubmit={onSubmit} noValidate>
            <Stack spacing={1.5}>
                <Typography variant='body2' sx={{color: 'text.secondary'}}>
                    Current address: {user.email}
                </Typography>

                <FormField
                    label='New email address'
                    Icon={EmailOutlined}
                    type='email'
                    required
                    autoComplete='email'
                    disabled={isPending}
                    {...register('newEmail')}
                    {...resolveAuthFieldProps('email', errors.newEmail?.message, authFieldError)}
                />

                <PasswordField
                    label='Current password'
                    required
                    autoComplete='current-password'
                    disabled={isPending}
                    {...register('currentPassword')}
                    {...resolveAuthFieldProps('currentPassword', errors.currentPassword?.message, authFieldError)}
                />

                <SettingsFormActions
                    pending={isPending}
                    error={submitError}
                    saved={isSaved}
                    successMessage='Email address updated.'
                    submitLabel='Update email'
                />
            </Stack>
        </Box>
    );
}

export default ChangeEmailForm;
