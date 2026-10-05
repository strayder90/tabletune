import {useCallback, useEffect, useState, type JSX} from 'react';
import {Alert, Box, Button, CircularProgress, Divider, MenuItem, Paper, TextField, Typography} from '@mui/material';

import {useTable, useUpdateTable, useDeleteTable} from '@/hooks/tables.hooks';
import {useUpdateFloorMap} from '@/hooks/floorMaps.hooks';
import type {TableShape} from '@/types/firestore';
import {LIBRARY_TABLE_TEMPLATES} from '@modules/floorEditor/utils/tableUtils';
import {snapToGrid} from '@modules/floorEditor/utils/snapUtils';
import type {PropertiesPanelProps} from '@modules/floorEditor/types';

import {
    panelPaperSx,
    panelHeaderSx,
    panelContentSx,
    sectionLabelSx,
    deleteButtonSx,
    floorSettingsSectionSx,
    presetColorGridSx,
    colorSwatchSx,
} from './PropertiesPanel.styles';

const HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

const PRESET_COLORS = [
    {hex: '#333333', label: 'Dark Gray'},
    {hex: '#1a1a1a', label: 'Near Black'},
    {hex: '#2d2d2d', label: 'Medium Dark'},
    {hex: '#3d3d3d', label: 'Lighter Dark'},
    {hex: '#1e3a5f', label: 'Deep Blue'},
    {hex: '#3d1e1e', label: 'Deep Red'},
    {hex: '#1e3d1e', label: 'Deep Green'},
    {hex: '#4a2d1e', label: 'Warm Brown'},
];

/**
 * Right-side properties panel for the floor editor.
 *
 * Always visible. Shows Floor Settings at the top (Width, Height, Background +
 * preset color swatches). When a table is selected (tableId is provided),
 * also shows Element Properties below a divider.
 *
 * Floor Settings use save-on-blur pattern via useUpdateFloorMap.
 * Element Properties use save-on-blur via useUpdateTable.
 *
 * Phase 2 RBAC: every mutating control is hidden when its bit is absent
 * (`canUpdateFloor` / `canUpdateTable` / `canDeleteTable`). The panel is
 * structural — it is also the read-only view of the current selection — so it
 * stays mounted and shows the values, minus the controls that would write.
 */
function PropertiesPanel({
    tableId,
    floorMapId,
    gridStep,
    roomWidth,
    roomHeight,
    backgroundColor,
    onClose,
    onFloorMapChange,
    canUpdateFloor = false,
    canUpdateTable = false,
    canDeleteTable = false,
}: PropertiesPanelProps): JSX.Element {
    const updateFloorMap = useUpdateFloorMap();

    // ── Floor Settings local state ──
    const [localWidth, setLocalWidth] = useState(String(roomWidth));
    const [localHeight, setLocalHeight] = useState(String(roomHeight));
    const [localBgColor, setLocalBgColor] = useState(backgroundColor);

    // Floor settings error state (F2)
    const [floorSettingsError, setFloorSettingsError] = useState<string | null>(null);

    // Sync floor settings when props change
    useEffect(() => {
        setLocalWidth(String(roomWidth));
    }, [roomWidth]);

    useEffect(() => {
        setLocalHeight(String(roomHeight));
    }, [roomHeight]);

    useEffect(() => {
        setLocalBgColor(backgroundColor);
    }, [backgroundColor]);

    // ── Floor Settings handlers ──

    const handleWidthBlur = useCallback(() => {
        const raw = parseInt(localWidth, 10);
        const value = Number.isNaN(raw) ? roomWidth : Math.max(1, raw);
        const strVal = String(value);
        setLocalWidth(strVal);

        if (value !== roomWidth) {
            updateFloorMap.mutate(
                {mapId: floorMapId, data: {canvasWidth: value}},
                {
                    onError: (err: Error) => {
                        setFloorSettingsError(err?.message || 'Failed to update floor width');
                    },
                }
            );
            onFloorMapChange?.();
        }
    }, [localWidth, roomWidth, updateFloorMap, floorMapId, onFloorMapChange]);

    const handleHeightBlur = useCallback(() => {
        const raw = parseInt(localHeight, 10);
        const value = Number.isNaN(raw) ? roomHeight : Math.max(1, raw);
        const strVal = String(value);
        setLocalHeight(strVal);

        if (value !== roomHeight) {
            updateFloorMap.mutate(
                {mapId: floorMapId, data: {canvasHeight: value}},
                {
                    onError: (err: Error) => {
                        setFloorSettingsError(err?.message || 'Failed to update floor height');
                    },
                }
            );
            onFloorMapChange?.();
        }
    }, [localHeight, roomHeight, updateFloorMap, floorMapId, onFloorMapChange]);

    const handleBgColorBlur = useCallback(() => {
        const trimmed = localBgColor.trim();

        if (!HEX_REGEX.test(trimmed)) {
            // Reset to previous valid value
            setLocalBgColor(backgroundColor);

            return;
        }

        if (trimmed !== backgroundColor) {
            updateFloorMap.mutate(
                {mapId: floorMapId, data: {backgroundColor: trimmed}},
                {
                    onError: (err: Error) => {
                        setFloorSettingsError(err?.message || 'Failed to update floor background');
                    },
                }
            );
            onFloorMapChange?.();
        }
    }, [localBgColor, backgroundColor, updateFloorMap, floorMapId, onFloorMapChange]);

    const handlePresetClick = useCallback(
        (hex: string) => {
            setLocalBgColor(hex);

            if (hex !== backgroundColor) {
                updateFloorMap.mutate(
                    {mapId: floorMapId, data: {backgroundColor: hex}},
                    {
                        onError: (err: Error) => {
                            setFloorSettingsError(err?.message || 'Failed to update floor background');
                        },
                    }
                );
                onFloorMapChange?.();
            }
        },
        [backgroundColor, updateFloorMap, floorMapId, onFloorMapChange]
    );

    // ── Element Properties state (only when tableId is set) ──

    const {data: table, isLoading: isTableLoading, isError: isTableError} = useTable(tableId ?? '');
    const updateTable = useUpdateTable();
    const deleteTable = useDeleteTable();
    const [deleteError, setDeleteError] = useState<string | null>(null);

    // Element local state
    const [localLabel, setLocalLabel] = useState('');
    const [localCapacity, setLocalCapacity] = useState('1');
    const [localElemX, setLocalElemX] = useState('0');
    const [localElemY, setLocalElemY] = useState('0');
    const [localElemWidth, setLocalElemWidth] = useState('0');
    const [localElemHeight, setLocalElemHeight] = useState('0');

    // Sync local state when server data refreshes
    useEffect(() => {
        setLocalLabel(table?.label ?? '');
        setLocalCapacity(String(table?.capacity ?? 1));
        setLocalElemX(String(table?.positionX ?? 0));
        setLocalElemY(String(table?.positionY ?? 0));
        setLocalElemWidth(String(table?.width ?? 0));
        setLocalElemHeight(String(table?.height ?? 0));
    }, [table?.label, table?.capacity, table?.positionX, table?.positionY, table?.width, table?.height]);

    // Reset delete error when a different table is selected
    useEffect(() => {
        setDeleteError(null);
    }, [tableId]);

    // ── Element Properties save-on-blur handlers ──

    const handleLabelBlur = useCallback(() => {
        if (!tableId || localLabel !== table?.label) {
            updateTable.mutate({tableId: tableId!, data: {label: localLabel}});
            onFloorMapChange?.();
        }
    }, [localLabel, table?.label, updateTable, tableId, onFloorMapChange]);

    const handleCapacityBlur = useCallback(() => {
        if (!tableId) return;

        const raw = parseInt(localCapacity, 10);
        const clamped = Number.isNaN(raw) ? 1 : Math.min(20, Math.max(1, raw));
        const clampedStr = String(clamped);
        setLocalCapacity(clampedStr);

        if (clamped !== table?.capacity) {
            updateTable.mutate({tableId, data: {capacity: clamped}});
            onFloorMapChange?.();
        }
    }, [localCapacity, table?.capacity, updateTable, tableId, onFloorMapChange]);

    const handleShapeChange = useCallback(
        (e: {target: {value: unknown}}) => {
            if (!tableId) return;

            const rawValue = e.target.value;
            const TABLE_SHAPES: readonly TableShape[] = ['round', 'square', 'rectangle', 'vip_booth'];
            const newShape = TABLE_SHAPES.find((s) => s === rawValue);

            if (!newShape) return;

            const template = LIBRARY_TABLE_TEMPLATES.find((t) => t.shape === newShape);

            if (template) {
                updateTable.mutate({
                    tableId,
                    data: {
                        shape: newShape,
                        width: template.defaultWidth,
                        height: template.defaultHeight,
                    },
                });
                onFloorMapChange?.();
            }
        },
        [updateTable, tableId, onFloorMapChange]
    );

    const handleElemXBlur = useCallback(() => {
        if (!tableId) return;

        const raw = parseInt(localElemX, 10);
        const snapped = snapToGrid(Number.isNaN(raw) ? 0 : raw, gridStep);
        const snappedStr = String(snapped);
        setLocalElemX(snappedStr);

        if (snapped !== table?.positionX) {
            updateTable.mutate({tableId, data: {positionX: snapped}});
            onFloorMapChange?.();
        }
    }, [localElemX, table?.positionX, updateTable, tableId, gridStep, onFloorMapChange]);

    const handleElemYBlur = useCallback(() => {
        if (!tableId) return;

        const raw = parseInt(localElemY, 10);
        const snapped = snapToGrid(Number.isNaN(raw) ? 0 : raw, gridStep);
        const snappedStr = String(snapped);
        setLocalElemY(snappedStr);

        if (snapped !== table?.positionY) {
            updateTable.mutate({tableId, data: {positionY: snapped}});
            onFloorMapChange?.();
        }
    }, [localElemY, table?.positionY, updateTable, tableId, gridStep, onFloorMapChange]);

    const handleElemWidthBlur = useCallback(() => {
        if (!tableId) return;

        const raw = parseInt(localElemWidth, 10);
        let value = Number.isNaN(raw) ? 0 : raw;
        value = snapToGrid(value, gridStep);
        value = Math.max(value, 1);
        const strVal = String(value);
        setLocalElemWidth(strVal);

        if (value !== table?.width) {
            updateTable.mutate({tableId, data: {width: value}});
            onFloorMapChange?.();
        }
    }, [localElemWidth, table?.width, updateTable, tableId, gridStep, onFloorMapChange]);

    const handleElemHeightBlur = useCallback(() => {
        if (!tableId) return;

        const raw = parseInt(localElemHeight, 10);
        let value = Number.isNaN(raw) ? 0 : raw;
        value = snapToGrid(value, gridStep);
        value = Math.max(value, 1);
        const strVal = String(value);
        setLocalElemHeight(strVal);

        if (value !== table?.height) {
            updateTable.mutate({tableId, data: {height: value}});
            onFloorMapChange?.();
        }
    }, [localElemHeight, table?.height, updateTable, tableId, gridStep, onFloorMapChange]);

    const handleDelete = useCallback(() => {
        if (!tableId) return;

        deleteTable.mutate(
            {tableId},
            {
                onSuccess: () => {
                    onClose();
                },
                onError: (err) => {
                    setDeleteError(err?.message || 'Failed to delete table');
                },
            }
        );
        onFloorMapChange?.();
    }, [deleteTable, tableId, onClose, onFloorMapChange]);

    // ── Render ──

    return (
        <Paper sx={panelPaperSx}>
            {/* Header */}
            <Box sx={panelHeaderSx}>
                <Typography variant='subtitle2'>Properties</Typography>
            </Box>

            {/* Content */}
            <Box sx={panelContentSx}>
                {/* ══════ Floor Settings ══════ */}
                {canUpdateFloor ? (
                    <Box sx={floorSettingsSectionSx}>
                        <Typography sx={sectionLabelSx}>Floor Settings</Typography>

                        {/* Width / Height */}
                        <Box sx={{display: 'flex', gap: 1}}>
                            <TextField
                                label='Width'
                                type='number'
                                value={localWidth}
                                onChange={(e) => setLocalWidth(e.target.value)}
                                onBlur={handleWidthBlur}
                                size='small'
                                variant='outlined'
                                sx={{flex: 1}}
                                slotProps={{htmlInput: {min: 1}}}
                            />
                            <TextField
                                label='Height'
                                type='number'
                                value={localHeight}
                                onChange={(e) => setLocalHeight(e.target.value)}
                                onBlur={handleHeightBlur}
                                size='small'
                                variant='outlined'
                                sx={{flex: 1}}
                                slotProps={{htmlInput: {min: 1}}}
                            />
                        </Box>

                        {/* Background hex input */}
                        <TextField
                            label='Background'
                            value={localBgColor}
                            onChange={(e) => setLocalBgColor(e.target.value)}
                            onBlur={handleBgColorBlur}
                            fullWidth
                            size='small'
                            variant='outlined'
                            placeholder='#333333'
                            slotProps={{htmlInput: {maxLength: 7}}}
                        />

                        {/* Preset Colors */}
                        <Box>
                            <Typography variant='caption' color='text.secondary' sx={{mb: 0.5, display: 'block'}}>
                                Preset Colors
                            </Typography>
                            <Box sx={presetColorGridSx}>
                                {PRESET_COLORS.map((color) => (
                                    <Box
                                        key={color.hex}
                                        sx={colorSwatchSx(color.hex, localBgColor.toLowerCase() === color.hex)}
                                        onClick={() => handlePresetClick(color.hex)}
                                        role='button'
                                        aria-label={color.label}
                                        data-testid={`preset-color-${color.hex.replace('#', '')}`}
                                    />
                                ))}
                            </Box>
                        </Box>

                        {/* Floor settings error alert (F2) */}
                        {floorSettingsError && (
                            <Alert severity='error' onClose={() => setFloorSettingsError(null)} sx={{mt: 1}} role='alert'>
                                {floorSettingsError}
                            </Alert>
                        )}
                    </Box>
                ) : (
                    /* Read-only: the floor dimensions stay visible, the
                       controls that would write them do not render. */
                    <Box sx={floorSettingsSectionSx}>
                        <Typography sx={sectionLabelSx}>Floor Settings</Typography>
                        <Typography variant='body2' color='text.disabled'>
                            {roomWidth} × {roomHeight}
                        </Typography>
                        <Typography variant='caption' color='text.disabled' sx={{display: 'block'}}>
                            You do not have permission to change floor settings.
                        </Typography>
                    </Box>
                )}

                {tableId && (
                    <>
                        <Divider />

                        {/* ══════ Element Properties ══════ */}

                        {/* ── Loading state ── */}
                        {isTableLoading && (
                            <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'center', py: 2}}>
                                <CircularProgress size={24} aria-label='Loading table properties' />
                            </Box>
                        )}

                        {/* ── Error state ── */}
                        {(isTableError || (!isTableLoading && !table)) && (
                            <Box sx={{px: 2}}>
                                <Typography variant='body2' color='text.secondary' role='alert'>
                                    Failed to load table data
                                </Typography>
                            </Box>
                        )}

                        {/* ── Table data ── */}
                        {table && !isTableLoading && !isTableError && (
                            <>
                                {/* ── Identity ── */}
                                <Box>
                                    <Typography sx={sectionLabelSx}>Identity</Typography>

                                    {canUpdateTable ? (
                                        <>
                                            <TextField
                                                label='Label'
                                                value={localLabel}
                                                onChange={(e) => setLocalLabel(e.target.value)}
                                                onBlur={handleLabelBlur}
                                                fullWidth
                                                size='small'
                                                variant='outlined'
                                            />

                                            <Box sx={{mt: 2}}>
                                                <TextField
                                                    label='Capacity'
                                                    type='number'
                                                    value={localCapacity}
                                                    onChange={(e) => setLocalCapacity(e.target.value)}
                                                    onBlur={handleCapacityBlur}
                                                    fullWidth
                                                    size='small'
                                                    variant='outlined'
                                                    slotProps={{htmlInput: {min: 1, max: 20}}}
                                                />
                                            </Box>

                                            <Box sx={{mt: 2}}>
                                                <TextField
                                                    label='Shape'
                                                    value={table.shape}
                                                    onChange={handleShapeChange}
                                                    fullWidth
                                                    size='small'
                                                    variant='outlined'
                                                    select
                                                >
                                                    {LIBRARY_TABLE_TEMPLATES.map((t) => (
                                                        <MenuItem key={t.shape} value={t.shape}>
                                                            {t.label}
                                                        </MenuItem>
                                                    ))}
                                                </TextField>
                                            </Box>
                                        </>
                                    ) : (
                                        /* Read-only: the current values stay
                                           visible, the save-on-blur fields that
                                           would write them do not. */
                                        <>
                                            <Typography variant='body2' color='text.secondary'>
                                                {table.label}
                                            </Typography>
                                            <Typography variant='caption' color='text.disabled' sx={{display: 'block'}}>
                                                {table.shape} · {table.capacity} seats
                                            </Typography>
                                        </>
                                    )}
                                </Box>

                                <Divider />

                                {/* ── Transform ── */}
                                <Box>
                                    <Typography sx={sectionLabelSx}>Transform</Typography>

                                    {canUpdateTable ? (
                                        <>
                                            <Box sx={{display: 'flex', gap: 1}}>
                                                <TextField
                                                    label='X'
                                                    type='number'
                                                    value={localElemX}
                                                    onChange={(e) => setLocalElemX(e.target.value)}
                                                    onBlur={handleElemXBlur}
                                                    size='small'
                                                    variant='outlined'
                                                    sx={{flex: 1}}
                                                />
                                                <TextField
                                                    label='Y'
                                                    type='number'
                                                    value={localElemY}
                                                    onChange={(e) => setLocalElemY(e.target.value)}
                                                    onBlur={handleElemYBlur}
                                                    size='small'
                                                    variant='outlined'
                                                    sx={{flex: 1}}
                                                />
                                            </Box>

                                            {table.shape !== 'round' && (
                                                <Box sx={{display: 'flex', gap: 1, mt: 2}}>
                                                    <TextField
                                                        label='W'
                                                        type='number'
                                                        value={localElemWidth}
                                                        onChange={(e) => setLocalElemWidth(e.target.value)}
                                                        onBlur={handleElemWidthBlur}
                                                        size='small'
                                                        variant='outlined'
                                                        sx={{flex: 1}}
                                                        slotProps={{htmlInput: {min: 1}}}
                                                    />
                                                    <TextField
                                                        label='H'
                                                        type='number'
                                                        value={localElemHeight}
                                                        onChange={(e) => setLocalElemHeight(e.target.value)}
                                                        onBlur={handleElemHeightBlur}
                                                        size='small'
                                                        variant='outlined'
                                                        sx={{flex: 1}}
                                                        slotProps={{htmlInput: {min: 1}}}
                                                    />
                                                </Box>
                                            )}
                                        </>
                                    ) : (
                                        <Typography variant='body2' color='text.secondary'>
                                            {table.positionX}, {table.positionY} · {table.width} × {table.height}
                                        </Typography>
                                    )}
                                </Box>

                                <Divider />

                                {/* ── Actions ── */}
                                {canDeleteTable && (
                                    <Box sx={deleteButtonSx}>
                                        {deleteError && (
                                            <Alert severity='error' onClose={() => setDeleteError(null)} sx={{mb: 1}} role='alert'>
                                                {deleteError}
                                            </Alert>
                                        )}
                                        <Button
                                            color='error'
                                            variant='outlined'
                                            fullWidth
                                            onClick={handleDelete}
                                            disabled={deleteTable.isPending}
                                        >
                                            {deleteTable.isPending ? 'Deleting...' : 'Delete Table'}
                                        </Button>
                                    </Box>
                                )}
                            </>
                        )}
                    </>
                )}
            </Box>
        </Paper>
    );
}

export default PropertiesPanel;
