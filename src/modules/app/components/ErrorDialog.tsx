import {useId} from 'react';
import {Box, Button, DialogActions, DialogContent, Typography} from '@mui/material';
import {alpha} from '@mui/material/styles';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';

import AppDialog from '@modules/app/components/AppDialog';
import DialogHeader from '@modules/app/components/DialogHeader';
import ErrorDetails from '@modules/app/components/ErrorDetails';
import type {ErrorDialogProps} from '@modules/app/types';
import {useLastShown} from '@/hooks/useLastShown';
import {formButtonSx} from '@utils/mui/formButtonSx';

/** A failure that needs a decision before the work can go on. Everything else belongs in the form or on the page itself. */
function ErrorDialog({error, action, onClose}: ErrorDialogProps) {
    const shown = useLastShown(error ?? undefined);
    const id = useId();

    if (!shown) return null;

    const {severity, title, message, reference} = shown;
    const Icon = severity === 'warning' ? WarningAmberRounded : ErrorOutlineRounded;

    return (
        <AppDialog open={error !== null} onClose={() => onClose?.()} maxWidth={480} role='alertdialog' labelledBy={`${id}-title`} describedBy={`${id}-text`}>
            <DialogHeader
                title={title}
                titleId={`${id}-title`}
                avatar={(
                    <Box sx={({palette}) => ({
                        display: 'grid', placeItems: 'center', width: 44, height: 44, flexShrink: 0, borderRadius: '50%',
                        color: palette[severity].main, bgcolor: alpha(palette[severity].main, 0.12),
                    })}>
                        <Icon />
                    </Box>
                )}
                onClose={onClose}
            />
            <DialogContent sx={{px: 2, py: 0}}>
                <Typography id={`${id}-text`} sx={{color: 'text.primary', lineHeight: 1.6, overflowWrap: 'anywhere'}}>{message}</Typography>
                <ErrorDetails key={reference} error={shown} />
            </DialogContent>
            <DialogActions sx={{p: 2, gap: 1, flexWrap: 'wrap', '& .MuiButton-root': {...formButtonSx, m: 0, px: 2, flex: {xs: '1 1 auto', sm: '0 0 auto'}}}}>
                {onClose && <Button variant='outlined' onClick={onClose} sx={{color: 'text.primary', borderColor: 'borderLight'}}>Close</Button>}
                {action && <Button variant='contained' autoFocus onClick={action.onClick}>{action.label}</Button>}
            </DialogActions>
        </AppDialog>
    );
}

export default ErrorDialog;
