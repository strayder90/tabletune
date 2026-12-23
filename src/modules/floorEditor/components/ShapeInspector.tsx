import {Box, MenuItem, TextField, Typography} from '@mui/material';

import type {DecorElement, ShapeStyle} from '@/types/firestore';
import {regularPolygon, shapeStyle} from '@modules/floorEditor/utils/shapeStyle';

function NumberField({label, value, min, max, step = 1, disabled, onChange}: {
    label: string; value: number; min: number; max: number; step?: number; disabled: boolean; onChange: (value: number) => void;
}) {
    return <TextField key={label + value} fullWidth size='small' type='number' label={label}
        defaultValue={value} disabled={disabled} slotProps={{htmlInput: {min, max, step}}}
        onKeyDown={(event) => {if (event.key === 'Enter') event.currentTarget.querySelector('input')?.blur();}}
        onBlur={(event) => {
            const input = event.target as HTMLInputElement;
            const next = Number(input.value);

            if (!input.value.trim() || !Number.isFinite(next) || next < min || next > max) input.value = String(value);
            else if (next !== value) onChange(next);
        }}/>;
}

function ColorField({label, value, disabled, onChange}: {
    label: string; value: string; disabled: boolean; onChange: (value: string) => void;
}) {
    return <TextField key={label + value} fullWidth size='small' type='color' label={label}
        defaultValue={value} disabled={disabled} onBlur={(event) => {
            const next = (event.target as HTMLInputElement).value;

            if (/^#[0-9a-f]{6}$/i.test(next) && next.toLowerCase() !== value.toLowerCase()) onChange(next);
        }} slotProps={{inputLabel: {shrink: true}}}/>;
}

export function ShapeInspector({element, onChange}: {
    element: DecorElement; onChange: (id: string, changes: Partial<DecorElement>) => void;
}) {
    const style = shapeStyle(element);
    const disabled = element.locked;
    const updateStyle = (changes: Partial<ShapeStyle>) => onChange(element.id, {style: {...element.style, ...changes}});
    const text = element.type === 'shapeText' || element.type === 'shapeDirection';
    const line = element.type === 'shapeLine';

    return <Box sx={{display: 'grid', gap: 1.5}}>
        <Typography component='h3' variant='body2' color='text.secondary' sx={{fontWeight: 600}}>Appearance</Typography>
        {text && <TextField key={element.id + (element.name ?? '')} fullWidth size='small' label='Label text'
            defaultValue={element.name || (element.type === 'shapeDirection' ? 'N' : 'Text label')} disabled={disabled}
            slotProps={{htmlInput: {maxLength: 80}}} onBlur={(event) => {
                const name = event.target.value.trim() || (element.type === 'shapeDirection' ? 'N' : 'Text label');

                event.target.value = name;

                if (name !== element.name) onChange(element.id, {name});
            }}/>}
        {!line && <ColorField label='Fill color' value={style.fill} disabled={disabled} onChange={(fill) => updateStyle({fill})}/>}
        {element.type !== 'shapeText' && <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1}}>
            <ColorField label='Border color' value={style.stroke} disabled={disabled} onChange={(stroke) => updateStyle({stroke})}/>
            <NumberField label='Border thickness' value={style.strokeWidth} min={0} max={30} disabled={disabled}
                onChange={(strokeWidth) => updateStyle({strokeWidth})}/>
        </Box>}
        {element.type === 'shapeRectangle' && <NumberField label='Corner radius' value={style.cornerRadius}
            min={0} max={1000} disabled={disabled} onChange={(cornerRadius) => updateStyle({cornerRadius})}/>}
        {text && <>
            <NumberField label='Font size' value={style.fontSize} min={6} max={300} disabled={disabled}
                onChange={(fontSize) => updateStyle({fontSize})}/>
            <TextField select fullWidth size='small' label='Font weight' value={style.fontWeight} disabled={disabled}
                onChange={(event) => updateStyle({fontWeight: Number(event.target.value) as ShapeStyle['fontWeight']})}>
                {[400, 500, 600, 700].map((weight) => <MenuItem key={weight} value={weight}>{weight}</MenuItem>)}
            </TextField>
            <TextField select fullWidth size='small' label='Text alignment' value={style.textAlign} disabled={disabled}
                onChange={(event) => updateStyle({textAlign: event.target.value as ShapeStyle['textAlign']})}>
                {(['left', 'center', 'right'] as const).map((align) => <MenuItem key={align} value={align}>{align}</MenuItem>)}
            </TextField>
        </>}
        {element.type === 'shapePolygon' && <TextField select fullWidth size='small' label='Polygon sides'
            value={(element.points?.length ?? 10) / 2} disabled={disabled} onChange={(event) =>
                onChange(element.id, {points: regularPolygon(Number(event.target.value))})}>
            {Array.from({length: 10}, (_, i) => i + 3).map((sides) => <MenuItem key={sides} value={sides}>{sides}</MenuItem>)}
        </TextField>}
        <NumberField label='Opacity (%)' value={Math.round(style.opacity * 100)} min={0} max={100} disabled={disabled}
            onChange={(opacity) => updateStyle({opacity: opacity / 100})}/>
    </Box>;
}
