import {Box, Button, CircularProgress, Stack, Typography} from '@mui/material';

import AppBanner from '@modules/app/components/AppBanner';
import {useSendPasswordReset} from '@modules/settings/hooks/useSendPasswordReset';
import {settingsActionBarSx, settingsActionButtonSx} from '@modules/settings/styles/Settings.styles';
import type {PasswordResetSectionProps} from '@modules/settings/types';

/**
 * Password-reset surface (rendered inside a `SettingsSectionCard`).
 *
 * A button, not a form: the address is already known (the signed-in profile), so
 * there is nothing to type. The reset link goes to the ACCOUNT address — the
 * same one Firebase sends password-reset mail to — and the copy states the
 * destination so the user is never guessing which inbox to check.
 */
function PasswordResetSection({email}: PasswordResetSectionProps): React.JSX.Element {
    const {sendReset, isPending, error, isSent} = useSendPasswordReset(email);

    return (
        <Stack spacing={1.5}>
            <Typography variant='body2' sx={{color: 'text.secondary'}}>
                We will email a password reset link to {email}. Use it if you would rather set your
                new password from your inbox.
            </Typography>

            {error && <AppBanner severity='error'>{error}</AppBanner>}
            {isSent && <AppBanner severity='success'>Reset link sent to {email}.</AppBanner>}

            <Box sx={settingsActionBarSx}>
                <Button
                    variant='outlined'
                    size='small'
                    onClick={() => void sendReset()}
                    disabled={isPending}
                    startIcon={isPending ? <CircularProgress size={18} sx={{color: 'inherit'}} /> : undefined}
                    sx={settingsActionButtonSx}
                >
                    Send reset link
                </Button>
            </Box>
        </Stack>
    );
}

export default PasswordResetSection;
