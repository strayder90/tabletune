import React, {useEffect, useState} from 'react';
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Grid,
    IconButton,
    LinearProgress,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import {Close as CloseIcon} from '@mui/icons-material';

import AppBanner from '@modules/app/components/AppBanner';
import {dialogSlotProps} from '@constants';
import {FloorBackgroundField} from '@/components/FloorBackgroundField';
import {FloorCountField} from '@/components/FloorCountField';
import {normalizeHex} from '@/utils/colorPicker';
import {createSecondLevel} from '@/utils/floorLevels';
import type {FloorMap} from '@/types/firestore';
import type {CreateFloorMapDialogProps} from '@modules/floors/types';
import {floorMapSchema} from '@modules/floors/forms/floorMapSchema';

const SECOND_FLOOR_LOCKED = 'You can’t go back to 1 floor, because that would delete the Floor 2 layout and its tables.';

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

    function fillForm(map?: FloorMap | null): void {
        setName(map?.name ?? '');
        setCanvasWidth(String(map?.canvasWidth ?? 900));
        setCanvasHeight(String(map?.canvasHeight ?? 1300));
        setGridStep(String(map?.gridStep ?? 24));
        setBackgroundColor(map?.backgroundColor ?? '#333333');
        setFieldErrors({});
    }

    function handleReset(): void {
        setFloorCountOverride(undefined);
        fillForm(shownFloorMap);
    }

    useEffect(() => {
        if (open) {
            setFloorMapSnapshot(floorMap ?? null);
            setFloorCountOverride(undefined);
            fillForm(floorMap);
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

    // Also disables submit until every field is valid.
    const result = floorMapSchema.safeParse({
        name,
        canvasWidth: canvasWidth === '' ? 0 : parseInt(canvasWidth, 10),
        canvasHeight: canvasHeight === '' ? 0 : parseInt(canvasHeight, 10),
        gridStep: gridStep === '' ? 0 : parseInt(gridStep, 10),
        backgroundColor: normalizeHex(backgroundColor) ?? backgroundColor,
    });

    function handleSubmit(event: React.FormEvent): void {
        event.preventDefault();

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

                        <FloorBackgroundField label='Background color' value={backgroundColor} disabled={isSubmitting}
                            onChange={setBackgroundColor} onDraftChange={setBackgroundColor}/>
                        <FloorCountField label='Number of floors' value={floorCount} onChange={setFloorCountOverride}
                            disabled={isSubmitting || !!shownFloorMap?.secondLevel}
                            info={shownFloorMap?.secondLevel ? SECOND_FLOOR_LOCKED : undefined}/>

                        {/* Submit error */}
                        {submitError ? (
                            <AppBanner severity='error'>{submitError}</AppBanner>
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
                        disabled={isSubmitting || !result.success || (isEditMode && !hasChanges)}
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
