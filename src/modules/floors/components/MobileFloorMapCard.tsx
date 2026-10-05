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
    CalendarMonthOutlined,
    DeleteOutlined,
    EditOutlined,
    MoreVert,
    StarBorder,
    StraightenOutlined as StraightenIcon,
} from '@mui/icons-material';

import Can from '@modules/authorization/components/Can';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import type {MobileFloorMapCardProps} from '@modules/floors/types';
import {formatDateTime} from '@utils/date-utils';
import {GOLD_ACCENT, STATUS_ACTIVE, STATUS_DISABLED, STATUS_ACTIVE_BG, STATUS_INACTIVE_BG} from '@utils/mui/colorTokens';

const STATUS_STYLE = {
    active: {
        dot: STATUS_ACTIVE,
        bg: STATUS_ACTIVE_BG,
        label: 'Active',
        text: STATUS_ACTIVE,
    },
    inactive: {
        dot: STATUS_DISABLED,
        bg: STATUS_INACTIVE_BG,
        label: 'Inactive',
        text: STATUS_DISABLED,
    },
} as const;

function MobileFloorMapCard({
    floorMap,
    onRename,
    onSetActive,
    onDelete,
}: MobileFloorMapCardProps): React.JSX.Element {
    // ── Action menu state ──
    const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

    // Read-only roles get no overflow affordance at all rather than an empty menu.
    const {can} = usePermissionGate();
    const canUpdate = can('floors', PermissionAction.UPDATE);
    const canDelete = can('floors', PermissionAction.DELETE);
    const showActions = canUpdate || canDelete;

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

                {/* Row 3: Created date */}
                <Stack direction='row' spacing={0.75} sx={{alignItems: 'center'}}>
                    <CalendarMonthOutlined sx={{fontSize: 15, color: 'text.disabled'}} />
                    <Typography variant='body2' sx={{color: 'text.disabled', fontSize: '0.8rem'}}>
                        Created at {formatDateTime(floorMap.createdAt)}
                    </Typography>
                </Stack>

                {/* Row 4: Last updated */}
                <Stack direction='row' spacing={0.75} sx={{alignItems: 'center'}}>
                    <CalendarMonthOutlined sx={{fontSize: 15, color: 'text.disabled'}} />
                    <Typography variant='body2' sx={{color: 'text.disabled', fontSize: '0.8rem'}}>
                        Last updated {formatDateTime(floorMap.updatedAt)}
                    </Typography>
                </Stack>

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
                    {showActions && (
                        <IconButton
                            size='small'
                            aria-label={`Actions for ${floorMap.name}`}
                            onClick={handleMenuOpen}
                        >
                            <MoreVert sx={{fontSize: 18}} />
                        </IconButton>
                    )}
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
                <Can resource='floors' action={PermissionAction.UPDATE}>
                    <MenuItem onClick={() => handleMenuAction(() => onRename(floorMap))}>
                        <EditOutlined sx={{fontSize: 18, mr: 1, color: 'primary.main'}} />
                        Edit
                    </MenuItem>
                    <MenuItem onClick={() => handleMenuAction(() => onSetActive(floorMap.id))}>
                        <StarBorder sx={{fontSize: 18, mr: 1, color: GOLD_ACCENT}} />
                        {floorMap.activeMap ? 'Deactivate' : 'Activate'}
                    </MenuItem>
                </Can>
                <Can resource='floors' action={PermissionAction.DELETE}>
                    <Box sx={{borderTop: 1, borderColor: 'divider', my: 0.5}} />
                    <MenuItem onClick={() => handleMenuAction(() => onDelete(floorMap))}>
                        <DeleteOutlined sx={{fontSize: 18, mr: 1, color: 'error.main'}} />
                        Delete
                    </MenuItem>
                </Can>
            </Menu>
        </Card>
    );
}

export default MobileFloorMapCard;
