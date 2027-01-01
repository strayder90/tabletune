import {useState} from 'react';
import {Box, Button, Checkbox, Divider, FormControlLabel, TextField, ToggleButton, ToggleButtonGroup, Typography} from '@mui/material';
import FormatAlignLeft from '@mui/icons-material/FormatAlignLeft';
import FormatAlignCenter from '@mui/icons-material/FormatAlignCenter';
import FormatAlignRight from '@mui/icons-material/FormatAlignRight';
import CenterFocusStrong from '@mui/icons-material/CenterFocusStrong';
import SelectAll from '@mui/icons-material/SelectAll';
import Check from '@mui/icons-material/Check';
import Checklist from '@mui/icons-material/Checklist';

import {ColorPickerField} from '@/components/ColorPickerField';
import {zoneAppearance} from '@/utils/floorAreas';
import type {DecorElement, Table} from '@/types/firestore';
import {tableZone, zoneData, zoneStats} from '@modules/floorEditor/utils/zoneGeometry';

import {InspectorNumberField} from './InspectorNumberField';
import {InspectorSection} from './InspectorSection';

export function ZoneInspector({element, zones, tables, assigning, onChange, onToggleTable, onAssignMode}: {
    element: DecorElement; zones: DecorElement[]; tables: Table[]; assigning: boolean;
    onChange: (id: string, changes: Partial<DecorElement>) => void;
    onToggleTable: (id: string, tableId: string) => void; onAssignMode: (id: string | null) => void;
}) {
    const [search, setSearch] = useState('');
    const [tableListOpen, setTableListOpen] = useState(false);
    const data = zoneData(element);
    const stats = zoneStats(element, tables);
    const matching = tables.filter(({label}) => label.toLowerCase().includes(search.trim().toLowerCase()))
        .sort((a, b) => a.label.localeCompare(b.label, undefined, {numeric: true}));
    const update = (changes: Partial<typeof data>) => onChange(element.id, {zone: {...data, ...changes}});

    return <Box sx={{display: 'grid', gap: 1.5}}>
        <Typography variant='body2'>Area name position</Typography>
        <ToggleButtonGroup exclusive fullWidth size='small' value={data.labelPosition ?? 'top-left'} disabled={element.locked}
            onChange={(_, labelPosition: NonNullable<typeof data.labelPosition> | null) => {if (labelPosition) update({labelPosition});}}>
            {([['top-left', 'Top left', FormatAlignLeft], ['top-center', 'Top center', FormatAlignCenter],
                ['top-right', 'Top right', FormatAlignRight], ['center', 'Center of zone', CenterFocusStrong]] as const).map(([value, label, Icon]) =>
                <ToggleButton key={value} value={value} aria-label={label} title={label}><Icon fontSize='small'/></ToggleButton>)}
        </ToggleButtonGroup>
        <Box sx={{display: 'grid', gridTemplateColumns: '84px minmax(0, 1fr)', alignItems: 'end', gap: 1}}>
            <InspectorNumberField label='Font size' value={element.style?.fontSize ?? 13} min={6} max={300} disabled={element.locked}
                onChange={(fontSize) => onChange(element.id, {style: {...element.style, fontSize}})}/>
            <ColorPickerField key={element.id} label='Font color' compact disabled={element.locked}
                value={element.style?.fill ?? (data.boundsMode === 'drawn' || stats.count ? '#E2E8F0' : zoneAppearance(element)?.text ?? '#E2E8F0')}
                onChange={(fill) => onChange(element.id, {style: {...element.style, fill}})}/>
        </Box>
        <InspectorNumberField label='Opacity (%)' value={Math.round((element.style?.opacity ?? 0.12) * 100)} min={0} max={100} disabled={element.locked}
            onChange={(next) => onChange(element.id, {style: {...element.style, opacity: next / 100}})}/>
        <ColorPickerField key={element.id} label='Zone color' value={data.color}
            disabled={element.locked} onChange={(color) => update({color})}/>
        <Divider/>
        <FormControlLabel label='Show zone' control={<Checkbox checked={data.visible} disabled={element.locked}
            onChange={(_, visible) => update({visible})}/>}/>
        <Typography variant='body1' sx={{color: ({palette}) => palette.mode === 'light' ? palette.success.dark : palette.success.light, fontWeight: 600, fontSize: '1rem'}}>
            {stats.count} {stats.count === 1 ? 'table' : 'tables'} · {stats.capacity} {stats.capacity === 1 ? 'seat' : 'seats'}
        </Typography>
        <Typography component='h3' variant='body2' sx={{fontWeight: 600}}>Assign tables</Typography>
        <Button variant='outlined' endIcon={assigning ? <Check/> : <SelectAll/>} disabled={element.locked}
            onClick={() => onAssignMode(assigning ? null : element.id)}>
            {assigning ? 'Finish canvas selection' : 'Select tables on canvas'}
        </Button>
        {assigning && <Typography variant='caption' color='text.secondary'>Drag on the floor to select tables within a rectangle, or click individual tables to add or remove them.</Typography>}
        <InspectorSection title='Select tables from list' open={tableListOpen} onToggle={() => setTableListOpen(!tableListOpen)}
            endIcon={<Checklist fontSize='small'/>}>
          <Box sx={{display: 'grid', gap: 1, px: 1.5}}>
            <TextField size='small' fullWidth label='Search tables' value={search} onChange={(event) => setSearch(event.target.value)}/>
            <Box sx={{display: 'grid'}}>
            {matching.map((table) => {
                const owner = tableZone(zones, table.id);
                const other = !!owner && owner.id !== element.id;

                return <FormControlLabel key={table.id} label={other ? `${table.label} · ${owner.name || 'Another zone'}` : `${table.label} · ${table.capacity} seats`}
                    control={<Checkbox checked={data.tableIds.includes(table.id)} disabled={element.locked || other}
                        onChange={() => onToggleTable(element.id, table.id)}/>}/>;
            })}
            {!matching.length && <Typography variant='body2' color='text.secondary'>No matching tables.</Typography>}
            </Box>
          </Box>
        </InspectorSection>
    </Box>;
}
