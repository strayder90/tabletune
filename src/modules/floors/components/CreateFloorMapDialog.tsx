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
    Grid,
    IconButton,
    LinearProgress,
    Popover,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import {Close as CloseIcon, Colorize as ColorizeIcon} from '@mui/icons-material';

import {dialogSlotProps} from '@constants';
import {FloorCountField} from '@/components/FloorCountField';
import {createSecondLevel} from '@/utils/floorLevels';
import type {FloorMap} from '@/types/firestore';
import type {CreateFloorMapDialogProps} from '@modules/floors/types';
import {floorMapSchema} from '@modules/floors/forms/floorMapSchema';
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
    defaultFloorCount = 1,
}: CreateFloorMapDialogProps): React.JSX.Element {
    const [floorMapSnapshot, setFloorMapSnapshot] = useState<FloorMap | null>(null);
    const isEditMode = Boolean(floorMapSnapshot || floorMap); // first-paint from prop, fade-stable from snapshot
    const shownFloorMap = floorMapSnapshot ?? floorMap; // snapshot preferred, prop fallback
    const [floorCountOverride, setFloorCountOverride] = useState<1 | 2>();
    const floorCount = shownFloorMap?.secondLevel ? 2 : floorCountOverride ?? (shownFloorMap ? 1 : defaultFloorCount);
    const [colorPickerAnchor, setColorPickerAnchor] = useState<HTMLElement | null>(null);
    const [name, setName] = useState<string>('');
    const [canvasWidth, setCanvasWidth] = useState<string>('900');
    const [canvasHeight, setCanvasHeight] = useState<string>('1300');
    const [gridStep, setGridStep] = useState<string>('24');
    const [backgroundColor, setBackgroundColor] = useState<string>('#333333');
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

    function handleClose(): void {
        if (!isSubmitting) {
            onClose();
        }
    }

    function resetForm(): void {
        setName('');
        setCanvasWidth('900');
        setCanvasHeight('1300');
        setGridStep('24');
        setBackgroundColor('#333333');
        setFieldErrors({});
    }

    function handleReset(): void {
        setFloorCountOverride(undefined);

        if (shownFloorMap) {
            setName(shownFloorMap.name);
            setCanvasWidth(String(shownFloorMap.canvasWidth));
            setCanvasHeight(String(shownFloorMap.canvasHeight));
            setGridStep(String(shownFloorMap.gridStep));
            setBackgroundColor(shownFloorMap.backgroundColor);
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
            setFloorMapSnapshot(floorMap ?? null);
            setFloorCountOverride(undefined);

            if (floorMap) {
                setName(floorMap.name);
                setCanvasWidth(String(floorMap.canvasWidth));
                setCanvasHeight(String(floorMap.canvasHeight));
                setGridStep(String(floorMap.gridStep));
                setBackgroundColor(floorMap.backgroundColor);
            } else {
                resetForm();
            }
            setFieldErrors({});
        }
    }, [open, floorMap]);

    // ── Dirty check: disable Save when nothing changed (edit mode) ──
    const hasChanges = !isEditMode || (
        floorCount !== (shownFloorMap?.secondLevel ? 2 : 1) ||
        name !== shownFloorMap?.name ||
        canvasWidth !== String(shownFloorMap?.canvasWidth) ||
        canvasHeight !== String(shownFloorMap?.canvasHeight) ||
        gridStep !== String(shownFloorMap?.gridStep) ||
        backgroundColor !== shownFloorMap?.backgroundColor
    );

    function handleSubmit(event: React.FormEvent): void {
        event.preventDefault();

        const result = floorMapSchema.safeParse({
            name,
            canvasWidth: canvasWidth === '' ? 0 : parseInt(canvasWidth, 10),
            canvasHeight: canvasHeight === '' ? 0 : parseInt(canvasHeight, 10),
            gridStep: gridStep === '' ? 0 : parseInt(gridStep, 10),
            backgroundColor,
        });

        if (!result.success) {
            const flattened = result.error.flatten().fieldErrors;
            const errors: Record<string, string> = {};

            for (const [field, messages] of Object.entries(flattened)) {
                if (messages && messages.length > 0) {
                    errors[field] = messages[0];
                }
            }

            setFieldErrors(errors);

            return;
        }

        setFieldErrors({});
        // Existing upstairs layouts are managed by the editor and must never be replaced by map settings.
        onSubmit(floorCount === 2 && !shownFloorMap?.secondLevel
            ? {...result.data, secondLevel: createSecondLevel(result.data)}
            : result.data);
    }

    const hexValid = isValidHexColor(backgroundColor);

    // Disable submit until all required fields are valid (mirrors submit-time schema validation)
    const formIsValid = floorMapSchema.safeParse({
        name,
        canvasWidth: canvasWidth === '' ? 0 : parseInt(canvasWidth, 10),
        canvasHeight: canvasHeight === '' ? 0 : parseInt(canvasHeight, 10),
        gridStep: gridStep === '' ? 0 : parseInt(gridStep, 10),
        backgroundColor,
    }).success;

    return (
        <Dialog open={open} onClose={handleClose} maxWidth='xs' fullWidth slotProps={dialogSlotProps} sx={{'& .MuiPaper-root': {borderRadius: '20px'}}}>
            {isSubmitting && (
                <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />
            )}
            <form onSubmit={handleSubmit} noValidate>
                <DialogTitle sx={{px: 3, pt: 2.5}}>
                    <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                        <Box>
                            <Typography
                                variant='h5'
                                sx={{fontWeight: 700, fontSize: '1.25rem', letterSpacing: '-0.02em'}}
                            >
                                {isEditMode ? 'Edit Floor Map' : 'New Floor Map'}
                            </Typography>
                            <Typography variant='body2' sx={{mt: '5px', color: 'text.disabled'}}>
                                {isEditMode
                                    ? `Update details for ${shownFloorMap?.name}.`
                                    : 'Set up a new floor to use it for events.'}
                            </Typography>
                        </Box>
                        <IconButton onClick={handleClose} size='small' disabled={isSubmitting} sx={{color: 'text.disabled'}}>
                            <CloseIcon />
                        </IconButton>
                    </Box>
                </DialogTitle>
                <DialogContent sx={{px: 1.5, py: 1}}>
                    <Stack spacing={2} sx={{mt: 1, '& .MuiTextField-root': {width: '100%'}}}>
                        {/* Name */}
                        <TextField
                            label='Name'
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder='e.g. Main Floor'
                            fullWidth
                            required
                            size='small'
                            disabled={isSubmitting}
                            error={Boolean(fieldErrors.name)}
                            helperText={fieldErrors.name}
                            autoFocus
                        />

                        <FloorCountField label='Number of floors' value={floorCount} onChange={setFloorCountOverride}
                            disabled={isSubmitting || !!shownFloorMap?.secondLevel}/>
                        {/* Canvas Width + Height */}
                        <Grid container spacing={1.5}>
                            <Grid size={{xs: 6}}>
                                <TextField
                                    label='Canvas Width'
                                    type='number'
                                    value={canvasWidth}
                                    onChange={(e) => setCanvasWidth(e.target.value)}
                                    fullWidth
                                    required
                                    size='small'
                                    disabled={isSubmitting}
                                    error={Boolean(fieldErrors.canvasWidth)}
                                    helperText={fieldErrors.canvasWidth}
                                    slotProps={{
                                        htmlInput: {min: 1, step: 1},
                                    }}
                                />
                            </Grid>
                            <Grid size={{xs: 6}}>
                                <TextField
                                    label='Canvas Height'
                                    type='number'
                                    value={canvasHeight}
                                    onChange={(e) => setCanvasHeight(e.target.value)}
                                    fullWidth
                                    required
                                    size='small'
                                    disabled={isSubmitting}
                                    error={Boolean(fieldErrors.canvasHeight)}
                                    helperText={fieldErrors.canvasHeight}
                                    slotProps={{
                                        htmlInput: {min: 1, step: 1},
                                    }}
                                />
                            </Grid>
                        </Grid>

                        {/* Grid Step */}
                        <TextField
                            label='Grid Step'
                            type='number'
                            value={gridStep}
                            onChange={(e) => setGridStep(e.target.value)}
                            fullWidth
                            size='small'
                            disabled={isSubmitting}
                            error={Boolean(fieldErrors.gridStep)}
                            helperText={fieldErrors.gridStep}
                            slotProps={{
                                htmlInput: {min: 1, step: 1},
                            }}
                        />

                        {/* Background Color with clickable swatch */}
                        <Stack direction='row' spacing={1.5} sx={{alignItems: 'center'}}>
                            <TextField
                                label='Background Color'
                                value={backgroundColor}
                                onChange={(e) => setBackgroundColor(e.target.value)}
                                fullWidth
                                size='small'
                                disabled={isSubmitting}
                                error={Boolean(fieldErrors.backgroundColor)}
                                helperText={fieldErrors.backgroundColor}
                                placeholder='#333333'
                            />
                            <Box
                                onClick={handleSwatchClick}
                                sx={{
                                    ...colorSwatchPreviewSx,
                                    bgcolor: hexValid ? backgroundColor : '#666666',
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
                <DialogActions
                    sx={{
                        px: 1.5,
                        pb: 2,
                        pt: 1.5,
                        borderTop: '1px solid',
                        borderColor: 'rgba(255, 255, 255, 0.22)',
                    }}
                >
                    <Button onClick={handleClose} fullWidth variant='outlined' size='small' disabled={isSubmitting}>
                        Cancel
                    </Button>
                    <Button onClick={handleReset} fullWidth variant='outlined' size='small' color='warning' disabled={isSubmitting}>
                        Reset
                    </Button>
                    <Button
                        type='submit'
                        fullWidth
                        variant='contained'
                        size='small'
                        disabled={isSubmitting || !formIsValid || (isEditMode && !hasChanges)}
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
