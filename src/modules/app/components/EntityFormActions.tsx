import {Box, Button, DialogActions} from '@mui/material';
import {CheckRounded, DeleteOutlined} from '@mui/icons-material';

interface EntityFormActionsProps {
    editing: boolean;
    submitting: boolean;
    deleting?: boolean;
    saveDisabled: boolean;
    /** Blocks the other buttons too, for example while required data loads. */
    disabled?: boolean;
    /** Nothing can be changed, so only the cancel button is shown. */
    readOnly?: boolean;
    onClose: () => void;
    onReset?: () => void;
    onDelete?: () => void;
}

/** Button row of a form dialog. The main button submits the surrounding form. */
function EntityFormActions({
    editing, submitting, deleting = false, saveDisabled, disabled = false, readOnly = false, onClose, onReset, onDelete,
}: EntityFormActionsProps) {
    const blocked = submitting || disabled;

    return (
        <DialogActions sx={{
            justifyContent: {xs: 'stretch', sm: 'flex-end'},
            px: 1.5, pb: 2, pt: 1.5,
            borderTop: '1px solid',
            borderColor: 'rgba(255, 255, 255, 0.22)',
        }}>
            <Box sx={{
                display: 'flex', gap: 1, width: {xs: '100%', sm: 'auto'},
                '& .MuiButton-root': {minHeight: 44, minWidth: {sm: 130}, borderRadius: '12px', textTransform: 'none', fontWeight: 600, fontSize: '0.9rem'},
                '& .MuiButton-outlined': {borderColor: 'borderLight'},
                '& .MuiButton-outlined.MuiButton-colorPrimary': {color: 'text.primary'},
                '& .MuiButton-contained:not(.Mui-disabled)': {background: ({palette}) => palette.gradientPrimary},
            }}>
                {!readOnly && editing && onDelete && (
                    <Button onClick={onDelete} variant='outlined' color='error' size='small' fullWidth disabled={deleting || blocked} startIcon={<DeleteOutlined />}>
                        {deleting ? 'Deleting...' : 'Delete'}
                    </Button>
                )}
                <Button onClick={onClose} variant='outlined' size='small' fullWidth disabled={blocked}>Cancel</Button>
                {!readOnly && onReset && (
                    <Button onClick={onReset} variant='outlined' color='warning' size='small' fullWidth disabled={blocked}>Reset</Button>
                )}
                {!readOnly && (
                    <Button type='submit' variant='contained' size='small' fullWidth disabled={saveDisabled} startIcon={<CheckRounded />}>
                        {submitting ? 'Saving...' : editing ? 'Save' : 'Create'}
                    </Button>
                )}
            </Box>
        </DialogActions>
    );
}

export default EntityFormActions;
