import React, {useEffect, useRef, useState} from 'react';
import {Button, Grid, Stack, Typography} from '@mui/material';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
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
import type {FloorPlanFile} from '@modules/floorEditor/utils/floorPlanFile';
import {toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';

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
    isSubmitting: saving,
    floorImport,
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
    const picker = useRef<HTMLInputElement>(null);
    const [plan, setPlan] = useState<FloorPlanFile>();
    const [importError, setImportError] = useState<ShownError | null>(null);
    const [busy, setBusy] = useState(false);
    const isSubmitting = saving || busy;

    async function choosePlan(file: File) {
        setBusy(true);
        setImportError(null);

        try {
            const {readFloorPlanFile} = await import('@modules/floorEditor/utils/floorPlanFile');
            const next = await readFloorPlanFile(file);

            setPlan(next);
            setName(next.floor.name);
            setFieldErrors({});
        } catch (error) {
            if (plan) setName('');
            setPlan(undefined);
            setImportError(toShownError(error, 'import-floor'));
        } finally {
            setBusy(false);
        }
    }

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
        setPlan(undefined);
        setImportError(null);
        setFloorCountOverride(undefined);
        setFieldErrors({});
        fillForm(shownFloorMap);
    }

    const filledWith = useRef<{map: FloorMap | null} | null>(null);

    useEffect(() => {
        if (!open) {
            filledWith.current = null;
            setPlan(undefined);
            setImportError(null);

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
    const nameTooLong = Boolean(plan && name.trim().length > 100);
    const isComplete = Boolean(name.trim() && !nameTooLong && (plan ? floorImport : canvasWidth && canvasHeight && gridStep && background));

    const result = floorMapSchema.safeParse({
        name,
        canvasWidth: canvasWidth === '' ? 0 : parseInt(canvasWidth, 10),
        canvasHeight: canvasHeight === '' ? 0 : parseInt(canvasHeight, 10),
        gridStep: gridStep === '' ? 0 : parseInt(gridStep, 10),
        backgroundColor: background ?? backgroundColor,
    });

    async function handleSubmit(): Promise<void> {
        if (plan) {
            if (!isComplete || !floorImport) return;

            setBusy(true);
            setImportError(null);

            try {
                await floorImport.create(plan, name.trim());
                onClose();
            } catch (error) {
                setImportError(toShownError(error, 'create-floor'));
            } finally {
                setBusy(false);
            }

            return;
        }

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
        error: Boolean(fieldErrors[field]) || (field === 'name' && nameTooLong),
        helperText: field === 'name' && nameTooLong ? 'Use at most 100 characters.' : fieldErrors[field],
    });

    return (
        <FormDialog
            open={open}
            title={isEditMode ? 'Edit Floor Map' : 'New Floor Map'}
            description={isEditMode ? `Update details for ${shownFloorMap?.name}.` : 'Set up a new floor to use it for events.'}
            avatar={<GradientAvatar><MapOutlined /></GradientAvatar>}
            busy={isSubmitting}
            closeDisabled={isSubmitting}
            error={importError ?? (plan ? null : submitError)}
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
            <Stack direction={{xs: 'column', sm: 'row'}} spacing={1.5} sx={{alignItems: {sm: 'flex-end'}}}>
                <Stack sx={{flex: 1, minWidth: 0}}>
                    <FormField label='Name' Icon={BadgeOutlined} placeholder='e.g. Main Floor' required autoFocus {...textField('name', name, setName)} />
                </Stack>
                {!isEditMode && floorImport && <>
                    <input type='file' hidden ref={picker} accept='.json,application/json' aria-label='Choose floor JSON'
                        disabled={isSubmitting} onChange={(event) => {
                            const file = event.target.files?.[0];

                            event.target.value = '';

                            if (file) void choosePlan(file);
                        }}/>
                    <Button type='button' variant='outlined' disabled={isSubmitting} startIcon={<UploadFileOutlined/>}
                        onClick={() => picker.current?.click()} sx={{minHeight: 44, borderRadius: '12px', textTransform: 'none'}}>
                        Import floor map
                    </Button>
                </>}
            </Stack>

            {plan ? (
                <Typography role='status' variant='body2'>
                    {plan.floor.secondLevel ? '2 floors' : '1 floor'} · {plan.tables.length} {plan.tables.length === 1 ? 'table' : 'tables'}.
                    {' '}Create saves an inactive copy. Reset clears the import.
                </Typography>
            ) : <Stack spacing={1.5}>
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
                    <FloorBackgroundField hideLabel centered label='Background color' value={backgroundColor} disabled={isSubmitting}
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
            </Stack>}
        </FormDialog>
    );
}

export default CreateFloorMapDialog;
