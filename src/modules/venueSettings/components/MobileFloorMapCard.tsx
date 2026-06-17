import React, {useState} from 'react';
import {
    Box,
    Button,
    Card,
    Chip,
    IconButton,
    Menu,
    MenuItem,
    Stack,
    Tooltip,
    Typography,
} from '@mui/material';
import {
    DeleteOutlined,
    EditOutlined,
    MoreVert,
    OpenInNew,
    StarBorder,
} from '@mui/icons-material';

import type {MobileFloorMapCardProps} from '@modules/venueSettings/types';
import {timeAgo, formatDimensions, formatGridStep} from '@modules/venueSettings/utils/venueSettingsUtils';

function MobileFloorMapCard({
    floorMap,
    onOpenEditor,
    onRename,
    onSetActive,
    onDelete,
}: MobileFloorMapCardProps): React.JSX.Element {
    // ── Action menu state ──
    const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

    function handleMenuOpen(event: React.MouseEvent<HTMLElement>): void {
        setMenuAnchor(event.currentTarget);
    }

    function handleMenuClose(): void {
        setMenuAnchor(null);
    }

    function handleMenuAction(action: () => void): void {
        action();
        handleMenuClose();
    }

    return (
        <Card
            sx={{
                bgcolor: 'backgroundSurface',
                border: '1px solid',
                borderColor: 'borderPrimary',
                borderRadius: 2,
                p: 2,
            }}
        >
            <Stack spacing={1}>
                {/* Row 1: Name + Active chip */}
                <Stack direction='row' sx={{justifyContent: 'space-between', alignItems: 'center'}}>
                    <Typography variant='body1' sx={{fontWeight: 700, fontSize: 16, color: 'text.primary'}}>
                        {floorMap.name}
                    </Typography>
                    {floorMap.activeMap ? (
                        <Chip size='small' color='success' label='Active' />
                    ) : null}
                </Stack>

                {/* Row 2: Dimensions · Grid Step · Tables count */}
                <Typography variant='body2' sx={{color: 'text.secondary'}}>
                    {formatDimensions(floorMap.canvasWidth, floorMap.canvasHeight)}
                    {' · '}
                    {formatGridStep(floorMap.gridStep)}
                    {' grid'}
                </Typography>

                {/* Row 3: Last updated */}
                <Typography variant='caption' sx={{color: 'text.disabled'}}>
                    Updated {timeAgo(floorMap.updatedAt)}
                </Typography>

                {/* Row 4: Actions */}
                <Stack direction='row' sx={{justifyContent: 'space-between', alignItems: 'center'}}>
                    <Button
                        size='small'
                        variant='text'
                        startIcon={<OpenInNew sx={{fontSize: 16}} />}
                        onClick={() => onOpenEditor(floorMap.id)}
                        sx={{textTransform: 'none'}}
                        aria-label={`Open floor map: ${floorMap.name}`}
                    >
                        Open
                    </Button>
                    <IconButton
                        size='small'
                        aria-label={`Actions for ${floorMap.name}`}
                        onClick={handleMenuOpen}
                    >
                        <MoreVert sx={{fontSize: 18}} />
                    </IconButton>
                </Stack>
            </Stack>

            {/* ── Action Menu ── */}
            <Menu
                anchorEl={menuAnchor}
                open={Boolean(menuAnchor)}
                onClose={handleMenuClose}
                anchorOrigin={{vertical: 'bottom', horizontal: 'right'}}
                transformOrigin={{vertical: 'top', horizontal: 'right'}}
            >
                <MenuItem onClick={() => handleMenuAction(() => onOpenEditor(floorMap.id))}>
                    <OpenInNew sx={{fontSize: 18, mr: 1, color: 'text.secondary'}} />
                    Open in Editor
                </MenuItem>
                <MenuItem onClick={() => handleMenuAction(() => onRename(floorMap))}>
                    <EditOutlined sx={{fontSize: 18, mr: 1, color: 'text.secondary'}} />
                    Rename
                </MenuItem>
                {!floorMap.activeMap && (
                    <MenuItem onClick={() => handleMenuAction(() => onSetActive(floorMap.id))}>
                        <StarBorder sx={{fontSize: 18, mr: 1, color: 'text.secondary'}} />
                        Set as Active
                    </MenuItem>
                )}
                <Box sx={{borderTop: 1, borderColor: 'divider', my: 0.5}} />
                <Tooltip title={floorMap.activeMap ? 'Cannot delete the active floor map' : ''}>
                    <span>
                        <MenuItem
                            onClick={() => handleMenuAction(() => onDelete(floorMap))}
                            disabled={floorMap.activeMap}
                            sx={{
                                color: !floorMap.activeMap ? 'error.main' : undefined,
                            }}
                        >
                            <DeleteOutlined
                                sx={{
                                    fontSize: 18,
                                    mr: 1,
                                    color: !floorMap.activeMap ? 'error.main' : 'text.disabled',
                                }}
                            />
                            Delete
                        </MenuItem>
                    </span>
                </Tooltip>
            </Menu>
        </Card>
    );
}

export default MobileFloorMapCard;
