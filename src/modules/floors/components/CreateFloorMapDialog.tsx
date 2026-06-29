import React, {useEffect, useState} from 'react';
import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    TextField,
} from '@mui/material';

import type {CreateFloorMapDialogProps, CreateFloorMapFormValues} from '@modules/floors/types';
import {isValidHexColor} from '@modules/floors/utils/floorMapUtils';
import {colorSwatchPreviewSx} from '@modules/floors/styles/floorMaps.styles';

function CreateFloorMapDialog({
    open,
    onClose,
    onSubmit,
    isSubmitting,
    submitError,
    floorMap,
}: CreateFloorMapDialogProps): React.JSX.Element {
    const isEditMode = Boolean(floorMap);
    const [name, setName] = useState<string>('');
    const [canvasWidth, setCanvasWidth] = useState<number>(1200);
    const [canvasHeight, setCanvasHeight] = useState<number>(800);
    const [gridStep, setGridStep] = useState<number>(24);
    const [backgroundColor, setBackgroundColor] = useState<string>('#333333');
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

    function handleClose(): void {
        if (!isSubmitting) {
            resetForm();
            onClose();
        }
    }

    function resetForm(): void {
        setName('');
        setCanvasWidth(1200);
        setCanvasHeight(800);
        setGridStep(24);
        setBackgroundColor('#333333');
        setFieldErrors({});
    }

    useEffect(() => {
        if (open) {
            if (floorMap) {
                setName(floorMap.name);
                setCanvasWidth(floorMap.canvasWidth);
                setCanvasHeight(floorMap.canvasHeight);
                setGridStep(floorMap.gridStep);
                setBackgroundColor(floorMap.backgroundColor);
            } else {
                resetForm();
            }
            setFieldErrors({});
        }
    }, [open, floorMap]);

    function validate(): boolean {
        const errors: Record<string, string> = {};

        if (!name.trim()) {
            errors.name = 'Name is required';
        }

        if (!Number.isInteger(canvasWidth) || canvasWidth <= 0) {
            errors.canvasWidth = 'Must be a positive integer';
        }

        if (!Number.isInteger(canvasHeight) || canvasHeight <= 0) {
            errors.canvasHeight = 'Must be a positive integer';
        }

        if (!Number.isInteger(gridStep) || gridStep <= 0) {
            errors.gridStep = 'Must be a positive integer';
        }

        if (!isValidHexColor(backgroundColor)) {
            errors.backgroundColor = 'Must be a valid hex color (e.g. #333333)';
        }

        setFieldErrors(errors);

        return Object.keys(errors).length === 0;
    }

    function handleSubmit(event: React.FormEvent): void {
        event.preventDefault();

        if (!validate()) {
            return;
        }

        const data: CreateFloorMapFormValues = {
            name: name.trim(),
            canvasWidth,
            canvasHeight,
            gridStep,
            backgroundColor,
        };

        onSubmit(data);
    }

    const hexValid = isValidHexColor(backgroundColor);

    return (
        <Dialog open={open} onClose={handleClose} maxWidth='sm' fullWidth>
            <form onSubmit={handleSubmit} style={{width: '100%'}}>
                <DialogTitle>{isEditMode ? 'Edit Floor Map' : 'New Floor Map'}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{mt: 1}}>
                        {/* Name */}
                        <TextField
                            label='Name'
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder='e.g. Main Floor'
                            fullWidth
                            required
                            error={Boolean(fieldErrors.name)}
                            helperText={fieldErrors.name}
                            autoFocus
                        />

                        {/* Canvas Width + Height */}
                        <Stack direction={{xs: 'column', sm: 'row'}} spacing={2}>
                            <TextField
                                label='Canvas Width'
                                type='number'
                                value={canvasWidth}
                                onChange={(e) => setCanvasWidth(Number(e.target.value))}
                                fullWidth
                                error={Boolean(fieldErrors.canvasWidth)}
                                helperText={fieldErrors.canvasWidth}
                                slotProps={{
                                    htmlInput: {min: 1},
                                }}
                            />
                            <TextField
                                label='Canvas Height'
                                type='number'
                                value={canvasHeight}
                                onChange={(e) => setCanvasHeight(Number(e.target.value))}
                                fullWidth
                                error={Boolean(fieldErrors.canvasHeight)}
                                helperText={fieldErrors.canvasHeight}
                                slotProps={{
                                    htmlInput: {min: 1},
                                }}
                            />
                        </Stack>

                        {/* Grid Step */}
                        <TextField
                            label='Grid Step'
                            type='number'
                            value={gridStep}
                            onChange={(e) => setGridStep(Number(e.target.value))}
                            fullWidth
                            error={Boolean(fieldErrors.gridStep)}
                            helperText={fieldErrors.gridStep}
                            slotProps={{
                                htmlInput: {min: 1},
                            }}
                        />

                        {/* Background Color */}
                        <Stack direction='row' spacing={1.5} sx={{alignItems: 'flex-start'}}>
                            <TextField
                                label='Background Color'
                                value={backgroundColor}
                                onChange={(e) => setBackgroundColor(e.target.value)}
                                fullWidth
                                error={Boolean(fieldErrors.backgroundColor)}
                                helperText={fieldErrors.backgroundColor}
                                placeholder='#333333'
                            />
                            <Box
                                sx={{
                                    ...colorSwatchPreviewSx,
                                    bgcolor: hexValid ? backgroundColor : '#666666',
                                    mt: 0.5,
                                }}
                            />
                        </Stack>

                        {/* Submit error */}
                        {submitError ? (
                            <Alert severity='error'>{submitError}</Alert>
                        ) : null}
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleClose} variant='outlined' disabled={isSubmitting}>
                        Cancel
                    </Button>
                    <Button
                        type='submit'
                        variant='contained'
                        disabled={isSubmitting}
                    >
                        {isSubmitting
                            ? isEditMode ? 'Saving...' : 'Creating...'
                            : isEditMode ? 'Save Changes' : 'Create Floor Map'}
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
}

export default CreateFloorMapDialog;
