import {Alert, Box, Button, CircularProgress} from '@mui/material';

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
            {error && <Alert severity='error'>{error}</Alert>}
            {saved && <Alert severity='success'>{successMessage}</Alert>}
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
