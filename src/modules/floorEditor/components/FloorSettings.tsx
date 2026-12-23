import {memo, useEffect, useState} from 'react';
import {Box, TextField} from '@mui/material';

import {FloorBackgroundField} from '@/components/FloorBackgroundField';
import type {FloorMap, UpdateFloorMapInput} from '@/types/firestore';

import {InspectorSection} from './InspectorSection';

export const FloorSettings = memo(function FloorSettings({floor, selected, canEdit, onChange}: {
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
            <FloorBackgroundField label='Background' value={floor.backgroundColor} disabled={!canEdit}
                onChange={(backgroundColor) => onChange({backgroundColor})}/>
        </Box>
    </InspectorSection>;
});
