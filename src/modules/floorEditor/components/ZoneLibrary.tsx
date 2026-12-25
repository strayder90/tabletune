import {Box, Button, IconButton, Tooltip, Typography} from '@mui/material';
import Add from '@mui/icons-material/Add';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';

import type {DecorElement, Table} from '@/types/firestore';
import {zoneAppearance} from '@/utils/floorAreas';
import {zoneData, zoneStats} from '@modules/floorEditor/utils/zoneGeometry';

export function ZoneLibrary({zones, tables, selectedId, query, onCreate, onSelect, onVisibility, canEdit}: {
    zones: DecorElement[]; tables: Table[]; selectedId?: string | null; query: string; canEdit: boolean;
    onCreate: () => void; onSelect: (id: string) => void; onVisibility: (id: string, visible: boolean) => void;
}) {
    const matching = zones.filter((zone) => (zone.name || zoneAppearance(zone)?.name || '').toLowerCase().includes(query));

    return <Box sx={{display: 'grid', gap: 1, p: 1}}>
        <Button variant='outlined' startIcon={<Add/>} disabled={!canEdit} onClick={onCreate}>Add zone</Button>
        {matching.map((zone) => {
            const appearance = zoneAppearance(zone);
            const stats = zoneStats(zone, tables);
            const visible = zoneData(zone).visible;

            return <Box key={zone.id} sx={{display: 'flex', alignItems: 'center', border: 1, borderRadius: 1,
                borderColor: selectedId === zone.id ? 'primary.main' : 'borderPrimary'}}>
                <Button onClick={() => onSelect(zone.id)} sx={{flex: 1, minWidth: 0, textTransform: 'none',
                    justifyContent: 'flex-start', color: 'text.primary', gap: 1, px: 1}}>
                    <Box sx={{width: 10, height: 10, borderRadius: '50%', bgcolor: appearance?.fill, flexShrink: 0}}/>
                    <Box sx={{textAlign: 'left', minWidth: 0}}>
                        <Typography variant='body2' noWrap>{zone.name || appearance?.name}</Typography>
                        <Typography variant='caption' color='text.secondary'>{stats.count} tables · {stats.capacity} seats</Typography>
                    </Box>
                </Button>
                <Tooltip title={visible ? 'Hide zone' : 'Show zone'}>
                    <span><IconButton size='small' disabled={!canEdit || zone.locked}
                        aria-label={(visible ? 'Hide ' : 'Show ') + (zone.name || appearance?.name)}
                        onClick={() => onVisibility(zone.id, !visible)}>{visible ? <VisibilityOutlined fontSize='small'/> : <VisibilityOffOutlined fontSize='small'/>}</IconButton></span>
                </Tooltip>
            </Box>;
        })}
        {!matching.length && <Typography variant='caption' color='text.secondary'>No zones found.</Typography>}
    </Box>;
}
