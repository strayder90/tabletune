import React, {useState} from 'react';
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
    Tooltip,
    Typography,
} from '@mui/material';
import {
    CalendarMonthOutlined,
    DeleteOutlined,
    EditOutlined,
    MapOutlined,
    MoreVert,
    OpenInNew,
    StarBorder,
} from '@mui/icons-material';

import type {FloorMap} from '@/types/firestore';
import type {FloorMapsTableProps} from '@modules/floors/types';
import {formatDate} from '@modules/floors/utils/floorMapUtils';
import {activeRowBorderSx, emptyStateIconSx} from '@modules/floors/styles/floorMaps.styles';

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
    onOpenEditor,
    onRename,
    onSetActive,
    onDelete,
    userLookup,
}: FloorMapsTableProps): React.JSX.Element {
    // ── Action menu state ──
    const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
    const [menuMap, setMenuMap] = useState<FloorMap | null>(null);

    function handleMenuOpen(event: React.MouseEvent<HTMLElement>, map: FloorMap): void {
        setMenuAnchor(event.currentTarget);
        setMenuMap(map);
    }

    function handleMenuClose(): void {
        setMenuAnchor(null);
        setMenuMap(null);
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
                                sx={{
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
                                            {formatDate(map.createdAt)}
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
                                                {formatDate(map.updatedAt)}
                                            </Typography>
                                        </Box>
                                    ) : (
                                        <Typography variant='body2' sx={{color: 'text.disabled'}}>&mdash;</Typography>
                                    )}
                                </TableCell>
                                <TableCell sx={{textAlign: 'center'}}>
                                    <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5, justifyContent: 'center'}}>
                                        <Button
                                            size='small'
                                            startIcon={<OpenInNew sx={{fontSize: 16}} />}
                                            onClick={() => onOpenEditor(map.id)}
                                            aria-label={`Open floor map: ${map.name}`}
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
                                            aria-label={`Actions for ${map.name}`}
                                            onClick={(e) => handleMenuOpen(e, map)}
                                        >
                                            <MoreVert sx={{fontSize: 18}} />
                                        </IconButton>
                                    </Box>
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
                anchorOrigin={{vertical: 'bottom', horizontal: 'right'}}
                transformOrigin={{vertical: 'top', horizontal: 'right'}}
            >
                <MenuItem onClick={() => handleMenuAction((m) => onOpenEditor(m.id))}>
                    <OpenInNew sx={{fontSize: 18, mr: 1, color: 'text.secondary'}} />
                    Open in Editor
                </MenuItem>
                <MenuItem onClick={() => handleMenuAction(onRename)}>
                    <EditOutlined sx={{fontSize: 18, mr: 1, color: 'text.secondary'}} />
                    Edit
                </MenuItem>
                {menuMap && !menuMap.activeMap && (
                    <MenuItem onClick={() => handleMenuAction((m) => onSetActive(m.id))}>
                        <StarBorder sx={{fontSize: 18, mr: 1, color: 'text.secondary'}} />
                        Set as Active
                    </MenuItem>
                )}
                <Box sx={{borderTop: 1, borderColor: 'divider', my: 0.5}} />
                <Tooltip title={menuMap?.activeMap ? 'Cannot delete the active floor map' : ''}>
                    <span>
                        <MenuItem
                            onClick={() => handleMenuAction(onDelete)}
                            disabled={menuMap?.activeMap ?? false}
                            sx={{
                                color: menuMap && !menuMap.activeMap ? 'error.main' : undefined,
                            }}
                        >
                            <DeleteOutlined
                                sx={{
                                    fontSize: 18,
                                    mr: 1,
                                    color: menuMap && !menuMap.activeMap ? 'error.main' : 'text.disabled',
                                }}
                            />
                            Delete
                        </MenuItem>
                    </span>
                </Tooltip>
            </Menu>
        </TableContainer>
    );
}

export default FloorMapsTable;
