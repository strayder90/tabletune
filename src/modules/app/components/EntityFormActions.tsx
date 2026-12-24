import {Box, Button, DialogActions} from '@mui/material';
import {CheckRounded, DeleteOutlined} from '@mui/icons-material';
import type {SxProps, Theme} from '@mui/material/styles';

interface EntityFormActionsProps {
    editing: boolean;
    submitting: boolean;
    deleting: boolean;
    saveDisabled: boolean;
    onClose: () => void;
    onSubmit?: () => void;
    onReset?: () => void;
    onDelete?: () => void;
    /** Larger buttons with icons and a gradient main action. */
    prominent?: boolean;
}

const prominentSx: SxProps<Theme> = {
    '& .MuiButton-root': {minHeight: 44, minWidth: {sm: 130}, borderRadius: '12px', textTransform: 'none', fontWeight: 600, fontSize: '0.9rem'},
    '& .MuiButton-outlined': {borderColor: 'borderLight'},
    '& .MuiButton-outlined.MuiButton-colorPrimary': {color: 'text.primary'},
    '& .MuiButton-contained:not(.Mui-disabled)': {background: ({palette}: Theme) => palette.gradientPrimary},
};

function EntityFormActions({
    editing, submitting, deleting, saveDisabled, onClose, onSubmit, onReset, onDelete, prominent = false,
}: EntityFormActionsProps) {
    return (
        <DialogActions sx={{
            justifyContent: {xs: 'stretch', sm: 'flex-end'},
            px: 1.5, pb: 2, pt: 1.5,
            borderTop: '1px solid',
            borderColor: 'rgba(255, 255, 255, 0.22)',
        }}>
            <Box sx={[{display: 'flex', gap: 1, width: {xs: '100%', sm: 'auto'}}, prominent && prominentSx] as SxProps<Theme>}>
                {editing && onDelete && (
                    <Button onClick={onDelete} variant='outlined' color='error' size='small' fullWidth disabled={deleting || submitting}
                        startIcon={prominent && <DeleteOutlined />}>
                        {deleting ? 'Deleting...' : 'Delete'}
                    </Button>
                )}
                <Button onClick={onClose} variant='outlined' size='small' fullWidth disabled={submitting}>Cancel</Button>
                {!editing && onReset && (
                    <Button onClick={onReset} variant='outlined' color='warning' size='small' fullWidth disabled={submitting}>Reset</Button>
                )}
                <Button type={onSubmit ? 'button' : 'submit'} onClick={onSubmit} variant='contained' size='small' fullWidth disabled={saveDisabled}
                    startIcon={prominent && <CheckRounded />}>
                    {submitting ? 'Saving...' : editing ? 'Save' : 'Create'}
                </Button>
            </Box>
        </DialogActions>
    );
}

export default EntityFormActions;
