import {useCallback, useEffect, useState, type JSX} from 'react';
import {Alert, Box, Button, Chip, CircularProgress, Divider, IconButton, MenuItem, Paper, TextField, Typography} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

import {useTable, useUpdateTable, useDeleteTable} from '@/hooks/tables.hooks';
import type {TableShape} from '@/types/firestore';

import {DEFAULT_STATUS_COLORS, LIBRARY_TABLE_TEMPLATES} from '../utils/tableUtils';
import {snapToGrid} from '../utils/snapUtils';
import type {PropertiesPanelProps} from '../types';
import {
    panelPaperSx,
    panelHeaderSx,
    panelContentSx,
    sectionLabelSx,
    deleteButtonSx,
} from './PropertiesPanel.styles';

/**
 * Right-side properties panel for editing a selected table.
 *
 * Displays editable fields for label, capacity, shape, position, and dimensions,
 * a read-only status chip, and a delete button.
 *
 * Text/number fields use a save-on-blur pattern (no mutation on keystroke)
 * to avoid unbounded Firestore writes. The shape Select uses immediate mutation
 * since it's a single change event.
 */
function PropertiesPanel({tableId, gridStep, onClose}: PropertiesPanelProps): JSX.Element {
    const {data: table, isLoading, isError} = useTable(tableId);
    const updateTable = useUpdateTable();
    const deleteTable = useDeleteTable();
    const [deleteError, setDeleteError] = useState<string | null>(null);

    // ── Local state for save-on-blur fields ──
    const [localLabel, setLocalLabel] = useState('');
    const [localCapacity, setLocalCapacity] = useState('1');
    const [localX, setLocalX] = useState('0');
    const [localY, setLocalY] = useState('0');
    const [localWidth, setLocalWidth] = useState('0');
    const [localHeight, setLocalHeight] = useState('0');

    // Sync local state when server data refreshes
    useEffect(() => {
        setLocalLabel(table?.label ?? '');
        setLocalCapacity(String(table?.capacity ?? 1));
        setLocalX(String(table?.positionX ?? 0));
        setLocalY(String(table?.positionY ?? 0));
        setLocalWidth(String(table?.width ?? 0));
        setLocalHeight(String(table?.height ?? 0));
    }, [table?.label, table?.capacity, table?.positionX, table?.positionY, table?.width, table?.height]);

    // Reset delete error when a different table is selected
    useEffect(() => {
        setDeleteError(null);
    }, [tableId]);

    // ── Save-on-blur handlers ──

    const handleLabelBlur = useCallback(() => {
        if (localLabel !== table?.label) {
            updateTable.mutate({tableId, data: {label: localLabel}});
        }
    }, [localLabel, table?.label, updateTable, tableId]);

    const handleCapacityBlur = useCallback(() => {
        const raw = parseInt(localCapacity, 10);
        const clamped = Number.isNaN(raw) ? 1 : Math.min(20, Math.max(1, raw));
        const clampedStr = String(clamped);
        setLocalCapacity(clampedStr);

        if (clamped !== table?.capacity) {
            updateTable.mutate({tableId, data: {capacity: clamped}});
        }
    }, [localCapacity, table?.capacity, updateTable, tableId]);

    const handleShapeChange = useCallback(
        (e: {target: {value: unknown}}) => {
            const newShape = e.target.value as TableShape;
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
            }
        },
        [updateTable, tableId]
    );

    const handleXBlur = useCallback(() => {
        const raw = parseInt(localX, 10);
        const snapped = snapToGrid(Number.isNaN(raw) ? 0 : raw, gridStep);
        const snappedStr = String(snapped);
        setLocalX(snappedStr);

        if (snapped !== table?.positionX) {
            updateTable.mutate({tableId, data: {positionX: snapped}});
        }
    }, [localX, table?.positionX, updateTable, tableId, gridStep]);

    const handleYBlur = useCallback(() => {
        const raw = parseInt(localY, 10);
        const snapped = snapToGrid(Number.isNaN(raw) ? 0 : raw, gridStep);
        const snappedStr = String(snapped);
        setLocalY(snappedStr);

        if (snapped !== table?.positionY) {
            updateTable.mutate({tableId, data: {positionY: snapped}});
        }
    }, [localY, table?.positionY, updateTable, tableId, gridStep]);

    const handleWidthBlur = useCallback(() => {
        const raw = parseInt(localWidth, 10);
        let value = Number.isNaN(raw) ? 0 : raw;
        value = snapToGrid(value, gridStep);
        value = Math.max(value, 1);
        const strVal = String(value);
        setLocalWidth(strVal);

        if (value !== table?.width) {
            updateTable.mutate({tableId, data: {width: value}});
        }
    }, [localWidth, table?.width, updateTable, tableId, gridStep]);

    const handleHeightBlur = useCallback(() => {
        const raw = parseInt(localHeight, 10);
        let value = Number.isNaN(raw) ? 0 : raw;
        value = snapToGrid(value, gridStep);
        value = Math.max(value, 1);
        const strVal = String(value);
        setLocalHeight(strVal);

        if (value !== table?.height) {
            updateTable.mutate({tableId, data: {height: value}});
        }
    }, [localHeight, table?.height, updateTable, tableId, gridStep]);

    const handleDelete = useCallback(() => {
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
    }, [deleteTable, tableId, onClose]);

    // ── Loading state ──
    if (isLoading) {
        return (
            <Paper sx={panelPaperSx}>
                <Box sx={panelHeaderSx}>
                    <Typography variant='subtitle2'>Table Properties</Typography>
                    <IconButton size='small' onClick={onClose} aria-label='close properties panel'>
                        <CloseIcon fontSize='small' />
                    </IconButton>
                </Box>
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1}}>
                    <CircularProgress size={24} aria-label='Loading table properties' />
                </Box>
            </Paper>
        );
    }

    // ── Error state ──
    if (isError || !table) {
        return (
            <Paper sx={panelPaperSx}>
                <Box sx={panelHeaderSx}>
                    <Typography variant='subtitle2'>Table Properties</Typography>
                    <IconButton size='small' onClick={onClose} aria-label='close properties panel'>
                        <CloseIcon fontSize='small' />
                    </IconButton>
                </Box>
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, px: 2}}>
                    <Typography variant='body2' color='text.secondary' role='alert'>
                        Failed to load table data
                    </Typography>
                </Box>
            </Paper>
        );
    }

    const statusColors = DEFAULT_STATUS_COLORS[table.status];
    const isRound = table.shape === 'round';

    return (
        <Paper sx={panelPaperSx}>
            {/* Header */}
            <Box sx={panelHeaderSx}>
                <Typography variant='subtitle2'>Table Properties</Typography>
                <IconButton size='small' onClick={onClose} aria-label='close properties panel'>
                    <CloseIcon fontSize='small' />
                </IconButton>
            </Box>

            {/* Content */}
            <Box sx={panelContentSx}>
                {/* ── Identity ── */}
                <Box>
                    <Typography sx={sectionLabelSx}>Identity</Typography>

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
                </Box>

                <Divider />

                {/* ── Transform ── */}
                <Box>
                    <Typography sx={sectionLabelSx}>Transform</Typography>

                    <Box sx={{display: 'flex', gap: 1}}>
                        <TextField
                            label='X'
                            type='number'
                            value={localX}
                            onChange={(e) => setLocalX(e.target.value)}
                            onBlur={handleXBlur}
                            size='small'
                            variant='outlined'
                            sx={{flex: 1}}
                        />
                        <TextField
                            label='Y'
                            type='number'
                            value={localY}
                            onChange={(e) => setLocalY(e.target.value)}
                            onBlur={handleYBlur}
                            size='small'
                            variant='outlined'
                            sx={{flex: 1}}
                        />
                    </Box>

                    {!isRound && (
                        <Box sx={{display: 'flex', gap: 1, mt: 2}}>
                        <TextField
                            label='W'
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
                            label='H'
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
                    )}
                </Box>

                <Divider />

                {/* ── Status ── */}
                <Box>
                    <Typography sx={sectionLabelSx}>Status</Typography>
                    <Chip
                        label={table.status.charAt(0).toUpperCase() + table.status.slice(1)}
                        sx={{
                            bgcolor: statusColors.fill,
                            color: statusColors.text,
                            borderColor: statusColors.stroke,
                            fontWeight: 600,
                        }}
                        variant='outlined'
                        size='small'
                    />
                </Box>

                <Divider />

                {/* ── Actions ── */}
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
                    >
                        Delete Table
                    </Button>
                </Box>
            </Box>
        </Paper>
    );
}

export default PropertiesPanel;
