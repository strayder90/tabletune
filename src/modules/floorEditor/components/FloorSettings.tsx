import {useEffect, useState} from 'react';
import {Accordion, AccordionDetails, AccordionSummary, Box, TextField, Typography} from '@mui/material';
import {ChevronLeft, ExpandMore} from '@mui/icons-material';

import type {FloorMap, UpdateFloorMapInput} from '@/types/firestore';

const colors = ['#333333', '#ffffff', '#dddddd', '#aaaaaa', '#666666', '#1a1a1a', '#2d2d2d', '#8b795e',
    '#d5ad80', '#455657', '#1e3a5f', '#3d1e1e', '#1e3d1e', '#4a2d1e'];

export function FloorSettings({floor, selected, canEdit, onChange}: {
    floor: FloorMap; selected: boolean; canEdit: boolean; onChange: (changes: UpdateFloorMapInput) => void;
}) {
    const [expanded, setExpanded] = useState(!selected);
    const [name, setName] = useState(floor.name);
    const [color, setColor] = useState(floor.backgroundColor);
    const [width, setWidth] = useState(String(floor.canvasWidth));
    const [height, setHeight] = useState(String(floor.canvasHeight));

    useEffect(() => {setExpanded(!selected);}, [selected]);
    useEffect(() => {setName(floor.name);}, [floor.name]);
    useEffect(() => {setColor(floor.backgroundColor);}, [floor.backgroundColor]);
    useEffect(() => {setWidth(String(floor.canvasWidth));}, [floor.canvasWidth]);
    useEffect(() => {setHeight(String(floor.canvasHeight));}, [floor.canvasHeight]);

    function dimension(value: string, key: 'canvasWidth' | 'canvasHeight') {
        const n = Number(value);
        const valid = Number.isInteger(n) && n > 0 && n <= 100000;

        if (valid && n !== floor[key]) onChange({[key]: n});

        if (!valid) (key === 'canvasWidth' ? setWidth : setHeight)(String(floor[key]));
    }

    function background(value: string) {
        if (/^#[0-9a-f]{6}$/i.test(value)) {
            if (value !== floor.backgroundColor) onChange({backgroundColor: value});
        } else setColor(floor.backgroundColor);
    }

    return <Accordion expanded={expanded} onChange={(_, open) => setExpanded(open)} disableGutters elevation={0}
        sx={{bgcolor: 'background.paper', '&:before': {display: 'none'}, borderBottom: 1, borderColor: 'borderPrimary'}}>
        <AccordionSummary expandIcon={expanded ? <ExpandMore fontSize='small'/> : <ChevronLeft fontSize='small'/>}
            sx={{mx: 1, borderRadius: 1.5, flexDirection: 'row-reverse', '&:hover': {bgcolor: 'action.hover'},
                '& .MuiAccordionSummary-expandIconWrapper.Mui-expanded': {transform: 'none'},
                '& .MuiAccordionSummary-content': {marginLeft: 1}}}>
            <Typography sx={{fontWeight: 600}}>Floor Settings</Typography>
        </AccordionSummary>
        <AccordionDetails sx={{display: 'grid', gap: 1.5, px: 2}}>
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
            <Typography variant='body2' sx={{fontWeight: 600}}>Background</Typography>
            <Box sx={{display: 'grid', gridTemplateColumns: '38px minmax(0,1fr)', gap: 1}}>
                <Box component='input' type='color' aria-label='Choose background color' value={/^#[0-9a-f]{6}$/i.test(color) ? color : floor.backgroundColor}
                    disabled={!canEdit} onChange={(e) => {setColor(e.target.value); background(e.target.value);}}
                    sx={{width: 38, height: 38, p: 0.4, bgcolor: 'background.paper', border: 1, borderColor: 'borderPrimary', borderRadius: 1}}/>
                <TextField size='small' value={color} disabled={!canEdit} onChange={(e) => setColor(e.target.value)}
                    onBlur={() => background(color.trim())} slotProps={{htmlInput: {'aria-label': 'Background hex', maxLength: 7}}}/>
            </Box>
            <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', gap: 0.6}}>
                {colors.map((hex) => <Box key={hex} component='button' type='button' disabled={!canEdit}
                    aria-label={'Background ' + hex} aria-pressed={color.toLowerCase() === hex}
                    onClick={() => {setColor(hex); background(hex);}}
                    sx={{height: 25, borderRadius: 1, cursor: 'pointer', bgcolor: hex,
                        border: '1px solid', borderColor: 'borderPrimary',
                        outline: color.toLowerCase() === hex ? '2px solid #5B8CFF' : 'none'}}/>)}
            </Box>
        </AccordionDetails>
    </Accordion>;
}
