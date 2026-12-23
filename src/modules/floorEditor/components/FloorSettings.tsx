import {useEffect, useState} from 'react';
import {Box, TextField} from '@mui/material';

import type {FloorMap, UpdateFloorMapInput} from '@/types/firestore';

import {InspectorSection} from './InspectorSection';
import {ColorPickerField} from './ColorPickerField';

const colors = ['#333333', '#ffffff', '#dddddd', '#aaaaaa', '#666666', '#1a1a1a', '#2d2d2d', '#8b795e',
    '#d5ad80', '#455657', '#1e3a5f', '#3d1e1e', '#1e3d1e', '#4a2d1e'];

export function FloorSettings({floor, selected, canEdit, onChange}: {
    floor: FloorMap; selected: boolean; canEdit: boolean; onChange: (changes: UpdateFloorMapInput) => void;
}) {
    const [expanded, setExpanded] = useState(!selected);
    const [name, setName] = useState(floor.name);
    const [width, setWidth] = useState(String(floor.canvasWidth));
    const [height, setHeight] = useState(String(floor.canvasHeight));

    useEffect(() => {setExpanded(!selected);}, [selected]);
    useEffect(() => {setName(floor.name);}, [floor.name]);
    useEffect(() => {setWidth(String(floor.canvasWidth));}, [floor.canvasWidth]);
    useEffect(() => {setHeight(String(floor.canvasHeight));}, [floor.canvasHeight]);

    function dimension(value: string, key: 'canvasWidth' | 'canvasHeight') {
        const n = Number(value);
        const valid = Number.isInteger(n) && n > 0 && n <= 100000;

        if (valid && n !== floor[key]) onChange({[key]: n});

        if (!valid) (key === 'canvasWidth' ? setWidth : setHeight)(String(floor[key]));
    }

    return <InspectorSection title='Floor Settings' open={expanded} onToggle={() => setExpanded(!expanded)}>
        <Box sx={{display: 'grid', gap: 1.5, px: 2, pb: 1}}>
            <TextField label='Floor Name' size='small' value={name} disabled={!canEdit} onChange={(e) => setName(e.target.value)}
                onBlur={() => {const next = name.trim();

 if (next && next !== floor.name) onChange({name: next}); else setName(floor.name);}}
                slotProps={{htmlInput: {maxLength: 100}}}/>
            <Box sx={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1}}>
                <TextField label='Width' type='number' size='small' value={width} disabled={!canEdit}
                    onChange={(e) => setWidth(e.target.value)} onBlur={() => dimension(width, 'canvasWidth')}/>
                <TextField label='Height' type='number' size='small' value={height} disabled={!canEdit}
                    onChange={(e) => setHeight(e.target.value)} onBlur={() => dimension(height, 'canvasHeight')}/>
            </Box>
            <ColorPickerField label='Background' value={floor.backgroundColor} disabled={!canEdit}
                onChange={(backgroundColor) => onChange({backgroundColor})}/>
            <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', gap: 0.6}}>
                {colors.map((hex) => <Box key={hex} component='button' type='button' disabled={!canEdit}
                    aria-label={'Background ' + hex} aria-pressed={floor.backgroundColor.toLowerCase() === hex}
                    onClick={() => {if (floor.backgroundColor.toLowerCase() !== hex) onChange({backgroundColor: hex});}}
                    sx={{height: 25, borderRadius: 1, cursor: 'pointer', bgcolor: hex,
                        border: '1px solid', borderColor: 'borderPrimary',
                        outline: floor.backgroundColor.toLowerCase() === hex ? '2px solid #5B8CFF' : 'none'}}/>)}
            </Box>
        </Box>
    </InspectorSection>;
}
