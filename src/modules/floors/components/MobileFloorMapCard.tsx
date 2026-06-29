import React, {useState} from 'react';
import {
    Box,
    Button,
    Card,
    IconButton,
    Menu,
    MenuItem,
    Stack,
    Tooltip,
    Typography,
} from '@mui/material';
import {
    CalendarMonthOutlined,
    DeleteOutlined,
    EditOutlined,
    MoreVert,
    OpenInNew,
    StarBorder,
} from '@mui/icons-material';

import type {MobileFloorMapCardProps} from '@modules/floors/types';
import {formatDate} from '@modules/floors/utils/floorMapUtils';

const STATUS_STYLE = {
    active: {
        dot: '#4CAF50',
        bg: 'rgba(76, 175, 80, 0.12)',
        label: 'Active',
        text: '#4CAF50',
    },
    inactive: {
        dot: '#9E9E9E',
        bg: 'rgba(158, 158, 158, 0.10)',
        label: 'Inactive',
        text: '#9E9E9E',
    },
} as const;

function MobileFloorMapCard({
    floorMap,
    onOpenEditor,
    onRename,
    onSetActive,
    onDelete,
    userLookup,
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

    const statusStyle = floorMap.activeMap ? STATUS_STYLE.active : STATUS_STYLE.inactive;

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
            <Stack spacing={1.5}>
                {/* Row 1: Name + Status badge */}
                <Stack direction='row' sx={{justifyContent: 'space-between', alignItems: 'flex-start'}}>
                    <Typography variant='body1' sx={{fontWeight: 700, fontSize: 16, color: 'text.primary'}}>
                        {floorMap.name}
                    </Typography>
                    <Box
                        sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 0.75,
                            px: 1.25,
                            py: 0.5,
                            borderRadius: 1.5,
                            bgcolor: statusStyle.bg,
                        }}
                    >
                        <Box
                            sx={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                bgcolor: statusStyle.dot,
                                flexShrink: 0,
                                boxShadow: `0 0 4px ${statusStyle.dot}40`,
                            }}
                        />
                        <Typography
                            variant='caption'
                            sx={{
                                fontWeight: 600,
                                fontSize: '0.7rem',
                                letterSpacing: '0.3px',
                                color: statusStyle.text,
                                textTransform: 'uppercase' as const,
                                lineHeight: 1,
                            }}
                        >
                            {statusStyle.label}
                        </Typography>
                    </Box>
                </Stack>

                {/* Row 2: Created date */}
                <Stack direction='row' spacing={0.5} sx={{alignItems: 'center'}}>
                    <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                    <Typography variant='body2' sx={{color: 'text.disabled'}}>
                        {formatDate(floorMap.createdAt)}
                    </Typography>
                </Stack>

                {/* Row 3: Width/Height */}
                <Typography variant='body2' sx={{color: 'text.secondary'}}>
                    {floorMap.canvasWidth && floorMap.canvasHeight
                        ? `${floorMap.canvasWidth}\u00D7${floorMap.canvasHeight}`
                        : '\u2014'}
                </Typography>

                {/* Row 4: Created by */}
                <Typography variant='caption' sx={{color: 'text.disabled'}}>
                    Created by: {userLookup[floorMap.createdBy ?? ''] || floorMap.createdBy || '—'}
                </Typography>

                {/* Row 5: Last updated */}
                {floorMap.createdAt !== floorMap.updatedAt && (
                    <Stack direction='row' spacing={0.5} sx={{alignItems: 'center'}}>
                        <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                        <Typography variant='body2' sx={{color: 'text.disabled'}}>
                            {formatDate(floorMap.updatedAt)}
                        </Typography>
                    </Stack>
                )}

                {/* Row 6: Actions */}
                <Stack direction='row' sx={{justifyContent: 'space-between', alignItems: 'center'}}>
                    <Button
                        size='small'
                        startIcon={<OpenInNew sx={{fontSize: 16}} />}
                        onClick={() => onOpenEditor(floorMap.id)}
                        aria-label={`Open floor map: ${floorMap.name}`}
                        sx={{
                            textTransform: 'none',
                            fontWeight: 600,
                            borderRadius: 1.5,
                            background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                            boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
                            '&:hover': {
                                background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                                boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
                            },
                            color: '#fff',
                            minWidth: 0,
                            px: 1.5,
                            lineHeight: 1.2,
                        }}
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
                    Edit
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
