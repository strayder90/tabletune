import {Box, Button, CircularProgress} from '@mui/material';

import AppBanner from '@modules/app/components/AppBanner';
import {settingsActionBarSx, settingsActionButtonSx} from '@modules/settings/styles/Settings.styles';

interface SettingsFormActionsProps {
    pending: boolean;
    error: string | null | undefined;
    saved: boolean;
    successMessage: string;
    submitLabel: string;
}

function SettingsFormActions({pending, error, saved, successMessage, submitLabel}: SettingsFormActionsProps) {
    return (
        <>
            {error && <AppBanner severity='error'>{error}</AppBanner>}
            {saved && <AppBanner severity='success'>{successMessage}</AppBanner>}
            <Box sx={settingsActionBarSx}>
                <Button
                    type='submit'
                    variant='outlined'
                    color='primary'
                    size='small'
                    disabled={pending}
                    startIcon={pending ? <CircularProgress size={18} sx={{color: 'inherit'}} /> : undefined}
                    sx={settingsActionButtonSx}
                >
                    {submitLabel}
                </Button>
            </Box>
        </>
    );
}

export default SettingsFormActions;
