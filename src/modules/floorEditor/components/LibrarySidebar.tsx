import {useState, type ReactNode} from 'react';
import {BrickWall} from 'lucide-react';
import {Box, ButtonBase, IconButton, InputAdornment, TextField, Typography} from '@mui/material';
import {CategoryOutlined, ChairOutlined, ChevronLeft, ChevronRight, ExpandMore, InterestsOutlined, NearMeOutlined, Search} from '@mui/icons-material';

import {LIBRARY_TABLE_TEMPLATES} from '@modules/floorEditor/utils/tableUtils';
import type {LibrarySidebarProps} from '@modules/floorEditor/types';

import {TableThumbnail} from './TableThumbnail';
import {StructureLibrary, STRUCTURE_TYPES} from './StructureLibrary';

export const FLOOR_DRAG_TYPE = 'application/x-tabletune-template';

function Section({title, icon, children, expanded = false, forceOpen}: {
    title: string; icon: ReactNode; children: ReactNode; expanded?: boolean; forceOpen?: boolean;
}) {
    const [open, setOpen] = useState(expanded);
    const visible = forceOpen || open;

    return <Box data-testid={`sidebar-section-${title.toLowerCase().replace('&', 'and').replaceAll(' ', '-')}`}
        sx={{borderTop: 1, borderColor: 'borderPrimary', pb: visible ? 1.5 : 0}}>
        <ButtonBase onClick={() => setOpen(!open)} aria-expanded={visible} aria-label={title.replace('&', 'and') + ' section'}
            sx={{width: '100%', py: 1.3, px: 0.75, borderRadius: 1.5, gap: 1, color: 'text.primary', fontSize: 15, fontWeight: 600, justifyContent: 'flex-start',
                transition: 'background-color 160ms ease', '&:hover': {bgcolor: 'action.hover'},
                '@container (max-width: 185px)': {fontSize: 13, gap: 0.5}}}>
            {icon}{title}{visible ? <ExpandMore fontSize='small' sx={{ml: 'auto'}}/> : <ChevronRight fontSize='small' sx={{ml: 'auto'}}/>}
        </ButtonBase>
        {visible && children}
    </Box>;
}

const features = ['Bar', 'Stage', 'DJ Booth', 'Pool', 'Palm Tree', 'Fountain', 'Decoration'];
const shapes = ['Rectangle', 'Circle', 'Line', 'Arrow', 'Diamond'];

function LibrarySidebar({floorMapId, onPlaceTable, canCreateTable = true, canUpdateFloor = false,
    onPlaceStructure, onDrawStructure, activeStructureTool, onCollapse}: LibrarySidebarProps) {
    const [search, setSearch] = useState('');
    const query = search.trim().toLowerCase();
    const matches = (name: string) => name.toLowerCase().includes(query);
    const tables = LIBRARY_TABLE_TEMPLATES.filter((template) => matches(template.label));

    return <Box data-testid='library-sidebar' sx={{height: '100%', px: 1.75, containerType: 'inline-size', bgcolor: 'background.paper', overflowY: 'auto', scrollbarWidth: 'none',
        borderRight: 1, borderColor: 'borderPrimary'}}>
        <Box sx={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.4}}>
            <Typography sx={{fontSize: 18, fontWeight: 650}}>Library</Typography>
            {onCollapse && <IconButton size='small' aria-label='Collapse library' onClick={onCollapse}><ChevronLeft /></IconButton>}
        </Box>
        <TextField fullWidth size='small' placeholder='Search elements' value={search} onChange={(e) => setSearch(e.target.value)}
            slotProps={{htmlInput: {'aria-label': 'Search elements'}, input: {startAdornment: <InputAdornment position='start'><Search fontSize='small'/></InputAdornment>}}}
            sx={{mb: 2}}/>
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
                                background: 'linear-gradient(145deg,#222A38,#151A24)', py: 1.25, gap: 0.7,
                                '&:hover': {borderColor: 'primary.main'}, '&:focus-visible': {outline: '2px solid #5B8CFF'}}}>
                            <TableThumbnail shape={shape} size={80}/>
                            <Typography variant='body2' sx={{fontWeight: 500}}>{label}</Typography>
                            <Typography variant='caption' sx={{position: 'absolute', top: 3, right: 7, color: 'text.secondary'}}>{capacity}</Typography>
                        </ButtonBase>)}
                </Box>}
            {canCreateTable && !tables.length && <Typography variant='body2'>No matching tables</Typography>}
        </Section>
        {onPlaceStructure && onDrawStructure && (matches('Structure') || matches('Draw wall') || STRUCTURE_TYPES.some(matches)) &&
            <Section title='Structure' icon={<BrickWall size={20} strokeWidth={1.8}/>} forceOpen={!!query}>
                <StructureLibrary canEdit={canUpdateFloor} onPlace={onPlaceStructure} onStartDraw={onDrawStructure}
                    activeTool={activeStructureTool} query={matches('Structure') ? '' : query}/>
            </Section>}
        {!query && <>
            <Section title='Venue Features' icon={<InterestsOutlined fontSize='small'/>}><Upcoming items={features}/></Section>
            <Section title='Basic Shapes' icon={<CategoryOutlined fontSize='small'/>}><Upcoming items={shapes}/></Section>
            <Section title='Tools' icon={<NearMeOutlined fontSize='small'/>}>
                <Typography variant='body2'>Select</Typography><Typography variant='body2' color='text.disabled'>Draw</Typography>
            </Section>
        </>}
    </Box>;
}

function Upcoming({items}: {items: string[]}) {
    return items.map((item) => <Box key={item} sx={{display: 'flex', justifyContent: 'space-between', py: 0.5}}>
        <Typography variant='body2'>{item}</Typography><Typography color='text.disabled' variant='caption'>coming soon</Typography>
    </Box>);
}

export default LibrarySidebar;
