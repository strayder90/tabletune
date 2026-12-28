import {Button, Stack} from '@mui/material';
import Check from '@mui/icons-material/Check';
import Close from '@mui/icons-material/Close';
import PowerSettingsNew from '@mui/icons-material/PowerSettingsNew';

import {formButtonSx} from '@utils/mui/formButtonSx';

interface AnswerButtonsProps {
    /** Whose request it is; without it every row would have the same buttons for a screen reader. */
    name: string;
    acceptLabel: 'Approve' | 'Activate';
    /** Fills the width of a card. */
    fullWidth?: boolean;
    onDecline: () => void;
    onAccept: () => void;
}

/** A click never reaches the row or card around them. */
function AnswerButtons({name, acceptLabel, fullWidth = false, onDecline, onAccept}: AnswerButtonsProps) {
    const buttonSx = {...formButtonSx, px: 1.25, ...(fullWidth && {flex: 1})};
    const AcceptIcon = acceptLabel === 'Approve' ? Check : PowerSettingsNew;

    return (
        <Stack direction='row' spacing={1} onClick={(event) => event.stopPropagation()} sx={{display: fullWidth ? 'flex' : 'inline-flex'}}>
            <Button variant='outlined' color='error' startIcon={<Close />} aria-label={`Decline ${name}`} onClick={onDecline} sx={buttonSx}>
                Decline
            </Button>
            <Button variant='outlined' color='primary' startIcon={<AcceptIcon />} aria-label={`${acceptLabel} ${name}`} onClick={onAccept} sx={buttonSx}>
                {acceptLabel}
            </Button>
        </Stack>
    );
}

export default AnswerButtons;
