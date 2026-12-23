import {Box, Button, Switch, Tooltip, Typography} from '@mui/material';
import {AlignHorizontalDistributeCenter, AlignVerticalDistributeCenter, Lock, MousePointer2, Ruler} from 'lucide-react';

import type {LayoutAction, ToolMode} from '@modules/floorEditor/utils/canvasTools';

export function CanvasToolsPanel({mode = 'select', count = 0, onMode, onLayout, onLock, canLock, onClearMeasure, measured, snap, onSnap}: {
    mode?: ToolMode; count?: number; onMode?: (mode: ToolMode) => void; onLayout?: (action: LayoutAction) => void;
    onLock?: () => void; canLock?: boolean; onClearMeasure?: () => void; measured?: boolean;
    snap?: boolean; onSnap?: (snap: boolean) => void;
}) {
    const alignments: [LayoutAction, string][] = [
        ['left', 'Left'], ['centerX', 'Center X'], ['right', 'Right'],
        ['top', 'Top'], ['centerY', 'Center Y'], ['bottom', 'Bottom'],
    ];

    return <Box sx={{display: 'grid', gap: 1.25}}>
        <Box sx={{display: 'grid', gap: 0.75}}>
            <Button size='small' variant={mode === 'multi' ? 'contained' : 'outlined'} startIcon={<MousePointer2 size={16}/>}
                aria-pressed={mode === 'multi'} onClick={() => onMode?.(mode === 'multi' ? 'select' : 'multi')}
                sx={{textTransform: 'none', justifyContent: 'flex-start'}}>Multi-select</Button>
            <Button size='small' variant={mode === 'measure' ? 'contained' : 'outlined'} startIcon={<Ruler size={16}/>}
                aria-pressed={mode === 'measure'} onClick={() => onMode?.(mode === 'measure' ? 'select' : 'measure')}
                sx={{textTransform: 'none', justifyContent: 'flex-start'}}>Measure</Button>
            {mode === 'multi' && <Typography variant='caption' color='text.secondary'>
                {count} selected · Tap objects to select or deselect. Drag a selected object to move the group.
            </Typography>}
            {mode === 'measure' && <>
                <Typography variant='caption' color='text.secondary'>Pick two points on the canvas to measure distance in canvas units.</Typography>
                <Button size='small' disabled={!measured} onClick={onClearMeasure}>Clear measurement</Button>
            </>}
        </Box>
        <Box sx={{borderTop: 1, borderColor: 'borderPrimary', pt: 1}}>
            <Typography variant='body2' sx={{fontWeight: 600, mb: 0.75}}>Align</Typography>
            <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 0.5}}>
                {alignments.map(([action, label]) => <Button key={action} size='small' variant='outlined' disabled={count < 2}
                    onClick={() => onLayout?.(action)} sx={{textTransform: 'none', minWidth: 0, px: 0.5}}>{label}</Button>)}
            </Box>
        </Box>
        <Box sx={{borderTop: 1, borderColor: 'borderPrimary', pt: 1}}>
            <Typography variant='body2' sx={{fontWeight: 600, mb: 0.75}}>Distribute</Typography>
            <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 0.5}}>
                {(['horizontal', 'vertical'] as const).map((action) => <Button key={action} size='small' variant='outlined'
                    startIcon={action === 'horizontal' ? <AlignHorizontalDistributeCenter size={15}/> : <AlignVerticalDistributeCenter size={15}/>}
                    disabled={count < 3} onClick={() => onLayout?.(action)} sx={{textTransform: 'none', px: 0.5}}>
                    {action === 'horizontal' ? 'Horizontal' : 'Vertical'}
                </Button>)}
            </Box>
        </Box>
        <Button size='small' variant='outlined' disabled={!canLock} startIcon={<Lock size={16}/>}
            onClick={onLock} sx={{textTransform: 'none'}}>Lock selection</Button>
        <Tooltip title='When on, objects snap to grid lines as you place or move them.' describeChild arrow>
            <Box sx={{display: 'flex', alignItems: 'center', gap: 0.75}}>
                <Typography variant='body2'>Snap to grid</Typography>
                <Switch size='small' checked={!!snap} onChange={(event) => onSnap?.(event.target.checked)}
                    slotProps={{input: {'aria-label': 'Snap to grid'}}}/>
            </Box>
        </Tooltip>
    </Box>;
}
