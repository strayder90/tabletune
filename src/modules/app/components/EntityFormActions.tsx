import {Box, Button, DialogActions} from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import type {SvgIconComponent} from '@mui/icons-material';

import {useFormLock} from '@modules/app/hooks/useFormLock';
import {formButtonSx, formSubmitButtonSx, wordsOnlyWhenTightSx} from '@utils/mui/formButtonSx';

interface EntityFormActionsProps {
    editing: boolean;
    submitting: boolean;
    deleting?: boolean;
    saveDisabled: boolean;
    /** Keeps Cancel usable while a save waits for the connection. */
    canLeave?: boolean;
    /** Blocks the other buttons too, for example while required data loads. */
    disabled?: boolean;
    /** Nothing can be changed, so only the cancel button is shown. */
    readOnly?: boolean;
    /** For a form that does something else than create or save. */
    submit?: {label: string; busyLabel: string; Icon: SvgIconComponent};
    onClose: () => void;
    onReset?: () => void;
    onDelete?: () => void;
}

/** Button row of a form dialog. The main button submits the surrounding form. */
function EntityFormActions({
    editing, submitting, deleting = false, saveDisabled, canLeave = false, disabled = false, readOnly = false, submit, onClose, onReset, onDelete,
}: EntityFormActionsProps) {
    const isLocked = useFormLock();
    const blocked = submitting || disabled;
    const {label, busyLabel, Icon} = submit ?? {label: editing ? 'Save' : 'Create', busyLabel: 'Saving...', Icon: CheckRounded};

    return (
        <DialogActions sx={{
            justifyContent: {xs: 'stretch', sm: 'flex-end'},
            px: 1.5, pb: 2, pt: 1.5,
            borderTop: '1px solid',
            borderColor: ({palette}) => palette.mode === 'light' ? palette.divider : 'rgba(255, 255, 255, 0.22)',
        }}>
            <Box sx={{
                display: 'flex', gap: 1, width: {xs: '100%', sm: 'auto'},
                '& .MuiButton-root': {...formButtonSx, minWidth: {sm: submit ? 160 : 130}},
                '& .MuiButton-outlined': {borderColor: 'borderLight'},
                '& .MuiButton-outlined.MuiButton-colorPrimary': {color: 'text.primary'},
                '& .MuiButton-contained': formSubmitButtonSx,
            }}>
                {!readOnly && editing && onDelete && (
                    <Button onClick={onDelete} variant='outlined' color='error' size='small' fullWidth disabled={deleting || blocked} startIcon={<DeleteOutlined />}>
                        {deleting ? 'Deleting...' : 'Delete'}
                    </Button>
                )}
                <Button onClick={onClose} variant='outlined' size='small' fullWidth disabled={blocked && !canLeave}>Cancel</Button>
                {!readOnly && onReset && (
                    <Button onClick={onReset} variant='outlined' color='warning' size='small' fullWidth disabled={blocked}>Reset</Button>
                )}
                {!readOnly && (
                    <Button type='submit' variant='contained' size='small' fullWidth disabled={saveDisabled || isLocked} startIcon={<Icon />} sx={submit && wordsOnlyWhenTightSx}>
                        {submitting ? busyLabel : label}
                    </Button>
                )}
            </Box>
        </DialogActions>
    );
}

export default EntityFormActions;
