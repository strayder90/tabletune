import {Box, ButtonBase, Divider, Typography} from '@mui/material';
import {alpha, styled} from '@mui/material/styles';
import {AppWindow, Columns3, createLucideIcon, DoorOpen, LogIn, LogOut, PanelsLeftRight, PencilRuler, Square} from 'lucide-react';

import type {StructureType} from '@/types/firestore';

export const STRUCTURE_DRAG_TYPE = 'application/x-tabletune-structure';
const Stairs = createLucideIcon('Stairs', [['path', {d: 'M2 20h5v-6h5V8h5V3h5', key: 'steps'}]]);
const icons = {wall: Square, door: DoorOpen, window: AppWindow, column: Columns3,
    divider: PanelsLeftRight, stairs: Stairs, entrance: LogIn, exit: LogOut} satisfies Record<StructureType, typeof Square>;
export const STRUCTURE_TYPES = Object.keys(icons) as StructureType[];
export const structureLabel = (type: StructureType) => type.charAt(0).toUpperCase() + type.slice(1);

const Tool = styled(ButtonBase)(({theme}) => ({
    minWidth: 0, minHeight: 44, padding: theme.spacing(0.5, 1), gap: theme.spacing(1),
    justifyContent: 'flex-start', borderRadius: 6, color: theme.palette.text.primary,
    fontSize: 14, fontWeight: 500, textAlign: 'left', lineHeight: 1.4,
    transition: theme.transitions.create('background-color', {duration: theme.transitions.duration.shortest}),
    '& svg': {flexShrink: 0, color: theme.palette.text.secondary},
    '&&:hover': {backgroundColor: theme.palette.backgroundSurfaceLight},
    '&[aria-pressed=true]': {
        backgroundColor: alpha(theme.palette.primary.main, 0.14),
        boxShadow: 'inset 2px 0 ' + theme.palette.primary.main,
        '& svg': {color: theme.palette.common.white},
    },
    '&:focus-visible': {outline: '2px solid ' + theme.palette.primary.main, outlineOffset: -2},
    '&:disabled': {opacity: 0.5},
    '@container (max-width: 215px)': {paddingInline: 4, gap: 5, fontSize: 12},
}));

export function StructureLibrary({onPlace, onStartDraw, canEdit, activeTool, query = ''}: {
    onPlace: (type: StructureType) => void;
    onStartDraw: (type: StructureType) => void;
    canEdit: boolean;
    activeTool?: StructureType | 'draw';
    query?: string;
}) {
    const tools = STRUCTURE_TYPES.filter((type) => type.includes(query));

    return <Box sx={{containerType: 'inline-size'}}>
        <Typography variant='caption' component='p' color='text.disabled' sx={{mb: 1.25, lineHeight: 1.45, textWrap: 'balance'}}>
            Select an element to add to your floor plan
        </Typography>
        <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 0.75,
            whiteSpace: 'nowrap', '@container (max-width: 165px)': {gridTemplateColumns: '1fr'}}}>
            {tools.map((type) => {
                const Icon = icons[type];

                return <Tool key={type} aria-pressed={activeTool === type} disabled={!canEdit}
                    draggable={canEdit} onDragStart={(event) => {
                        event.dataTransfer.setData(STRUCTURE_DRAG_TYPE, type);
                        event.dataTransfer.effectAllowed = 'copy';
                    }} onClick={() => onPlace(type)}>
                    <Icon size={18} strokeWidth={1.8} aria-hidden/>{structureLabel(type)}
                </Tool>;
            })}
        </Box>
        {'draw wall'.includes(query) && <>
            {tools.length > 0 && <Divider sx={{my: 1}}/>}
            <Tool disabled={!canEdit} aria-label='Draw wall' aria-pressed={activeTool === 'draw'}
                onClick={() => onStartDraw('wall')} sx={{width: '100%'}}>
                <PencilRuler size={18} strokeWidth={1.8} aria-hidden/>
                <Box component='span'>Draw wall
                    <Typography component='span' variant='caption' color='text.disabled' sx={{display: 'block', lineHeight: 1.4}}>
                        Click and drag to create a wall
                    </Typography>
                </Box>
            </Tool>
        </>}
    </Box>;
}
