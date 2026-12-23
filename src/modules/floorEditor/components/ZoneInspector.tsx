import {useState} from 'react';
import {Box, Button, Checkbox, FormControlLabel, TextField, Typography} from '@mui/material';

import type {DecorElement, Table} from '@/types/firestore';
import {tableZone, zoneData, zoneStats} from '@modules/floorEditor/utils/zoneGeometry';

export function ZoneInspector({element, zones, tables, assigning, onChange, onToggleTable, onAssignMode}: {
    element: DecorElement; zones: DecorElement[]; tables: Table[]; assigning: boolean;
    onChange: (id: string, changes: Partial<DecorElement>) => void;
    onToggleTable: (id: string, tableId: string) => void; onAssignMode: (id: string | null) => void;
}) {
    const [search, setSearch] = useState('');
    const data = zoneData(element);
    const stats = zoneStats(element, tables);
    const matching = tables.filter(({label}) => label.toLowerCase().includes(search.trim().toLowerCase()))
        .sort((a, b) => a.label.localeCompare(b.label, undefined, {numeric: true}));
    const update = (changes: Partial<typeof data>) => onChange(element.id, {zone: {...data, ...changes}});

    return <Box sx={{display: 'grid', gap: 1.5}}>
        <TextField fullWidth size='small' type='color' label='Zone color' key={data.color} defaultValue={data.color}
            disabled={element.locked} slotProps={{inputLabel: {shrink: true}}} onBlur={(event) => {
                const color = (event.target as HTMLInputElement).value;

                if (/^#[0-9a-f]{6}$/i.test(color) && color.toLowerCase() !== data.color.toLowerCase()) update({color});
            }}/>
        <FormControlLabel label='Show zone' control={<Checkbox checked={data.visible} disabled={element.locked}
            onChange={(_, visible) => update({visible})}/>}/>
        <Typography variant='body2' color='text.secondary'>{stats.count} tables · {stats.capacity} seats</Typography>
        <Typography component='h3' variant='body2' sx={{fontWeight: 600}}>Assign tables</Typography>
        <Button variant='outlined' disabled={element.locked} onClick={() => onAssignMode(assigning ? null : element.id)}>
            {assigning ? 'Finish canvas selection' : 'Select tables on canvas'}
        </Button>
        {assigning && <Typography variant='caption' color='text.secondary'>Click tables on the floor to add or remove them.</Typography>}
        <TextField size='small' fullWidth label='Search tables' value={search} onChange={(event) => setSearch(event.target.value)}/>
        <Box sx={{display: 'grid', maxHeight: 240, overflowY: 'auto'}}>
            {matching.map((table) => {
                const owner = tableZone(zones, table.id);
                const other = !!owner && owner.id !== element.id;

                return <FormControlLabel key={table.id} label={other ? `${table.label} · ${owner.name || 'Another zone'}` : `${table.label} · ${table.capacity} seats`}
                    control={<Checkbox checked={data.tableIds.includes(table.id)} disabled={element.locked || other}
                        onChange={() => onToggleTable(element.id, table.id)}/>}/>;
            })}
            {!matching.length && <Typography variant='body2' color='text.secondary'>No matching tables.</Typography>}
        </Box>
    </Box>;
}
