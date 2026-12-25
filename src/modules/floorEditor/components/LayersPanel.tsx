import {useState} from 'react';
import {Box, ButtonBase, IconButton, Typography} from '@mui/material';
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUp from '@mui/icons-material/KeyboardArrowUp';
import LinkRounded from '@mui/icons-material/LinkRounded';
import LockOpenOutlined from '@mui/icons-material/LockOpenOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';

import type {DecorElement, StructureElement, Table} from '@/types/firestore';
import type {CanvasKey} from '@modules/floorEditor/utils/canvasTools';
import {DECOR_CATALOG} from '@modules/floorEditor/utils/decorArtwork';
import {thinScrollbar} from '@utils/mui/thinScrollbar';

import {structureLabel} from './StructureLibrary';

interface LayersPanelProps {
    /** Back to front. */
    order: string[];
    tables: Table[];
    structures: StructureElement[];
    decor: DecorElement[];
    selection: string[];
    groupedKeys: ReadonlySet<string>;
    isLocked: (key: string) => boolean;
    canEdit: boolean;
    canSelect: (key: CanvasKey) => boolean;
    onSelect: (key: CanvasKey, additive: boolean) => void;
    onLock: (key: string, locked: boolean) => void;
    /** Position in `order` to move the layer to. */
    onMove: (key: string, destination: number) => void;
}

/** Every object on the floor, with the one in front at the top. */
export function LayersPanel({order, tables, structures, decor, selection, groupedKeys, isLocked, canEdit, canSelect,
    onSelect, onLock, onMove}: LayersPanelProps) {
    const [dragged, setDragged] = useState<string | null>(null);
    const names = new Map<string, string>([
        ...tables.map(({id, label}) => ['table:' + id, label] as const),
        ...structures.map(({id, type}) => ['structure:' + id, structureLabel(type)] as const),
        ...decor.map(({id, type, name}) => ['decor:' + id, name || DECOR_CATALOG[type].label] as const),
    ]);

    if (!order.length) return <Typography variant='body2' color='text.secondary' sx={{px: 2}}>This floor is empty.</Typography>;

    return <Box component='ul' aria-label='Layers, front to back' sx={{listStyle: 'none', m: 0, px: 1, py: 0, maxHeight: 360, overflowY: 'auto',
        ...thinScrollbar,
        '@media (pointer: coarse)': {'& .MuiButtonBase-root': {minHeight: 44, minWidth: 44}}}}>
        {order.map((key, index) => {
            const name = names.get(key) ?? '';
            const locked = isLocked(key);
            const selected = selection.includes(key);
            const movable = canEdit && !locked;

            return <Box component='li' key={key} draggable={movable}
                onDragStart={() => setDragged(key)} onDragEnd={() => setDragged(null)}
                onDragOver={(event) => {if (dragged) event.preventDefault();}}
                onDrop={(event) => {
                    if (!dragged) return;
                    event.preventDefault();
                    onMove(dragged, index);
                    setDragged(null);
                }}
                sx={{display: 'flex', alignItems: 'center', borderRadius: 1, opacity: dragged === key ? 0.4 : 1,
                    bgcolor: selected ? 'action.selected' : undefined, '&:hover': {bgcolor: 'action.hover'}}}>
                <ButtonBase aria-pressed={selected} disabled={!canSelect(key as CanvasKey)}
                    onClick={(event) => onSelect(key as CanvasKey, event.shiftKey || event.ctrlKey || event.metaKey)}
                    sx={{flex: 1, minWidth: 0, gap: 0.75, justifyContent: 'flex-start', px: 1, py: 0.75, borderRadius: 1}}>
                    <Typography noWrap variant='body2'>{name}</Typography>
                    {groupedKeys.has(key) && <LinkRounded titleAccess='In a group' sx={{fontSize: 16, color: 'text.secondary'}}/>}
                </ButtonBase>
                {canEdit && <>
                    <IconButton size='small' aria-label={`${locked ? 'Unlock' : 'Lock'} ${name}`} onClick={() => onLock(key, !locked)}
                        sx={{color: locked ? 'warning.main' : 'text.disabled'}}>
                        {locked ? <LockOutlined fontSize='inherit'/> : <LockOpenOutlined fontSize='inherit'/>}
                    </IconButton>
                    <IconButton size='small' aria-label={`Bring ${name} forward`} disabled={!movable || index === order.length - 1}
                        onClick={() => onMove(key, index + 1)}><KeyboardArrowUp fontSize='inherit'/></IconButton>
                    <IconButton size='small' aria-label={`Send ${name} backward`} disabled={!movable || index === 0}
                        onClick={() => onMove(key, index - 1)}><KeyboardArrowDown fontSize='inherit'/></IconButton>
                </>}
            </Box>;
        }).reverse()}
    </Box>;
}
