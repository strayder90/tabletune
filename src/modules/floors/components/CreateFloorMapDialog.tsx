import React, {useEffect, useRef, useState} from 'react';
import {Grid, Stack} from '@mui/material';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import Grid4x4Outlined from '@mui/icons-material/Grid4x4Outlined';
import MapOutlined from '@mui/icons-material/MapOutlined';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined';
import SwapVertOutlined from '@mui/icons-material/SwapVertOutlined';
import {z} from 'zod';

import EntityFormActions from '@modules/app/components/EntityFormActions';
import FloorCountField from '@modules/app/components/FloorCountField';
import FormDialog from '@modules/app/components/FormDialog';
import FormField from '@modules/app/components/FormField';
import FormFieldLabel from '@modules/app/components/FormFieldLabel';
import GradientAvatar from '@modules/app/components/GradientAvatar';
import {FloorBackgroundField} from '@/components/FloorBackgroundField';
import {normalizeHex} from '@/utils/colorPicker';
import {createSecondLevel} from '@/utils/floorLevels';
import type {FloorMap} from '@/types/firestore';
import type {CreateFloorMapDialogProps} from '@modules/floors/types';
import {floorMapSchema} from '@modules/floors/forms/floorMapSchema';

const SECOND_FLOOR_LOCKED = 'You can’t go back to 1 floor, because that would delete the Floor 2 layout and its tables.';

const WHOLE_NUMBER = {htmlInput: {min: 1, step: 1}};

function toFields(map?: FloorMap | null) {
    return {
        name: map?.name ?? '',
        canvasWidth: String(map?.canvasWidth ?? 900),
        canvasHeight: String(map?.canvasHeight ?? 1300),
        gridStep: String(map?.gridStep ?? 24),
        backgroundColor: map?.backgroundColor ?? '#333333',
    };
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

    /** Fills the form with a floor map. With `replaced`, only the fields that still show its values: the others are being edited. */
    function fillForm(map?: FloorMap | null, replaced?: FloorMap | null): void {
        const next = toFields(map);
        const last = replaced && toFields(replaced);
        const fill = (field: keyof typeof next) => (typed: string) => last && typed !== last[field] ? typed : next[field];

        setName(fill('name'));
        setCanvasWidth(fill('canvasWidth'));
        setCanvasHeight(fill('canvasHeight'));
        setGridStep(fill('gridStep'));
        setBackgroundColor(fill('backgroundColor'));
    }

    function handleReset(): void {
        setFloorCountOverride(undefined);
        setFieldErrors({});
        fillForm(shownFloorMap);
    }

    const filledWith = useRef<{map: FloorMap | null} | null>(null);

    useEffect(() => {
        if (!open) {
            filledWith.current = null;

            return;
        }

        const map = floorMap ?? null;
        const shown = filledWith.current?.map;

        filledWith.current = {map};
        setFloorMapSnapshot(map);

        // A colleague saved the floor map that is open here.
        if (map && shown?.id === map.id) {
            fillForm(map, shown);

            return;
        }

        setFloorCountOverride(undefined);
        setFieldErrors({});
        fillForm(map);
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

    const background = normalizeHex(backgroundColor);
    // Wrong sizes are explained when the form is submitted. The colour field says at once what is wrong with it.
    const isComplete = Boolean(name.trim() && canvasWidth && canvasHeight && gridStep && background);

    const result = floorMapSchema.safeParse({
        name,
        canvasWidth: canvasWidth === '' ? 0 : parseInt(canvasWidth, 10),
        canvasHeight: canvasHeight === '' ? 0 : parseInt(canvasHeight, 10),
        gridStep: gridStep === '' ? 0 : parseInt(gridStep, 10),
        backgroundColor: background ?? backgroundColor,
    });

    function handleSubmit(): void {
        if (!result.success) {
            const flattened = z.flattenError(result.error).fieldErrors;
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

    const textField = (field: string, value: string, setValue: (_value: string) => void) => ({
        value,
        onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            setValue(event.target.value);
            setFieldErrors(({[field]: _fixed, ...others}) => others);
        },
        disabled: isSubmitting,
        error: Boolean(fieldErrors[field]),
        helperText: fieldErrors[field],
    });

    return (
        <FormDialog
            open={open}
            title={isEditMode ? 'Edit Floor Map' : 'New Floor Map'}
            description={isEditMode ? `Update details for ${shownFloorMap?.name}.` : 'Set up a new floor to use it for events.'}
            avatar={<GradientAvatar><MapOutlined /></GradientAvatar>}
            busy={isSubmitting}
            closeDisabled={isSubmitting}
            error={submitError}
            onClose={handleClose}
            onSubmit={handleSubmit}
            actions={(
                <EntityFormActions
                    editing={isEditMode}
                    submitting={isSubmitting}
                    saveDisabled={isSubmitting || !isComplete || !hasChanges}
                    onClose={handleClose}
                    onReset={handleReset}
                />
            )}
        >
            <FormField label='Name' Icon={BadgeOutlined} placeholder='e.g. Main Floor' required autoFocus {...textField('name', name, setName)} />

            <Grid container spacing={1.5}>
                <Grid size={{xs: 6, sm: 4}}>
                    <FormField label='Canvas Width' Icon={SwapHorizOutlined} type='number' required slotProps={WHOLE_NUMBER}
                        {...textField('canvasWidth', canvasWidth, setCanvasWidth)} />
                </Grid>
                <Grid size={{xs: 6, sm: 4}}>
                    <FormField label='Canvas Height' Icon={SwapVertOutlined} type='number' required slotProps={WHOLE_NUMBER}
                        {...textField('canvasHeight', canvasHeight, setCanvasHeight)} />
                </Grid>
                <Grid size={{xs: 12, sm: 4}}>
                    <FormField label='Grid Step' Icon={Grid4x4Outlined} type='number' slotProps={WHOLE_NUMBER}
                        {...textField('gridStep', gridStep, setGridStep)} />
                </Grid>
            </Grid>

            <Stack>
                <FormFieldLabel Icon={PaletteOutlined}>Background color</FormFieldLabel>
                <FloorBackgroundField hideLabel label='Background color' value={backgroundColor} disabled={isSubmitting}
                    onChange={setBackgroundColor} onDraftChange={setBackgroundColor} />
            </Stack>

            <FloorCountField
                label='Number of floors'
                description='Floors drawn on this map.'
                value={floorCount}
                onChange={setFloorCountOverride}
                disabled={isSubmitting || Boolean(shownFloorMap?.secondLevel)}
                info={shownFloorMap?.secondLevel ? SECOND_FLOOR_LOCKED : undefined}
            />
        </FormDialog>
    );
}

export default CreateFloorMapDialog;
