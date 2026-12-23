import {useEffect, useRef, useState} from 'react';
import {Box, Button, Divider, MenuItem, TextField, Typography} from '@mui/material';
import {ContentCopyOutlined, DeleteOutlined, LockOutlined, CloseOutlined} from '@mui/icons-material';

import type {StructureElement, StructureType} from '@/types/firestore';
import {STRUCTURE_TYPES, structureLabel} from '@modules/floorEditor/components/StructureLibrary';

interface Props {
    layerControls?: React.ReactNode;
    selected: StructureElement;
    elements: StructureElement[];
    onChange: (id: string, changes: Partial<StructureElement>) => void;
    onDelete: (id: string) => void;
    onDuplicate: (id: string) => void;
    onClose: () => void;
    roomWidth: number;
    roomHeight: number;
}

function NumberField({label, value, min, max, disabled, onCommit}: {
    label: string; value: number; min: number; max: number; disabled: boolean; onCommit: (value: number) => void;
}) {
    const displayValue = String(Math.round(value * 100) / 100);
    const [draft, setDraft] = useState(displayValue);

    return <TextField fullWidth size='small' type='number' label={label} value={draft} disabled={disabled}
        slotProps={{htmlInput: {min, max, step: label === 'Rotation' ? 0.1 : 1}}} onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {if (event.key === 'Enter') event.currentTarget.querySelector('input')?.blur();}}
        onBlur={() => {
            const number = Number(draft);

            if (!draft.trim() || !Number.isFinite(number) || number < min || number > max) setDraft(displayValue);
            else if (draft !== displayValue && number !== value) onCommit(number);
        }}/>;
}

/** Shows every shade while the picker is open, but saves once, when it closes. */
function ColorField({value, disabled, onCommit}: {value: string; disabled: boolean; onCommit: (value: string) => void}) {
    const [draft, setDraft] = useState(value);
    const input = useRef<HTMLInputElement>(null);
    const commit = useRef(onCommit);

    useEffect(() => {
        commit.current = onCommit;
    });

    useEffect(() => {
        const node = input.current;
        // React's onChange fires for every shade. Only the native event marks the final choice.
        const save = () => {if (node) commit.current(node.value);};

        node?.addEventListener('change', save);

        return () => node?.removeEventListener('change', save);
    }, []);

    return <TextField fullWidth size='small' label='Color' type='color' value={draft} disabled={disabled} inputRef={input}
        onChange={(event) => setDraft(event.target.value)}/>;
}

export function StructureInspector({selected, elements, layerControls, onChange, onDelete, onDuplicate, onClose, roomWidth, roomHeight}: Props) {
    const change = (patch: Partial<StructureElement>) => onChange(selected.id, patch);
    const wall = selected.type === 'wall';
    const fields = [
        ['x', 'X', 0, roomWidth], ['y', 'Y', 0, roomHeight],
        ['width', wall ? 'Length' : 'Width', 1, roomWidth], ['height', wall ? 'Thickness' : 'Height', 1, roomHeight],
    ] as const;

    return <Box sx={{p: 2, display: 'grid', alignContent: 'start', gap: 1.5,
        bgcolor: 'background.paper'}}>
        <Typography variant='h6'>{structureLabel(selected.type)}</Typography>
        <TextField select size='small' label='Type' value={selected.type} disabled={selected.locked}
            onChange={(event) => change({type: event.target.value as StructureType})}>
            {STRUCTURE_TYPES.map((type) => <MenuItem key={type} value={type}>{structureLabel(type)}</MenuItem>)}
        </TextField>
        <Typography component='h3' variant='body2' color='text.secondary' sx={{fontWeight: 600}}>Position &amp; size</Typography>
        <Box key={selected.id} sx={{display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1}}>
            {fields.map(([key, label, min, max]) => <NumberField key={key + '-' + selected[key]} label={label} value={selected[key]}
                min={min} max={max} disabled={selected.locked} onCommit={(value) => change({[key]: value})}/>)}
        </Box>
        <NumberField key={`rotation-${selected.id}-${selected.rotation}`} label='Rotation' value={selected.rotation}
            min={-360} max={360} disabled={selected.locked} onCommit={(rotation) => change({rotation})}/>
        {selected.type === 'door' && <Box role='group' aria-label='Door opening' sx={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1}}>
            <Button variant='outlined' disabled={selected.locked}
                onClick={() => change({hinge: selected.hinge === 'right' ? 'left' : 'right'})}>Flip hinge</Button>
            <Button variant='outlined' disabled={selected.locked}
                onClick={() => change({swing: selected.swing === 'down' ? 'up' : 'down'})}>Flip side</Button>
        </Box>}
        {selected.type === 'door' || selected.type === 'window' ? <TextField select size='small' label='Wall'
            value={selected.wallId ?? ''} disabled={selected.locked} onChange={(event) => change({wallId: event.target.value || undefined})}>
            <MenuItem value=''>None</MenuItem>
            {elements.filter((element) => element.type === 'wall' && element.id !== selected.id)
                .map((wall, index) => <MenuItem key={wall.id} value={wall.id}>Wall {index + 1}</MenuItem>)}
        </TextField> : null}
        <Divider/>
        <Typography component='h3' variant='body2' color='text.secondary' sx={{fontWeight: 600}}>Appearance</Typography>
        <ColorField key={selected.id + selected.color} value={selected.color} disabled={selected.locked}
            onCommit={(color) => {if (color !== selected.color) change({color});}}/>
        <Divider/>
        {layerControls}
        <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1,
            '& .MuiButton-root': {textTransform: 'none', minWidth: 0, px: 0.75}}}>
            <Button variant='outlined' color='inherit' startIcon={<LockOutlined/>}
                onClick={() => change({locked: !selected.locked})}>{selected.locked ? 'Unlock' : 'Lock'}</Button>
            <Button variant='outlined' color='inherit' startIcon={<ContentCopyOutlined/>}
                disabled={selected.locked} onClick={() => onDuplicate(selected.id)}>Duplicate</Button>
            <Button variant='outlined' color='error' startIcon={<DeleteOutlined/>}
                disabled={selected.locked} onClick={() => onDelete(selected.id)}>Delete</Button>
            <Button variant='outlined' color='inherit' startIcon={<CloseOutlined/>} onClick={onClose}>Close</Button>
        </Box>
    </Box>;
}
