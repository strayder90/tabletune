import React, {useState} from 'react';
import {
    Box,
    Card,
    IconButton,
    Menu,
    MenuItem,
    Stack,
    Typography,
} from '@mui/material';
import {
    DeleteOutlined,
    EditOutlined,
    MoreVert,
    PersonOutlined as PersonOutlinedIcon,
    ScheduleOutlined as ScheduleOutlinedIcon,
    StarBorder,
    StraightenOutlined as StraightenIcon,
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
    const hasUpdates = floorMap.updatedAt !== floorMap.createdAt;

    return (
        <Card
            sx={{
                bgcolor: 'backgroundSurface',
                border: '1px solid',
                borderColor: floorMap.activeMap ? 'success.main' : 'borderPrimary',
                borderWidth: floorMap.activeMap ? 2 : 1,
                borderRadius: 2,
                p: 2,
                position: 'relative',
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

                {/* Row 2: Dimensions */}
                <Stack direction='row' spacing={0.75} sx={{alignItems: 'center'}}>
                    <StraightenIcon sx={{fontSize: 15, color: 'text.disabled'}} />
                    <Typography variant='body2' sx={{color: 'text.secondary', fontSize: '0.8rem'}}>
                        {floorMap.canvasWidth && floorMap.canvasHeight
                            ? `${floorMap.canvasWidth}\u00D7${floorMap.canvasHeight}`
                            : '\u2014'}
                    </Typography>
                </Stack>

                {/* Row 3: Created by + date */}
                <Stack direction='row' spacing={0.75} sx={{alignItems: 'center'}}>
                    <PersonOutlinedIcon sx={{fontSize: 15, color: 'text.disabled'}} />
                    <Typography variant='body2' sx={{color: 'text.disabled', fontSize: '0.8rem'}}>
                        Created{' '}
                        {formatDate(floorMap.createdAt)}
                        {floorMap.createdBy
                            ? ` by ${userLookup[floorMap.createdBy] || floorMap.createdBy}`
                            : ''}
                    </Typography>
                </Stack>

                {/* Row 4: Last updated (when different from created) */}
                {hasUpdates && (
                    <Stack direction='row' spacing={0.75} sx={{alignItems: 'center'}}>
                        <ScheduleOutlinedIcon sx={{fontSize: 15, color: 'text.disabled'}} />
                        <Typography variant='body2' sx={{color: 'text.disabled', fontSize: '0.8rem'}}>
                            Updated {formatDate(floorMap.updatedAt)}
                        </Typography>
                    </Stack>
                )}

                {/* Row 5: Background color swatch + action menu */}
                <Stack direction='row' sx={{justifyContent: 'space-between', alignItems: 'center'}}>
                    <Stack direction='row' spacing={1} sx={{alignItems: 'center'}}>
                        <Box
                            sx={{
                                width: 20,
                                height: 20,
                                borderRadius: '50%',
                                bgcolor: floorMap.backgroundColor,
                                border: '1px solid',
                                borderColor: 'borderPrimary',
                                flexShrink: 0,
                            }}
                        />
                        <Typography variant='caption' sx={{color: 'text.disabled', fontSize: '0.7rem'}}>
                            {floorMap.backgroundColor}
                        </Typography>
                    </Stack>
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
                anchorOrigin={{vertical: 'top', horizontal: 'right'}}
                transformOrigin={{vertical: 'bottom', horizontal: 'right'}}
            >
                <MenuItem onClick={() => handleMenuAction(() => onRename(floorMap))}>
                    <EditOutlined sx={{fontSize: 18, mr: 1, color: 'primary.main'}} />
                    Edit
                </MenuItem>
                <MenuItem onClick={() => handleMenuAction(() => onSetActive(floorMap.id))}>
                    <StarBorder sx={{fontSize: 18, mr: 1, color: '#FFB300'}} />
                    {floorMap.activeMap ? 'Deactivate' : 'Activate'}
                </MenuItem>
                <Box sx={{borderTop: 1, borderColor: 'divider', my: 0.5}} />
                <MenuItem onClick={() => handleMenuAction(() => onDelete(floorMap))}>
                    <DeleteOutlined sx={{fontSize: 18, mr: 1, color: 'error.main'}} />
                    Delete
                </MenuItem>
            </Menu>
        </Card>
    );
}

export default MobileFloorMapCard;
