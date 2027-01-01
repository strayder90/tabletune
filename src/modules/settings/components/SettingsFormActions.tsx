import {Box, Button, CircularProgress} from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import RestartAltRounded from '@mui/icons-material/RestartAltRounded';

import AppBanner from '@modules/app/components/AppBanner';
import {settingsActionBarSx, settingsActionButtonSx} from '@modules/settings/styles/Settings.styles';
import {formSubmitButtonSx} from '@utils/mui/formButtonSx';
import type {ShownError} from '@utils/errors/types';
import ErrorBanner from '@modules/app/components/ErrorBanner';

interface SettingsFormActionsProps {
    pending: boolean;
    error: ShownError | null | undefined;
    saved: boolean;
    successMessage: string;
    submitLabel: string;
    /** Adds an outlined button before the submit button. */
    onReset?: () => void;
    /** Draws a line above the buttons. */
    divided?: boolean;
}

/** Result banners and button row of a settings form. */
function SettingsFormActions({
    pending, error, saved, successMessage, submitLabel, onReset, divided = true,
}: SettingsFormActionsProps) {
    return (
        <>
            {error && <ErrorBanner error={error} />}
            {saved && <AppBanner severity='success'>{successMessage}</AppBanner>}
            <Box sx={{...settingsActionBarSx, ...(!divided && {borderTop: 0})}}>
                {onReset && (
                    <Button
                        type='button'
                        onClick={onReset}
                        variant='outlined'
                        color='warning'
                        size='small'
                        disabled={pending}
                        startIcon={<RestartAltRounded />}
                        sx={settingsActionButtonSx}
                    >
                        Reset
                    </Button>
                )}
                <Button
                    type='submit'
                    variant='contained'
                    size='small'
                    disabled={pending}
                    startIcon={pending ? <CircularProgress size={18} sx={{color: 'inherit'}} /> : <CheckRounded />}
                    sx={{...settingsActionButtonSx, ...formSubmitButtonSx}}
                >
                    {submitLabel}
                </Button>
            </Box>
        </>
    );
}

export default SettingsFormActions;
