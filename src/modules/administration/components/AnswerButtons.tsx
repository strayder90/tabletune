import {Button, Stack} from '@mui/material';

import {formButtonSx} from '@utils/mui/formButtonSx';

interface AnswerButtonsProps {
    /** Whose request it is; without it every row would have the same buttons for a screen reader. */
    name: string;
    acceptLabel: string;
    /** Fills the width of a card. */
    fullWidth?: boolean;
    onDecline: () => void;
    onAccept: () => void;
}

function AnswerButtons({name, acceptLabel, fullWidth = false, onDecline, onAccept}: AnswerButtonsProps) {
    const buttonSx = {...formButtonSx, px: 2, ...(fullWidth && {flex: 1})};

    return (
        <Stack direction='row' spacing={1} sx={{display: fullWidth ? 'flex' : 'inline-flex'}}>
            <Button variant='outlined' aria-label={`Decline ${name}`} onClick={onDecline} sx={{...buttonSx, color: 'text.primary', borderColor: 'borderLight'}}>
                Decline
            </Button>
            <Button variant='contained' aria-label={`${acceptLabel} ${name}`} onClick={onAccept} sx={buttonSx}>{acceptLabel}</Button>
        </Stack>
    );
}

export default AnswerButtons;
