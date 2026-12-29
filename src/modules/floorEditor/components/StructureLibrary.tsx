import {Box, ButtonBase, Typography} from '@mui/material';
import {alpha, lighten, styled} from '@mui/material/styles';
import {AppWindow, Check, createLucideIcon, DoorOpen, Lightbulb, LogIn, LogOut, PencilRuler, Square} from 'lucide-react';

import type {StructureType} from '@/types/firestore';

export const STRUCTURE_DRAG_TYPE = 'application/x-tabletune-structure';
const Stairs = createLucideIcon('Stairs', [['path', {d: 'M2 20h5v-6h5V8h5V3h5', key: 'steps'}]]);
const Column = createLucideIcon('Column', [['path', {d: 'M4 3h16M4 21h16M6 3v18M10 3v18M14 3v18M18 3v18', key: 'pillars'}]]);
const Dividers = createLucideIcon('Dividers', [
    ['rect', {x: 4, y: 3, width: 6, height: 18, rx: 1, key: 'left'}], ['rect', {x: 14, y: 3, width: 6, height: 18, rx: 1, key: 'right'}],
]);
const icons = {wall: Square, door: DoorOpen, window: AppWindow, column: Column,
    divider: Dividers, stairs: Stairs, entrance: LogIn, exit: LogOut} satisfies Record<StructureType, typeof Square>;
export const STRUCTURE_TYPES = Object.keys(icons) as StructureType[];
export const structureLabel = (type: StructureType) => type.charAt(0).toUpperCase() + type.slice(1);

const Tool = styled(ButtonBase)(({theme}) => ({
    position: 'relative', minWidth: 0, minHeight: 48, padding: theme.spacing(0.75, 1.5), gap: theme.spacing(1.25),
    justifyContent: 'flex-start', borderRadius: 10, color: theme.palette.text.primary,
    border: `1px solid ${theme.palette.borderPrimary}`, backgroundColor: theme.palette.backgroundInput,
    fontSize: 14, fontWeight: 500, textAlign: 'left', lineHeight: 1.4,
    transition: theme.transitions.create(['background-color', 'border-color', 'box-shadow'], {duration: theme.transitions.duration.shortest}),
    '& svg': {flexShrink: 0, color: theme.palette.mode === 'light' ? theme.palette.secondary.dark : lighten(theme.palette.secondary.light, 0.45)},
    '&&:hover': {backgroundColor: theme.palette.backgroundSurfaceLight, borderColor: theme.palette.borderLight},
    '&&[aria-pressed=true]': {
        borderColor: theme.palette.secondary.light,
        backgroundImage: theme.palette.mode === 'light' ? 'none' : `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.5)}, ${alpha(theme.palette.secondary.dark, 0.55)})`,
        boxShadow: `0 0 10px ${alpha(theme.palette.secondary.main, 0.45)}`,
        '& > svg': {color: theme.palette.mode === 'light' ? theme.palette.secondary.dark : theme.palette.common.white},
    },
    '&:focus-visible': {outline: '2px solid ' + theme.palette.primary.main, outlineOffset: 2},
    '&:disabled': {opacity: 0.5},
    '@container (max-width: 215px)': {paddingInline: 6, gap: 5, fontSize: 12, '& > svg': {width: 16, height: 16}},
}));

/** Marks the tool in use. It sits on the corner, so it never covers a long label in a narrow sidebar. */
const activeMark = <Box component='span' aria-hidden sx={{position: 'absolute', top: -5, right: -5, width: 18, height: 18, borderRadius: '50%',
    display: 'grid', placeItems: 'center', bgcolor: 'secondary.main', '& svg': {color: 'common.white'}}}><Check size={12} strokeWidth={3}/></Box>;

export function StructureLibrary({onPlace, onStartDraw, canEdit, activeTool, query = ''}: {
    onPlace: (type: StructureType) => void;
    onStartDraw: (type: StructureType) => void;
    canEdit: boolean;
    activeTool?: StructureType | 'draw';
    query?: string;
}) {
    const tools = STRUCTURE_TYPES.filter((type) => type.includes(query));

    return <Box sx={{containerType: 'inline-size'}}>
        <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1,
            whiteSpace: 'nowrap', '@container (max-width: 165px)': {gridTemplateColumns: '1fr'}}}>
            {tools.map((type) => {
                const Icon = icons[type];

                return <Tool key={type} aria-pressed={activeTool === type} disabled={!canEdit}
                    draggable={canEdit} onDragStart={(event) => {
                        event.dataTransfer.setData(STRUCTURE_DRAG_TYPE, type);
                        event.dataTransfer.effectAllowed = 'copy';
                    }} onClick={() => onPlace(type)}>
                    <Icon size={20} strokeWidth={1.8} aria-hidden/>{structureLabel(type)}{activeTool === type && activeMark}
                </Tool>;
            })}
        </Box>
        {'draw wall'.includes(query) &&
            <Tool disabled={!canEdit} aria-label='Draw wall' aria-pressed={activeTool === 'draw'}
                onClick={() => onStartDraw('wall')} sx={{width: '100%', mt: tools.length ? 1 : 0}}>
                <PencilRuler size={20} strokeWidth={1.8} aria-hidden/>
                <Box component='span'>Draw wall
                    <Typography component='span' variant='caption' color='text.disabled' sx={{display: 'block', lineHeight: 1.4}}>
                        Click and drag to create a wall
                    </Typography>
                </Box>
                {activeTool === 'draw' && activeMark}
            </Tool>}
        <Box sx={{display: 'flex', alignItems: 'center', gap: 1, mt: 1.5, px: 1.25, py: 1, borderRadius: '8px',
            border: 1, borderColor: 'borderPrimary', bgcolor: 'backgroundInput', color: ({palette}) => palette.mode === 'light' ? palette.secondary.dark : palette.secondary.light}}>
            <Lightbulb size={18} strokeWidth={1.8} aria-hidden style={{flexShrink: 0}}/>
            <Typography variant='caption' sx={{fontStyle: 'italic', lineHeight: 1.4}}>Tip: Drag and drop elements onto the floor plan</Typography>
        </Box>
    </Box>;
}
