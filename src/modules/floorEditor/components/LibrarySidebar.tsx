import {memo, useState, type ReactNode} from 'react';
import {BrickWall} from 'lucide-react';
import {Box, ButtonBase, TextField, Typography} from '@mui/material';
import CategoryOutlined from '@mui/icons-material/CategoryOutlined';
import ChairOutlined from '@mui/icons-material/ChairOutlined';
import InterestsOutlined from '@mui/icons-material/InterestsOutlined';
import LayersOutlined from '@mui/icons-material/LayersOutlined';
import NearMeOutlined from '@mui/icons-material/NearMeOutlined';

import {LIBRARY_TABLE_TEMPLATES} from '@modules/floorEditor/utils/tableUtils';
import {DECOR_CATALOG} from '@modules/floorEditor/utils/decorArtwork';
import {DECOR_TYPES, type DecorType} from '@/types/firestore';
import type {LibrarySidebarProps} from '@modules/floorEditor/types';

import {TableThumbnail} from './TableThumbnail';
import {StructureLibrary, STRUCTURE_TYPES} from './StructureLibrary';
import {InspectorSection} from './InspectorSection';
import {DecorThumbnail} from './DecorThumbnail';
import {ZoneLibrary} from './ZoneLibrary';
import {CanvasToolsPanel} from './CanvasToolsPanel';

export const FLOOR_DRAG_TYPE = 'application/x-tabletune-template';
export const DECOR_DRAG_TYPE = 'application/x-tabletune-decor';

function Section({title, icon, children, expanded = false, forceOpen}: {
    title: string; icon: ReactNode; children: ReactNode; expanded?: boolean; forceOpen?: boolean;
}) {
    const [open, setOpen] = useState(expanded);
    const visible = forceOpen || open;

    return <InspectorSection title={title} open={!!visible} onToggle={() => setOpen(!open)} icon={icon} library
        testId={`sidebar-section-${title.toLowerCase().replace('&', 'and').replaceAll(' ', '-')}`}>
        {children}
    </InspectorSection>;
}

function LibrarySidebar({floorMapId, onPlaceTable, canCreateTable = true, canUpdateFloor = false,
    onPlaceDecor, onPlaceStructure, onDrawStructure, activeStructureTool, zones = [], zoneTables = [],
    selectedZoneId, onCreateZone, onSelectZone, onZoneVisibility, toolMode, selectedToolCount, onToolMode,
    onLayoutAction, onLockSelection, canLockSelection, onClearMeasure, measureActive, snap, onSnapChange}: LibrarySidebarProps) {
    const [search, setSearch] = useState('');
    const query = search.trim().toLowerCase();
    const matches = (name: string) => name.toLowerCase().includes(query);
    const tables = LIBRARY_TABLE_TEMPLATES.filter((template) => matches(template.label));
    const decor = DECOR_TYPES.filter((type) => matches(DECOR_CATALOG[type].label));

    return <Box data-testid='library-sidebar' sx={{height: '100%', containerType: 'inline-size', bgcolor: 'background.paper', overflowY: 'auto', scrollbarWidth: 'none',
        borderRight: 1, borderColor: 'borderPrimary'}}>
        <Box sx={{px: 1.75, py: 1.4}}>
            <Typography sx={{fontSize: 18, fontWeight: 650}}>Library</Typography>
        </Box>
        <Box sx={{px: 1.75, mb: 2}}>
            <TextField fullWidth size='small' label='Search elements' value={search} onChange={(e) => setSearch(e.target.value)}/>
        </Box>
        {onPlaceStructure && onDrawStructure && (matches('Structure') || matches('Draw wall') || STRUCTURE_TYPES.some(matches)) &&
            <Section title='Structure' icon={<BrickWall size={20} strokeWidth={1.8}/>} forceOpen={!!query}>
                <StructureLibrary canEdit={canUpdateFloor} onPlace={onPlaceStructure} onStartDraw={onDrawStructure}
                    activeTool={activeStructureTool} query={matches('Structure') ? '' : query}/>
            </Section>}
        {(!query || decor.some((type) => DECOR_CATALOG[type].category === 'shapes') || matches('Basic Shapes')) &&
            <Section title='Basic Shapes' icon={<CategoryOutlined fontSize='small'/>} forceOpen={!!query}>
                {onPlaceDecor && <DecorChoices types={decor.filter((type) => DECOR_CATALOG[type].category === 'shapes')}
                    canEdit={canUpdateFloor} onPlace={onPlaceDecor}/>}
            </Section>}
        <Section title='Tables & Seating' forceOpen={!!query} icon={<ChairOutlined fontSize='small'/>}>
            {!canCreateTable ? <Typography variant='caption'>You do not have permission to add tables.</Typography> :
                <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1}}>
                    {tables.map(({label, shape, defaultCapacity: capacity, defaultWidth: width, defaultHeight: height}) =>
                        <ButtonBase key={shape} aria-label={`Place ${label} table`} disabled={!floorMapId}
                            draggable={!!floorMapId} onDragStart={(event) => {
                                event.dataTransfer.setData(FLOOR_DRAG_TYPE, shape);
                                event.dataTransfer.effectAllowed = 'copy';
                            }} onClick={() => onPlaceTable({shape, capacity, width, height})}
                            sx={{cursor: 'grab', flexDirection: 'column', borderRadius: 1.25, border: 1, borderColor: 'borderPrimary',
                                background: ({palette}) => palette.mode === 'light' ? palette.background.default : 'linear-gradient(145deg,#222A38,#151A24)', py: 1.25, gap: 0.7,
                                '&:hover': {borderColor: 'primary.main'}, '&:focus-visible': {outline: '2px solid #5B8CFF'}}}>
                            <TableThumbnail shape={shape} size={80}/>
                            <Typography variant='body2' sx={{fontWeight: 500}}>{label}</Typography>
                            <Typography variant='caption' sx={{position: 'absolute', top: 3, right: 7, color: 'text.secondary'}}>{capacity}</Typography>
                        </ButtonBase>)}
                </Box>}
            {canCreateTable && !tables.length && !decor.some((type) => DECOR_CATALOG[type].category === 'seating') &&
                <Typography variant='body2'>No matching tables</Typography>}
            {onPlaceDecor && <DecorChoices types={decor.filter((type) => DECOR_CATALOG[type].category === 'seating')}
                canEdit={canUpdateFloor} onPlace={onPlaceDecor}/>}
        </Section>
        {(!query || decor.some((type) => DECOR_CATALOG[type].category === 'venue') || matches('Venue Features')) &&
            <Section title='Venue Features' icon={<InterestsOutlined fontSize='small'/>} forceOpen={!!query}>
                {onPlaceDecor && <DecorChoices types={decor.filter((type) => DECOR_CATALOG[type].category === 'venue')}
                    canEdit={canUpdateFloor} onPlace={onPlaceDecor}/>}
            </Section>}
        {onCreateZone && onSelectZone && onZoneVisibility &&
            (!query || zones.some((zone) => matches(zone.name || '')) || matches('Zones & Regions')) &&
            <Section title='Zones & Regions' icon={<LayersOutlined fontSize='small'/>} forceOpen={!!query}>
                <ZoneLibrary zones={zones} tables={zoneTables} selectedId={selectedZoneId} query={query}
                    canEdit={canUpdateFloor} onCreate={onCreateZone} onSelect={onSelectZone} onVisibility={onZoneVisibility}/>
            </Section>}
        {!query && <>
            <Section title='Tools' icon={<NearMeOutlined fontSize='small'/>}>
                <CanvasToolsPanel mode={toolMode} count={selectedToolCount} onMode={onToolMode} onLayout={onLayoutAction}
                    onLock={onLockSelection} canLock={canLockSelection} onClearMeasure={onClearMeasure}
                    measured={measureActive} snap={snap} onSnap={onSnapChange}/>
            </Section>
        </>}
    </Box>;
}

function DecorChoices({types, canEdit, onPlace}: {types: readonly DecorType[]; canEdit: boolean; onPlace: (type: DecorType) => void}) {
    if (!types.length) return null;

    return <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1, mt: 1}}>
        {types.map((type) => <ButtonBase key={type} aria-label={'Place ' + DECOR_CATALOG[type].label}
            disabled={!canEdit} draggable={canEdit} onDragStart={(event) => {
                event.dataTransfer.setData(DECOR_DRAG_TYPE, type);
                event.dataTransfer.effectAllowed = 'copy';
            }} onClick={() => onPlace(type)}
            sx={{flexDirection: 'column', borderRadius: 1, border: 1, borderColor: 'borderPrimary', py: 0.75,
                '&:hover': {borderColor: 'primary.main'}, '&:focus-visible': {outline: '2px solid #5B8CFF'}}}>
            <DecorThumbnail type={type}/>
            <Typography variant='caption' sx={{textAlign: 'center'}}>{DECOR_CATALOG[type].label}</Typography>
        </ButtonBase>)}
    </Box>;
}

export default memo(LibrarySidebar);
