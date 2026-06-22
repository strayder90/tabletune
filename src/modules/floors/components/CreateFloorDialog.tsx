import {useLayoutEffect, useState, useCallback} from 'react';
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    TextField,
} from '@mui/material';
import {Delete as DeleteIcon} from '@mui/icons-material';

import type {CreateFloorDialogProps} from '../types';

function CreateFloorDialog({open, onClose, onSubmit, isSubmitting, floorMap, onDelete, isDeleting}: CreateFloorDialogProps) {
    const isEditMode = Boolean(floorMap);
    const [floorName, setFloorName] = useState('');
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

    // Pre-fill name when opening in edit mode
    useLayoutEffect(() => {
        if (open) {
            setFloorName(floorMap?.name ?? '');
        }
    }, [open, floorMap]);

    const handleReset = useCallback(() => {
        setFloorName('');
    }, []);

    const handleSubmit = useCallback(() => {
        const trimmed = floorName.trim();

        if (!trimmed) return;

        onSubmit(trimmed);
    }, [floorName, onSubmit]);

    const handleClose = useCallback(() => {
        if (!isSubmitting && !isDeleting) {
            onClose();
        }
    }, [isSubmitting, isDeleting, onClose]);

    const saveDisabled = isEditMode
        ? !floorName.trim() || floorName.trim() === floorMap?.name || isSubmitting
        : !floorName.trim() || isSubmitting;

    return (
        <>
            <Dialog
                open={open}
                onClose={handleClose}
                maxWidth='xs'
                fullWidth
            >
                <DialogTitle sx={{fontWeight: 600}}>
                    {isEditMode ? 'Edit Floor' : 'Add New Floor'}
                </DialogTitle>
                <DialogContent>
                    <TextField
                        autoFocus
                        label='Floor Name'
                        placeholder='e.g. Main Floor, VIP Lounge'
                        fullWidth
                        required
                        value={floorName}
                        onChange={(e) => setFloorName(e.target.value)}
                        disabled={isSubmitting}
                        sx={{mt: 1}}
                    />
                </DialogContent>
                <DialogActions sx={{justifyContent: isEditMode ? 'space-between' : 'flex-end', px: 3, pb: 2}}>
                    {isEditMode && onDelete ? (
                        <Button
                            variant='outlined'
                            color='error'
                            startIcon={<DeleteIcon />}
                            onClick={() => setConfirmDeleteOpen(true)}
                            disabled={isDeleting || isSubmitting}
                            size='small'
                        >
                            {isDeleting ? 'Deleting...' : 'Delete'}
                        </Button>
                    ) : (
                        <Box />
                    )}
                    <Box sx={{display: 'flex', gap: 1}}>
                        <Button variant='outlined' onClick={handleReset} disabled={isSubmitting}>
                            Reset
                        </Button>
                        <Button variant='contained' onClick={handleSubmit} disabled={saveDisabled}>
                            {isSubmitting ? 'Saving...' : isEditMode ? 'Save' : 'Submit'}
                        </Button>
                    </Box>
                </DialogActions>
            </Dialog>

            {/* Delete confirmation */}
            <Dialog open={confirmDeleteOpen} onClose={() => setConfirmDeleteOpen(false)} maxWidth='xs'>
                <DialogTitle>Delete Floor</DialogTitle>
                <DialogContent>
                    Are you sure you want to delete this floor map?
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirmDeleteOpen(false)} variant='outlined'>
                        No
                    </Button>
                    <Button
                        onClick={() => {
                            onDelete?.();
                            setConfirmDeleteOpen(false);
                        }}
                        variant='contained'
                        color='error'
                        disabled={isDeleting}
                    >
                        {isDeleting ? 'Deleting...' : 'Yes'}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
}

export default CreateFloorDialog;
