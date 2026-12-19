import {Box, Button, DialogActions} from '@mui/material';

interface EntityFormActionsProps {
    editing: boolean;
    submitting: boolean;
    deleting: boolean;
    saveDisabled: boolean;
    onClose: () => void;
    onSubmit?: () => void;
    onReset?: () => void;
    onDelete?: () => void;
}

function EntityFormActions({
    editing, submitting, deleting, saveDisabled, onClose, onSubmit, onReset, onDelete,
}: EntityFormActionsProps) {
    return (
        <DialogActions sx={{
            justifyContent: {xs: 'stretch', sm: 'flex-end'},
            px: 1.5, pb: 2, pt: 1.5,
            borderTop: '1px solid',
            borderColor: 'rgba(255, 255, 255, 0.22)',
        }}>
            <Box sx={{display: 'flex', gap: 1, width: {xs: '100%', sm: 'auto'}}}>
                {editing && onDelete && (
                    <Button onClick={onDelete} variant='outlined' color='error' size='small' fullWidth disabled={deleting || submitting}>
                        {deleting ? 'Deleting...' : 'Delete'}
                    </Button>
                )}
                <Button onClick={onClose} variant='outlined' size='small' fullWidth disabled={submitting}>Cancel</Button>
                {!editing && onReset && (
                    <Button onClick={onReset} variant='outlined' color='warning' size='small' fullWidth disabled={submitting}>Reset</Button>
                )}
                <Button type={onSubmit ? 'button' : 'submit'} onClick={onSubmit} variant='contained' size='small' fullWidth disabled={saveDisabled}>
                    {submitting ? 'Saving...' : editing ? 'Save' : 'Create'}
                </Button>
            </Box>
        </DialogActions>
    );
}

export default EntityFormActions;
