import {Box, Button, Divider, TextField, Typography} from '@mui/material';
import {CloseOutlined, ContentCopyOutlined, DeleteOutlined, LockOutlined} from '@mui/icons-material';

import type {DecorElement} from '@/types/firestore';
import {floorAreaStyle, isAreaType} from '@/utils/floorAreas';
import {DECOR_CATALOG, isShapeType} from '@modules/floorEditor/utils/decorArtwork';

import {ShapeInspector} from './ShapeInspector';

export function DecorInspector({element, layerControls, zoneControls, roomWidth, roomHeight, onChange, onDuplicate, onDelete, onClose}: {
    element: DecorElement; layerControls: React.ReactNode; roomWidth: number; roomHeight: number;
    zoneControls?: React.ReactNode;
    onChange: (id: string, changes: Partial<DecorElement>) => void;
    onDuplicate: (id: string) => void; onDelete: (id: string) => void; onClose: () => void;
}) {
    const fields = [
        ['x', 'X', -100000, 100000], ['y', 'Y', -100000, 100000],
        ['width', 'Width', 4, roomWidth], ['height', 'Height', 4, roomHeight], ['rotation', 'Rotation', 0, 360],
    ] as const;
    const area = isAreaType(element.type) ? floorAreaStyle(element.type) : null;

    return <Box sx={{p: 2, display: 'grid', gap: 1.5}}>
        <Typography variant='h6'>{DECOR_CATALOG[element.type].label}</Typography>
        {area && <TextField fullWidth size='small' label='Area name'
            key={element.id + (element.name ?? '')} defaultValue={element.name || area.name} disabled={element.locked}
            slotProps={{htmlInput: {maxLength: 80}}} onBlur={(event) => {
                const name = event.target.value.trim() || area.name;

                event.target.value = name;

                if (name !== (element.name || area.name)) onChange(element.id, {name});
            }}/>}
        <Typography component='h3' variant='body2' color='text.secondary' sx={{fontWeight: 600}}>Position &amp; size</Typography>
        {element.zone?.tableIds.length ? <Typography variant='body2' color='text.secondary'>
            Boundary follows assigned tables.
        </Typography> : <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1}}>
            {fields.map(([key, label, min, max]) => <TextField key={key + element[key]} fullWidth size='small' type='number'
                label={label} defaultValue={Math.round(element[key] * 100) / 100} disabled={element.locked}
                slotProps={{htmlInput: {min, max, step: key === 'rotation' ? 0.1 : 1}}}
                onKeyDown={(event) => {if (event.key === 'Enter') event.currentTarget.querySelector('input')?.blur();}}
                onBlur={(event) => {
                    const input = event.target as HTMLInputElement;
                    const value = Number(input.value);

                    if (!input.value.trim() || !Number.isFinite(value) || value < min || value > max) {
                        input.value = String(element[key]);
                    } else if (value !== element[key]) onChange(element.id, {[key]: value});
                }}/>)}
        </Box>}
        <Divider/>
        {zoneControls && <>
            <Typography component='h3' variant='body2' color='text.secondary' sx={{fontWeight: 600}}>Zone settings</Typography>
            {zoneControls}
            <Divider/>
        </>}
        {isShapeType(element.type) && <>
            <ShapeInspector element={element} onChange={onChange}/>
            <Divider/>
        </>}
        {layerControls}
        <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1,
            '& .MuiButton-root': {textTransform: 'none', minWidth: 0, px: 0.75}}}>
            <Button variant='outlined' color='inherit' startIcon={<LockOutlined/>}
                onClick={() => onChange(element.id, {locked: !element.locked})}>{element.locked ? 'Unlock' : 'Lock'}</Button>
            <Button variant='outlined' color='inherit' startIcon={<ContentCopyOutlined/>} disabled={element.locked}
                onClick={() => onDuplicate(element.id)}>Duplicate</Button>
            <Button variant='outlined' color='error' startIcon={<DeleteOutlined/>} disabled={element.locked}
                onClick={() => onDelete(element.id)}>Delete</Button>
            <Button variant='outlined' color='inherit' startIcon={<CloseOutlined/>} onClick={onClose}>Close</Button>
        </Box>
    </Box>;
}

