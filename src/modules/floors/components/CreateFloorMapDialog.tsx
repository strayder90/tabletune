import React, {useCallback, useEffect, useState} from 'react';
import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    Popover,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import {Colorize as ColorizeIcon} from '@mui/icons-material';

import type {CreateFloorMapDialogProps, CreateFloorMapFormValues} from '@modules/floors/types';
import {isValidHexColor} from '@modules/floors/utils/floorMapUtils';
import {colorSwatchPreviewSx} from '@modules/floors/styles/floorMaps.styles';

// ── Color picker presets ──
const COLOR_PRESETS = [
    '#333333', '#1a1a2e', '#16213e', '#0f3460',
    '#e94560', '#533483', '#3b82f6', '#10b981',
    '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899',
    '#14b8a6', '#f97316', '#64748b', '#ffffff',
];

function ColorPickerPopover({
    open,
    anchorEl,
    currentColor,
    onSelect,
    onClose,
}: {
    open: boolean;
    anchorEl: HTMLElement | null;
    currentColor: string;
    onSelect: (color: string) => void;
    onClose: () => void;
}): React.JSX.Element {
    const [customHex, setCustomHex] = React.useState(currentColor);

    React.useEffect(() => {
        setCustomHex(currentColor);
    }, [currentColor, open]);

    function handlePresetClick(color: string): void {
        onSelect(color);
        onClose();
    }

    function handleCustomApply(): void {
        const hex = customHex.startsWith('#') ? customHex : `#${customHex}`;

        if (/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(hex)) {
            onSelect(hex);
            onClose();
        }
    }

    return (
        <Popover
            open={open}
            anchorEl={anchorEl}
            onClose={onClose}
            anchorOrigin={{vertical: 'top', horizontal: 'left'}}
            transformOrigin={{vertical: 'bottom', horizontal: 'left'}}
            slotProps={{
                paper: {
                    sx: {
                        p: 1.5,
                        borderRadius: 2,
                        bgcolor: 'background.paper',
                        border: '1px solid',
                        borderColor: 'divider',
                        width: 196,
                    },
                },
            }}
        >
            <Typography variant='caption' sx={{fontWeight: 600, mb: 1, display: 'block', color: 'text.secondary'}}>
                Preset Colors
            </Typography>
            <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 0.75, mb: 1.5}}>
                {COLOR_PRESETS.map((color) => (
                    <Box
                        key={color}
                        onClick={() => handlePresetClick(color)}
                        sx={{
                            width: 36,
                            height: 36,
                            borderRadius: 1,
                            bgcolor: color,
                            cursor: 'pointer',
                            border: '2px solid',
                            borderColor: currentColor === color ? 'primary.main' : 'transparent',
                            outline: currentColor === color ? `2px solid ${color}` : 'none',
                            '&:hover': {opacity: 0.85, transform: 'scale(1.1)'},
                            transition: 'all 0.15s ease',
                        }}
                    />
                ))}
            </Box>
            <Divider sx={{my: 1}} />
            <Stack spacing={1}>
                <Typography variant='caption' sx={{fontWeight: 600, color: 'text.secondary'}}>
                    Custom Color
                </Typography>
                <Stack direction='row' spacing={1} sx={{alignItems: 'center'}}>
                    <TextField
                        size='small'
                        value={customHex}
                        onChange={(e) => setCustomHex(e.target.value)}
                        placeholder='#333333'
                        slotProps={{
                            htmlInput: {sx: {fontSize: '0.8rem', fontFamily: 'monospace'}},
                        }}
                        sx={{flex: 1}}
                    />
                    <Button
                        size='small'
                        variant='contained'
                        onClick={handleCustomApply}
                        sx={{minWidth: 'auto', px: 1.5, fontSize: '0.75rem', whiteSpace: 'nowrap'}}
                    >
                        Apply
                    </Button>
                </Stack>
            </Stack>
        </Popover>
    );
}

function CreateFloorMapDialog({
    open,
    onClose,
    onSubmit,
    isSubmitting,
    submitError,
    floorMap,
}: CreateFloorMapDialogProps): React.JSX.Element {
    const isEditMode = Boolean(floorMap);
    const [colorPickerAnchor, setColorPickerAnchor] = useState<HTMLElement | null>(null);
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

    function handleReset(): void {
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

    const handleSwatchClick = useCallback(
        (event: React.MouseEvent<HTMLElement>) => {
            setColorPickerAnchor(event.currentTarget);
        },
        []
    );

    function handleColorPickerClose(): void {
        setColorPickerAnchor(null);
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

                        {/* Background Color with clickable swatch */}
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
                                onClick={handleSwatchClick}
                                sx={{
                                    ...colorSwatchPreviewSx,
                                    bgcolor: hexValid ? backgroundColor : '#666666',
                                    mt: 0.5,
                                    cursor: 'pointer',
                                    position: 'relative',
                                    '&:hover': {opacity: 0.85},
                                }}
                            >
                                <ColorizeIcon
                                    sx={{
                                        position: 'absolute',
                                        inset: 0,
                                        fontSize: 14,
                                        m: 'auto',
                                        color: 'rgba(255,255,255,0.7)',
                                        pointerEvents: 'none',
                                    }}
                                />
                            </Box>
                            <ColorPickerPopover
                                open={Boolean(colorPickerAnchor)}
                                anchorEl={colorPickerAnchor}
                                currentColor={backgroundColor}
                                onSelect={setBackgroundColor}
                                onClose={handleColorPickerClose}
                            />
                        </Stack>

                        {/* Submit error */}
                        {submitError ? (
                            <Alert severity='error'>{submitError}</Alert>
                        ) : null}
                    </Stack>
                </DialogContent>
                <DialogActions sx={{px: 3, pb: 2, gap: 1}}>
                    <Button onClick={handleClose} variant='outlined' disabled={isSubmitting}>
                        Cancel
                    </Button>
                    <Button onClick={handleReset} variant='outlined' color='warning' disabled={isSubmitting}>
                        Reset
                    </Button>
                    <Button
                        type='submit'
                        variant='contained'
                        disabled={isSubmitting}
                    >
                        {isSubmitting
                            ? isEditMode ? 'Saving...' : 'Creating...'
                            : isEditMode ? 'Save' : 'Create'}
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
}

export default CreateFloorMapDialog;
