import React, {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    IconButton,
    Menu,
    MenuItem,
    Paper,
    Skeleton,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material';
import {
    CalendarMonthOutlined,
    DeleteOutlined,
    EditOutlined,
    MapOutlined,
    MoreVert,
    StarBorder,
} from '@mui/icons-material';

import type {FloorMap} from '@/types/firestore';
import type {FloorMapsTableProps} from '@modules/floors/types';
import {formatDateTime} from '@modules/floors/utils/floorMapUtils';
import {activeRowBorderSx, emptyStateIconSx} from '@modules/floors/styles/floorMaps.styles';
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

const headerCellSx = {
    fontWeight: 600,
    color: 'text.secondary',
    fontSize: '0.75rem',
    letterSpacing: '0.5px',
    textTransform: 'uppercase' as const,
};

function FloorMapsTable({
    floorMaps,
    isLoading,
    isError,
    error,
    onRefetch,
    onCreateNew,
    onRename,
    onSetActive,
    onDelete,
    userLookup,
}: FloorMapsTableProps): React.JSX.Element {
    const navigate = useNavigate();
    // ── Action menu state ──
    const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
    const [menuMap, setMenuMap] = useState<FloorMap | null>(null);

    function handleMenuOpen(event: React.MouseEvent<HTMLElement>, map: FloorMap): void {
        setMenuAnchor(event.currentTarget);
        setMenuMap(map);
    }

    function handleMenuClose(): void {
        setMenuAnchor(null);
        // Keep menuMap — prevents Activate/Deactivate MenuItem from
        // disappearing during Menu's exit animation (onClose fires before
        // the fade-out completes, so clearing menuMap would remove the
        // MenuItem while the Menu is still visible).
    }

    function handleMenuAction(action: (map: FloorMap) => void): void {
        if (menuMap) {
            action(menuMap);
        }

        handleMenuClose();
    }

    // ── Loading state ──
    if (isLoading) {
        return (
            <TableContainer
                component={Paper}
                sx={{
                    bgcolor: 'background.paper',
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: 'rgba(255, 255, 255, 0.05)',
                    overflow: 'hidden',
                }}
            >
                <Table>
                    <TableHead
                        sx={{
                            '&& .MuiTableRow-root': {
                                bgcolor: 'rgba(18, 22, 33, 0.85)',
                            },
                        }}
                    >
                        <TableRow
                            sx={{
                                '& .MuiTableCell-root': {px: 1.5, py: 2},
                            }}
                        >
                            <TableCell sx={headerCellSx}>Name</TableCell>
                            <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Status</TableCell>
                            <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Width/Height</TableCell>
                            <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Created</TableCell>
                            <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Created By</TableCell>
                            <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Last Updated</TableCell>
                            <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Actions</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {Array.from({length: 4}).map((_, index) => (
                            <TableRow key={index}>
                                <TableCell><Skeleton variant='text' width={140} /></TableCell>
                                <TableCell sx={{textAlign: 'center'}}><Skeleton variant='rounded' width={80} height={24} /></TableCell>
                                <TableCell sx={{textAlign: 'center'}}><Skeleton variant='text' width={70} /></TableCell>
                                <TableCell sx={{textAlign: 'center'}}><Skeleton variant='text' width={100} /></TableCell>
                                <TableCell sx={{textAlign: 'center'}}><Skeleton variant='text' width={80} /></TableCell>
                                <TableCell sx={{textAlign: 'center'}}><Skeleton variant='text' width={100} /></TableCell>
                                <TableCell sx={{textAlign: 'center'}}><Skeleton variant='text' width={100} /></TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        );
    }

    // ── Error state ──
    if (isError) {
        return (
            <Alert
                severity='error'
                action={
                    <Button color='inherit' size='small' onClick={onRefetch}>
                        Retry
                    </Button>
                }
                sx={{borderRadius: 2}}
            >
                {error?.message || 'Failed to load floor maps'}
            </Alert>
        );
    }

    // ── Empty state ──
    if (!floorMaps || floorMaps.length === 0) {
        return (
            <Box sx={{textAlign: 'center', py: 8}}>
                <MapOutlined sx={emptyStateIconSx} />
                <Typography variant='h6' sx={{color: 'text.secondary', mb: 0.5}}>
                    No floor maps yet
                </Typography>
                <Typography variant='body2' sx={{color: 'text.disabled', mb: 2}}>
                    Create your first floor map to start managing tables
                </Typography>
                <Button variant='contained' onClick={onCreateNew}>
                    New Floor Map
                </Button>
            </Box>
        );
    }

    // ── Data state ──
    return (
        <TableContainer
            component={Paper}
            sx={{
                bgcolor: 'background.paper',
                borderRadius: 2,
                border: '1px solid',
                borderColor: 'rgba(255, 255, 255, 0.05)',
                overflow: 'hidden',
            }}
        >
            <Table>
                <TableHead
                    sx={{
                        '&& .MuiTableRow-root': {
                            bgcolor: 'rgba(18, 22, 33, 0.85)',
                        },
                    }}
                >
                    <TableRow
                        sx={{
                            '& .MuiTableCell-root': {px: 1.5, py: 2},
                        }}
                    >
                        <TableCell sx={headerCellSx}>Name</TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Status</TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Width/Height</TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Created</TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Created By</TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Last Updated</TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Actions</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {floorMaps.map((map, index) => {
                        const statusStyle = map.activeMap ? STATUS_STYLE.active : STATUS_STYLE.inactive;

                        return (
                            <TableRow
                                key={map.id}
                                hover
                                onClick={() => navigate(`/floor-maps/floors/${map.id}/edit`)}
                                sx={{
                                    cursor: 'pointer',
                                    borderBottom: index < floorMaps.length - 1 ? '1px solid' : 'none',
                                    borderColor: 'rgba(255, 255, 255, 0.04)',
                                    ...(map.activeMap ? activeRowBorderSx : {}),
                                }}
                            >
                                <TableCell>
                                    <Typography variant='body2' sx={{fontWeight: 600, color: 'text.primary'}}>
                                        {map.name}
                                    </Typography>
                                </TableCell>
                                <TableCell sx={{textAlign: 'center'}}>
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
                                </TableCell>
                                <TableCell sx={{textAlign: 'center'}}>
                                    <Typography variant='body2' sx={{color: 'text.secondary'}}>
                                        {map.canvasWidth && map.canvasHeight
                                            ? `${map.canvasWidth}\u00D7${map.canvasHeight}`
                                            : '\u2014'}
                                    </Typography>
                                </TableCell>
                                <TableCell sx={{textAlign: 'center'}}>
                                    <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5}}>
                                        <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                        <Typography variant='body2' color='text.disabled'>
                                            {formatDateTime(map.createdAt)}
                                        </Typography>
                                    </Box>
                                </TableCell>
                                <TableCell sx={{textAlign: 'center'}}>
                                    <Typography variant='caption' color='text.disabled'>
                                        {userLookup[map.createdBy ?? ''] || map.createdBy || '—'}
                                    </Typography>
                                </TableCell>
                                <TableCell sx={{textAlign: 'center'}}>
                                    {map.createdAt !== map.updatedAt ? (
                                        <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5}}>
                                            <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                            <Typography variant='body2' color='text.disabled'>
                                                {formatDateTime(map.updatedAt)}
                                            </Typography>
                                        </Box>
                                    ) : (
                                        <Typography variant='body2' sx={{color: 'text.disabled'}}>&mdash;</Typography>
                                    )}
                                </TableCell>
                                <TableCell sx={{textAlign: 'center'}}>
                                    <IconButton
                                        size='small'
                                        aria-label={`Actions for ${map.name}`}
                                        onClick={(e) => { e.stopPropagation(); handleMenuOpen(e, map); }}
                                    >
                                        <MoreVert sx={{fontSize: 18}} />
                                    </IconButton>
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>

            {/* ── Action Menu ── */}
            <Menu
                anchorEl={menuAnchor}
                open={Boolean(menuAnchor)}
                onClose={handleMenuClose}
            >
                <MenuItem onClick={() => handleMenuAction(onRename)}>
                    <EditOutlined sx={{fontSize: 18, mr: 1, color: 'primary.main'}} />
                    Edit
                </MenuItem>
                <MenuItem onClick={() => menuMap && handleMenuAction((m) => onSetActive(m.id))}>
                    <StarBorder sx={{fontSize: 18, mr: 1, color: GOLD_ACCENT}} />
                    {menuMap?.activeMap ? 'Deactivate' : 'Activate'}
                </MenuItem>
                <Box sx={{borderTop: 1, borderColor: 'divider', my: 0.5}} />
                <MenuItem onClick={() => handleMenuAction(onDelete)}>
                    <DeleteOutlined sx={{fontSize: 18, mr: 1, color: 'error.main'}} />
                    Delete
                </MenuItem>
            </Menu>
        </TableContainer>
    );
}

export default FloorMapsTable;
