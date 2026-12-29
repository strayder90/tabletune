import {memo, useEffect, useMemo, useState} from 'react';
import {Box, Button, Checkbox, FormControlLabel, TextField, ToggleButton, ToggleButtonGroup, Typography} from '@mui/material';
import Checklist from '@mui/icons-material/Checklist';

import type {Table} from '@/types/firestore';
import {planTableCopies, planTableRenumber, type LayoutChanges, type LayoutPreview} from '@modules/floorEditor/utils/tableLayout';

import {InspectorSection} from './InspectorSection';

type Mode = 'row' | 'grid' | 'renumber';

export const TableLayoutPanel = memo(function TableLayoutPanel({tables, allTables = tables, selectedId, roomWidth, roomHeight, canCreate, canUpdate, onPreview, onApply}: {
    allTables?: Table[];
    tables: Table[]; selectedId: string | null; roomWidth: number; roomHeight: number; canCreate: boolean; canUpdate: boolean;
    onPreview: (preview: LayoutPreview | null) => void; onApply: (changes: LayoutChanges) => void;
}) {
    const [open, setOpen] = useState(false);
    const [mode, setMode] = useState<Mode>(canCreate ? 'row' : 'renumber');
    const [direction, setDirection] = useState<'horizontal' | 'vertical'>('horizontal');
    const [total, setTotal] = useState('3');
    const [rows, setRows] = useState('2');
    const [columns, setColumns] = useState('2');
    const [gapX, setGapX] = useState('24');
    const [gapY, setGapY] = useState('24');
    const [prefix, setPrefix] = useState('T');
    const [start, setStart] = useState('1');
    const [scope, setScope] = useState<'selected' | 'all'>('selected');
    const [selected, setSelected] = useState<string[]>(selectedId ? [selectedId] : []);
    const [tableListOpen, setTableListOpen] = useState(false);
    const [search, setSearch] = useState('');
    const plan = useMemo(() => {
        if (!open) return {error: ''};

        if (mode === 'renumber') return planTableRenumber(tables, scope === 'all' ? tables.map(({id}) => id) : selected, prefix, Number(start), allTables);
        const r = mode === 'grid' ? Number(rows) : direction === 'vertical' ? Number(total) : 1;
        const c = mode === 'grid' ? Number(columns) : direction === 'horizontal' ? Number(total) : 1;

        return planTableCopies(tables, selectedId, r, c, Number(gapX), Number(gapY), roomWidth, roomHeight, allTables);
    }, [open, mode, tables, allTables, scope, selected, prefix, start, rows, columns, direction, total, gapX, gapY, selectedId, roomWidth, roomHeight]);

    const allowed = mode === 'renumber' ? canUpdate : canCreate;
    useEffect(() => {
        onPreview(open && allowed && !('error' in plan) ? plan.preview : null);

        return () => onPreview(null);
    }, [open, allowed, plan, onPreview]);

    function numberField(label: string, value: string, setValue: (value: string) => void, min: number) {
        return <TextField fullWidth size='small' type='number' label={label} value={value}
            slotProps={{htmlInput: {min, step: 1}}} onChange={(event) => setValue(event.target.value)}/>;
    }

    function toggleTable(id: string) {
        setSelected((previous) => previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]);
    }

    const hasChanges = !('error' in plan) && !!(plan.changes.creates.length || plan.changes.labels.length);

    return <InspectorSection title='Table layout' open={open} onToggle={() => {
        if (!open) setMode(canCreate ? 'row' : 'renumber');
        setOpen(!open);
    }}>
        <Box sx={{px: 2, display: 'grid', gap: 1.5}}>
            <ToggleButtonGroup exclusive fullWidth size='small' value={mode} onChange={(_, value: Mode | null) => {
                if (!value) return;
                setMode(value);

                if (value === 'renumber' && selectedId && !selected.includes(selectedId)) setSelected([selectedId]);
            }}>
                <ToggleButton value='row' disabled={!canCreate}>Row</ToggleButton>
                <ToggleButton value='grid' disabled={!canCreate}>Grid</ToggleButton>
                <ToggleButton value='renumber' disabled={!canUpdate}>Renumber</ToggleButton>
            </ToggleButtonGroup>
            {mode === 'row' && <>
                <Typography variant='body2'>Duplicate row</Typography>
                <ToggleButtonGroup exclusive fullWidth size='small' value={direction} onChange={(_, value) => {if (value) setDirection(value);}}>
                    <ToggleButton value='horizontal'>Horizontal</ToggleButton><ToggleButton value='vertical'>Vertical</ToggleButton>
                </ToggleButtonGroup>
                {numberField('Total tables', total, setTotal, 2)}
                {direction === 'horizontal' ? numberField('Spacing', gapX, setGapX, 0) : numberField('Spacing', gapY, setGapY, 0)}
            </>}
            {mode === 'grid' && <>
                <Typography variant='body2'>Duplicate grid</Typography>
                <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1}}>
                    {numberField('Rows', rows, setRows, 1)}{numberField('Columns', columns, setColumns, 1)}
                    {numberField('Horizontal gap', gapX, setGapX, 0)}{numberField('Vertical gap', gapY, setGapY, 0)}
                </Box>
            </>}
            {mode === 'renumber' ? <>
                <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1}}>
                    <TextField fullWidth size='small' label='Prefix' value={prefix} slotProps={{htmlInput: {maxLength: 90}}}
                        onChange={(event) => setPrefix(event.target.value)}/>
                    {numberField('Start', start, setStart, 0)}
                </Box>
                <ToggleButtonGroup exclusive fullWidth size='small' value={scope} onChange={(_, value) => {if (value) setScope(value);}}>
                    <ToggleButton value='selected'>Selected</ToggleButton><ToggleButton value='all'>All tables</ToggleButton>
                </ToggleButtonGroup>
                {scope === 'selected' && <InspectorSection title='Select tables from list' open={tableListOpen}
                    onToggle={() => setTableListOpen(!tableListOpen)} endIcon={<Checklist fontSize='small'/>}>
                    <Box sx={{display: 'grid', gap: 1, px: 1.5}}>
                        <TextField fullWidth size='small' label='Search tables' value={search} onChange={(event) => setSearch(event.target.value)}/>
                        <Box sx={{display: 'grid'}}>
                            {[...tables].filter(({label}) => label.toLowerCase().includes(search.trim().toLowerCase()))
                                .sort((a, b) => a.label.localeCompare(b.label, undefined, {numeric: true})).map(({id, label}) =>
                                    <FormControlLabel key={id} label={label} control={<Checkbox checked={selected.includes(id)} onChange={() => toggleTable(id)}/>}/>)}
                        </Box>
                    </Box>
                </InspectorSection>}
            </> : <Typography variant='caption' color='text.secondary'>
                {selectedId ? `Source: ${tables.find(({id}) => id === selectedId)?.label ?? 'Selected table'}` : 'Select a table on the canvas as the source.'}
            </Typography>}
            {open && 'error' in plan && <Typography variant='body2' sx={{color: ({palette}) => palette.mode === 'light' ? palette.error.dark : palette.error.light}}>{plan.error}</Typography>}
            <Box sx={{display: 'flex', gap: 1}}>
                <Button variant='outlined' onClick={() => setOpen(false)}>Cancel</Button>
                <Button variant='contained' disabled={!allowed || !hasChanges} onClick={() => {
                    if ('error' in plan || !allowed || !hasChanges) return;
                    onApply(plan.changes);
                    setOpen(false);
                }}>{mode === 'renumber' ? 'Renumber tables' : mode === 'grid' ? 'Duplicate grid' : 'Duplicate row'}</Button>
            </Box>
        </Box>
    </InspectorSection>;
});
