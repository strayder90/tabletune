import React, {useState, useCallback} from 'react';
import {
    Box,
    IconButton,
    TextField,
    Typography,
    Stack,
    CircularProgress,
    ButtonBase,
} from '@mui/material';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import UndoIcon from '@mui/icons-material/Undo';
import RedoIcon from '@mui/icons-material/Redo';
import GridOnIcon from '@mui/icons-material/GridOn';
import GridOffIcon from '@mui/icons-material/GridOff';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import FitScreenIcon from '@mui/icons-material/FitScreen';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import SaveIcon from '@mui/icons-material/Save';

import type {FloorEditorTopBarProps, SaveState} from '@modules/floorEditor/types';

function FloorEditorTopBar({
    floorName,
    isGridVisible,
    isPreviewMode,
    zoomPercent,
    saveState,
    canRenameFloor = true,
    onFloorNameChange,
    onGridToggle,
    onPreviewToggle,
    onZoomIn,
    onZoomOut,
    onFitToScreen,
    onSave,
}: FloorEditorTopBarProps): React.JSX.Element {
    const [localName, setLocalName] = useState(floorName);

    // Sync when floorName prop changes
    React.useEffect(() => {
        setLocalName(floorName);
    }, [floorName]);

    const handleNameBlur = useCallback(() => {
        const trimmed = localName.trim();

        if (trimmed && trimmed !== floorName) {
            onFloorNameChange(trimmed);
        } else if (!trimmed) {
            // Reset to previous value if empty
            setLocalName(floorName);
        }
    }, [localName, floorName, onFloorNameChange]);

    const renderSaveState = (state: SaveState): React.JSX.Element => {
        switch (state) {
            case 'saved':
                return (
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                        <CheckCircleIcon color='success' fontSize='small' />
                        <Typography variant='caption' color='text.secondary'>
                            Saved
                        </Typography>
                    </Box>
                );
            case 'saving':
                return (
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                        <CircularProgress size={16} />
                        <Typography variant='caption' color='text.secondary'>
                            Saving...
                        </Typography>
                    </Box>
                );
            case 'unsaved':
                return (
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                        <SaveIcon color='action' fontSize='small' />
                        <Typography variant='caption' color='text.secondary'>
                            Save
                        </Typography>
                    </Box>
                );
        }
    };

    if (isPreviewMode) {
        // Preview mode: minimal layout
        return (
            <Box
                sx={[
                    {
                        width: '100%',
                        height: 48,
                        bgcolor: 'background.paper',
                        borderBottom: 1,
                        borderColor: 'divider',
                        display: 'flex',
                        alignItems: 'center',
                        px: 1,
                        flexShrink: 0,
                        pt: 0,
                    },
                    {height: 'calc(48px + env(safe-area-inset-top))', pt: 'env(safe-area-inset-top)'},
                ]}
                role='toolbar'
                data-testid='floor-editor-topbar'
            >
                <Typography
                    variant='body1'
                    sx={{
                        flex: 1,
                        textAlign: 'center',
                        color: 'text.primary',
                    }}
                >
                    {floorName}
                </Typography>
                <IconButton
                    onClick={onPreviewToggle}
                    aria-label='Exit preview mode'
                    size='small'
                >
                    <VisibilityOffIcon />
                </IconButton>
            </Box>
        );
    }

    return (
        <Box
            sx={[
                {
                    width: '100%',
                    height: 48,
                    bgcolor: 'background.paper',
                    borderBottom: 1,
                    borderColor: 'divider',
                    display: 'flex',
                    alignItems: 'center',
                    px: 1,
                    gap: 0.5,
                    flexShrink: 0,
                    pt: 0,
                },
                {height: 'calc(48px + env(safe-area-inset-top))', pt: 'env(safe-area-inset-top)'},
            ]}
            role='toolbar'
            data-testid='floor-editor-topbar'
        >
            {/* Left group — disabled buttons */}
            <IconButton disabled aria-label='Import floor plan' size='small'>
                <UploadFileIcon />
            </IconButton>
            <IconButton disabled aria-label='Export floor plan' size='small'>
                <FileDownloadIcon />
            </IconButton>
            <IconButton disabled aria-label='Undo' size='small'>
                <UndoIcon />
            </IconButton>
            <IconButton disabled aria-label='Redo' size='small'>
                <RedoIcon />
            </IconButton>

            {/* Center — Floor name */}
            <Box sx={{flex: 1, mx: 'auto', maxWidth: 400}}>
                {canRenameFloor ? (
                    <TextField
                        value={localName}
                        onChange={(e) => setLocalName(e.target.value)}
                        onBlur={handleNameBlur}
                        variant='standard'
                        size='small'
                        fullWidth
                        slotProps={{htmlInput: {'aria-label': 'Floor name', maxLength: 100}}}
                    />
                ) : (
                    /* Read-only: the title stays, the save-on-blur input goes. */
                    <Typography sx={{fontWeight: 600, color: 'text.primary'}}>{floorName}</Typography>
                )}
            </Box>

            {/* Right group */}
            <IconButton onClick={onGridToggle} aria-label='Toggle grid' size='small'>
                {isGridVisible ? <GridOnIcon /> : <GridOffIcon />}
            </IconButton>
            <IconButton onClick={onPreviewToggle} aria-label='Toggle preview' size='small'>
                <VisibilityIcon />
            </IconButton>

            {/* Zoom controls */}
            <Stack direction='row' spacing={0.25} sx={{alignItems: 'center'}}>
                <IconButton onClick={onZoomOut} aria-label='Zoom out' size='small'>
                    <ZoomOutIcon />
                </IconButton>
                <Typography
                    variant='body2'
                    color='text.secondary'
                    sx={{minWidth: 40, textAlign: 'center'}}
                >
                    {`${zoomPercent}%`}
                </Typography>
                <IconButton onClick={onZoomIn} aria-label='Zoom in' size='small'>
                    <ZoomInIcon />
                </IconButton>
                <IconButton onClick={onFitToScreen} aria-label='Fit to screen' size='small'>
                    <FitScreenIcon />
                </IconButton>
            </Stack>

            {/* Save state */}
            <ButtonBase
                onClick={onSave}
                aria-label='Save floor plan'
                sx={{borderRadius: 1, px: 0.5}}
            >
                <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 90}}>
                    {renderSaveState(saveState)}
                </Box>
            </ButtonBase>
        </Box>
    );
}

export default FloorEditorTopBar;
