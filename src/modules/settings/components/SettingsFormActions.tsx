import {Box, Button, CircularProgress} from '@mui/material';
import {CheckRounded, RestartAltRounded} from '@mui/icons-material';
import type {SvgIconComponent} from '@mui/icons-material';

import AppBanner from '@modules/app/components/AppBanner';
import {settingsActionBarSx, settingsActionButtonSx} from '@modules/settings/styles/Settings.styles';
import {formSubmitButtonSx} from '@utils/mui/formButtonSx';

interface SettingsFormActionsProps {
    pending: boolean;
    error: string | null | undefined;
    saved: boolean;
    successMessage: string;
    submitLabel: string;
    /** Adds an outlined button before the submit button. */
    onReset?: () => void;
    resetLabel?: string;
    ResetIcon?: SvgIconComponent;
    /** Draws a line above the buttons. */
    divided?: boolean;
}

/** Result banners and button row of a settings form. */
function SettingsFormActions({
    pending, error, saved, successMessage, submitLabel, onReset, resetLabel = 'Reset', ResetIcon = RestartAltRounded, divided = true,
}: SettingsFormActionsProps) {
    return (
        <>
            {error && <AppBanner severity='error'>{error}</AppBanner>}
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
                        startIcon={<ResetIcon />}
                        sx={settingsActionButtonSx}
                    >
                        {resetLabel}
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
