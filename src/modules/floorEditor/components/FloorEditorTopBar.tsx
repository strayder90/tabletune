import {memo, useRef, useState} from 'react';
import {Box, Button, Chip, CircularProgress, Divider, IconButton, Menu, MenuItem, Stack, Tooltip, Typography} from '@mui/material';
import {
    AddRounded, ArrowBackRounded, CheckRounded, ChevronRightRounded, CloudDoneOutlined, DeleteOutlined, EditNoteOutlined, FileDownloadOutlined, ImageOutlined, PictureAsPdfOutlined,
    FitScreenRounded, GridOnRounded, MoreHorizRounded, NearMeOutlined, PanToolOutlined, RedoRounded,
    RemoveRounded, SaveOutlined, UndoRounded, UploadFileOutlined, ViewSidebarOutlined, VisibilityOutlined, VisibilityOffOutlined,
} from '@mui/icons-material';

import type {FloorEditorTopBarProps} from '@modules/floorEditor/types';
import {FloorLevelSwitch} from '@/components/FloorLevelSwitch';

const EXPORTS = [
    {format: 'json', label: 'Export floor plan', hint: 'TableTune JSON · Can be imported again', Icon: FileDownloadOutlined},
    {format: 'png', label: 'Export as image', hint: 'PNG · The floor on screen', Icon: ImageOutlined},
    {format: 'pdf', label: 'Export as PDF', hint: 'A4 · Every floor on its own page', Icon: PictureAsPdfOutlined},
] as const;

function FloorEditorTopBar({
    levels,
    floorName, isGridVisible, isPreviewMode, zoomPercent, saveState, onSave, onDiscard, dirty,
    onGridToggle, onPreviewToggle, onZoomIn, onZoomOut, onFitToScreen,
    onExit, onImport, onExport, canExportFile = true, onUndo, onRedo, onPanMode, panMode, drawing, onLibraryToggle, onInspectorToggle, libraryOpen, inspectorOpen,
}: FloorEditorTopBarProps) {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const file = useRef<HTMLInputElement>(null);

    const busy = saveState === 'saving';

    return <>
        <Box role='toolbar' data-testid='floor-editor-topbar' sx={[{
            gridArea: 'header', display: 'flex', alignItems: 'center', px: 1.75, gap: 0.75, minWidth: 0,
            height: 48, pt: 0, borderBottom: 1, borderColor: 'borderPrimary', bgcolor: 'background.paper',
        }, {height: 'calc(48px + env(safe-area-inset-top))', pt: 'env(safe-area-inset-top)'}, {
            '@media (min-width: 1000px)': {height: 'calc(64px + env(safe-area-inset-top))'},
        }]}>
            {onExit && <IconButton aria-label='Back to floor maps' onClick={onExit} disabled={busy}><ArrowBackRounded /></IconButton>}
            <Stack direction='row' sx={{alignItems: 'center', gap: 1, display: {xs: 'none', md: 'flex'}}}>
                <svg width='34' height='32' viewBox='0 0 34 32' aria-hidden='true'>
                    <path fill='#4261E5' d='M1 9 17 3 33 9 17 15Z'/>
                    <path fill='#3051CC' d='M1 9 17 15V21L6 17 4 25 1 26Z'/>
                    <path fill='#6979FF' d='M17 15 33 9V25L30 24 17 30Z'/>
                </svg>
                <Typography variant='h6' sx={{fontWeight: 700, fontSize: 23}}>TableTune</Typography>
                <Divider orientation='vertical' flexItem sx={{mx: 1}} />
                <Typography sx={{whiteSpace: 'nowrap'}}>Floor editor</Typography>
                <ChevronRightRounded color='action' />
            </Stack>
            <Typography noWrap sx={{fontWeight: 600}}>{floorName}</Typography>
            <Box sx={{flex: 1}} />
            <Box role='status' sx={{whiteSpace: 'nowrap'}}>
                <Chip size='small' variant='outlined' color={busy || saveState === 'saved' ? 'default' : 'warning'}
                    icon={busy ? <CircularProgress size={16}/> : saveState === 'saved' ? <CloudDoneOutlined/> : <EditNoteOutlined/>}
                    label={busy ? 'Saving...' : saveState === 'saved' ? 'No unsaved changes' : 'Unsaved changes'}
                    sx={{height: 32, fontSize: 13, '& .MuiChip-icon': {
                        fontSize: 17, ...(saveState === 'saved' ? {color: 'success.main'} : {}),
                    }, '& .MuiChip-label': {px: 1}}}/>
            </Box>
            <Button size='small' variant='outlined' onClick={onPreviewToggle} aria-label={isPreviewMode ? 'Exit preview mode' : 'Toggle preview'}
                sx={{textTransform: 'none', color: 'text.primary', borderColor: 'text.secondary', whiteSpace: 'nowrap', height: 32}}
                startIcon={isPreviewMode ? <VisibilityOffOutlined/> : <VisibilityOutlined/>}>
                {isPreviewMode ? 'Exit preview' : 'Preview'}
            </Button>
            {!isPreviewMode && <>
                <Button size='small' variant='contained' startIcon={<SaveOutlined/>} disabled={!dirty || busy} onClick={onSave}
                    sx={{textTransform: 'none', height: 32}}>Save</Button>
                <Button size='small' variant='contained' startIcon={<CheckRounded/>} disabled={busy} onClick={onExit}
                    sx={{textTransform: 'none', height: 32, px: 1.75, background: 'linear-gradient(110deg,#5B8CFF,#805AF4)'}}>Done</Button>
                <IconButton aria-label='Floor menu' aria-haspopup='menu' aria-expanded={Boolean(anchor)}
                    onClick={(event) => setAnchor(event.currentTarget)}><MoreHorizRounded /></IconButton>
                <input type='file' ref={file} hidden accept='.json,application/json' aria-label='Choose floor JSON'
                    onChange={(event) => {
                        const picked = event.target.files?.[0];

                        if (picked) onImport?.(picked);
                        event.target.value = '';
                    }} />
                <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
                    <MenuItem aria-label='Import floor plan' disabled={busy || !onImport} onClick={() => {setAnchor(null); file.current?.click();}}>
                        <UploadFileOutlined sx={{mr: 1}}/><Box>Import floor plan
                            <Typography sx={{display: 'block'}} variant='caption' color='text.secondary'>TableTune JSON · Creates an inactive copy</Typography>
                        </Box>
                    </MenuItem>
                    <Divider/>
                    {EXPORTS.map(({format, label, hint, Icon}) => <MenuItem key={format} aria-label={label}
                        disabled={busy || !onExport || (format === 'json' && !canExportFile)}
                        onClick={() => {setAnchor(null); onExport?.(format);}}>
                        <Icon sx={{mr: 1}}/><Box>{label}
                            <Typography sx={{display: 'block'}} variant='caption' color='text.secondary'>
                                {format === 'json' && !canExportFile ? 'Save your changes first' : hint}
                            </Typography>
                        </Box>
                    </MenuItem>)}
                </Menu>
            </>}
        </Box>
        {!isPreviewMode && <Stack direction='row' role='toolbar' aria-label='Canvas tools' sx={{
            gridArea: 'tools', bgcolor: 'background.paper', alignItems: 'center', px: 1, gap: 0.5,
            height: 42, overflowX: 'auto', scrollbarWidth: 'none', borderBottom: 1, borderColor: 'borderPrimary',
            '& .MuiIconButton-root': {borderRadius: 1, p: 0.65},
            '& .MuiIconButton-root > svg': {fontSize: 19},
            '& [aria-pressed=true]': {color: '#fff', bgcolor: 'primary.main'},
        }}>
            {onLibraryToggle && <Tooltip title={libraryOpen ? 'Hide library' : 'Show library'}><IconButton
                aria-label={libraryOpen ? 'Hide library' : 'Show library'} aria-pressed={!!libraryOpen} onClick={onLibraryToggle}>
                <ViewSidebarOutlined sx={{transform: 'scaleX(-1)'}}/></IconButton></Tooltip>}
            <IconButton aria-label='Undo' title='Undo' disabled={!onUndo} onClick={onUndo}><UndoRounded/></IconButton>
            <IconButton aria-label='Redo' title='Redo' disabled={!onRedo} onClick={onRedo}><RedoRounded/></IconButton>
            <Divider orientation='vertical' sx={{height: 22, mx: 0.5}}/>
            <Button size='small' variant='outlined' color='inherit' startIcon={<DeleteOutlined/>} disabled={!dirty || busy} onClick={onDiscard}
                sx={{textTransform: 'none', height: 30, color: 'primary.light', borderColor: 'primary.main', whiteSpace: 'nowrap',
                    '&:hover': {borderColor: 'primary.light'}}}>Discard</Button>
            <Divider orientation='vertical' sx={{height: 22, mx: 0.5}}/>
            <Tooltip title='Select'><IconButton aria-label='Select' aria-pressed={!panMode && !drawing} onClick={() => onPanMode?.(false)}><NearMeOutlined sx={{transform: 'rotate(-90deg)'}}/></IconButton></Tooltip>
            <Tooltip title='Pan'><IconButton aria-label='Pan' aria-pressed={!!panMode} onClick={() => onPanMode?.(true)}><PanToolOutlined fontSize='small'/></IconButton></Tooltip>
            <Tooltip title='Toggle grid'><IconButton aria-label='Toggle grid' color={isGridVisible ? 'primary' : 'default'} onClick={onGridToggle}><GridOnRounded fontSize='small'/></IconButton></Tooltip>
            <Box sx={{flex: 1}}/>
            {levels && <>
                <FloorLevelSwitch {...levels} showLabel/>
                <Divider orientation='vertical' sx={{height: 22, mx: 0.75}}/>
            </>}
            <Stack direction='row' sx={{alignItems: 'center', border: 1, borderColor: 'borderPrimary', borderRadius: 1}}>
                <IconButton aria-label='Zoom out' onClick={onZoomOut}><RemoveRounded fontSize='small'/></IconButton>
                <Typography variant='body2' sx={{minWidth: 55, textAlign: 'center'}}>{zoomPercent}%</Typography>
                <IconButton aria-label='Zoom in' onClick={onZoomIn}><AddRounded fontSize='small'/></IconButton>
            </Stack>
            <Tooltip title='Fit to screen'><IconButton aria-label='Fit to screen' onClick={onFitToScreen}><FitScreenRounded/></IconButton></Tooltip>
            <Tooltip title={inspectorOpen ? 'Hide properties' : 'Show properties'}><IconButton aria-label='Toggle properties'
                aria-pressed={!!inspectorOpen} onClick={onInspectorToggle}><ViewSidebarOutlined fontSize='small'/></IconButton></Tooltip>
        </Stack>}
    </>;
}

export default memo(FloorEditorTopBar);
