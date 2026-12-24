import React, {useEffect, useState, useRef} from 'react';
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    LinearProgress,
    Stack,
    TextField,
} from '@mui/material';
import {Close as CloseIcon} from '@mui/icons-material';

import AppBanner from '@modules/app/components/AppBanner';
import {dialogSlotProps} from '@constants';
import type {RenameFloorMapDialogProps} from '@modules/floors/types';

function RenameFloorMapDialog({
    open,
    currentName,
    onClose,
    onSubmit,
    isSubmitting,
    submitError,
}: RenameFloorMapDialogProps): React.JSX.Element {
    const [newName, setNewName] = useState<string>(currentName);
    const [error, setError] = useState<string>('');
    const inputRef = useRef<HTMLInputElement>(null);

    // Reset and select-all when dialog opens
    useEffect(() => {
        if (open) {
            setNewName(currentName);
            setError('');

            // Select all text after render
            setTimeout(() => {
                if (inputRef.current) {
                    inputRef.current.focus();
                    inputRef.current.select();
                }
            }, 0);
        }
    }, [open, currentName]);

    function handleClose(): void {
        if (!isSubmitting) {
            onClose();
        }
    }

    function handleSubmit(event: React.FormEvent): void {
        event.preventDefault();

        const trimmed = newName.trim();

        if (!trimmed) {
            setError('Name cannot be empty');

            return;
        }

        onSubmit(trimmed);
    }

    function handleKeyDown(event: React.KeyboardEvent): void {
        if (event.key === 'Enter' && !isSubmitting) {
            handleSubmit(event);
        }
    }

    return (
        <Dialog open={open} onClose={handleClose} maxWidth='xs' fullWidth slotProps={dialogSlotProps}>
            {isSubmitting && (
                <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />
            )}
            <form onSubmit={handleSubmit} style={{width: '100%'}}>
                <DialogTitle>
                    <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                        Rename Floor Map
                        <IconButton onClick={handleClose} size='small' disabled={isSubmitting} sx={{color: 'text.disabled'}}>
                            <CloseIcon />
                        </IconButton>
                    </Box>
                </DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{mt: 1}}>
                        <TextField
                            label='Name'
                            value={newName}
                            onChange={(e) => {
                                setNewName(e.target.value);
                                setError('');
                            }}
                            fullWidth
                            autoFocus
                            disabled={isSubmitting}
                            error={Boolean(error)}
                            helperText={error}
                            inputRef={inputRef}
                            onKeyDown={handleKeyDown}
                        />

                        {/* Submit error */}
                        {submitError ? (
                            <AppBanner severity='error'>{submitError}</AppBanner>
                        ) : null}
                    </Stack>
                </DialogContent>
                <DialogActions sx={{px: 3, pb: 2}}>
                    <Button onClick={handleClose} variant='outlined' size='small' disabled={isSubmitting}>
                        Cancel
                    </Button>
                    <Button
                        type='submit'
                        variant='contained'
                        size='small'
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? 'Saving...' : 'Save'}
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
}

export default RenameFloorMapDialog;
