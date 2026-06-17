import React, {useState} from 'react';
import {
    Alert,
    Box,
    Button,
    Chip,
    IconButton,
    Menu,
    MenuItem,
    Skeleton,
    Stack,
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
    DeleteOutlined,
    EditOutlined,
    MapOutlined,
    MoreVert,
    OpenInNew,
    StarBorder,
} from '@mui/icons-material';

import type {FloorMap} from '@/types/firestore';
import type {FloorMapsTableProps} from '@modules/venueSettings/types';
import {timeAgo, formatDimensions, formatGridStep} from '@modules/venueSettings/utils/venueSettingsUtils';
import {activeRowBorderSx, emptyStateIconSx} from '@modules/venueSettings/styles/VenueSettings.styles';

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

    // eslint-disable-next-line no-unused-vars
    function handleMenuAction(action: (map: FloorMap) => void): void {
        if (menuMap) {
            action(menuMap);
        }

        handleMenuClose();
    }

    // ── Loading state ──
    if (isLoading) {
        return (
            <TableContainer>
                <Table>
                    <TableHead>
                        <TableRow>
                            <TableCell sx={{fontWeight: 600, color: 'text.secondary'}}>Name</TableCell>
                            <TableCell sx={{fontWeight: 600, color: 'text.secondary'}}>Dimensions</TableCell>
                            <TableCell sx={{fontWeight: 600, color: 'text.secondary'}}>Grid Step</TableCell>
                            <TableCell sx={{fontWeight: 600, color: 'text.secondary'}}>Active</TableCell>
                            <TableCell sx={{fontWeight: 600, color: 'text.secondary'}}>Last Updated</TableCell>
                            <TableCell sx={{fontWeight: 600, color: 'text.secondary'}}>Actions</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {Array.from({length: 4}).map((_, index) => (
                            <TableRow key={index}>
                                <TableCell><Skeleton variant='text' width={140} /></TableCell>
                                <TableCell><Skeleton variant='text' width={80} /></TableCell>
                                <TableCell><Skeleton variant='text' width={60} /></TableCell>
                                <TableCell><Skeleton variant='rounded' width={60} height={24} /></TableCell>
                                <TableCell><Skeleton variant='text' width={100} /></TableCell>
                                <TableCell><Skeleton variant='text' width={120} /></TableCell>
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
        <TableContainer>
            <Table>
                <TableHead>
                    <TableRow>
                        <TableCell sx={{fontWeight: 600, color: 'text.secondary', width: '25%'}}>Name</TableCell>
                        <TableCell sx={{fontWeight: 600, color: 'text.secondary', width: '15%'}}>Dimensions</TableCell>
                        <TableCell sx={{fontWeight: 600, color: 'text.secondary', width: '10%'}}>Grid Step</TableCell>
                        <TableCell sx={{fontWeight: 600, color: 'text.secondary', width: '12%'}}>Active</TableCell>
                        <TableCell sx={{fontWeight: 600, color: 'text.secondary', width: '18%'}}>Last Updated</TableCell>
                        <TableCell sx={{fontWeight: 600, color: 'text.secondary', width: '20%'}}>Actions</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {floorMaps.map((map, index) => (
                        <TableRow
                            key={map.id}
                            hover
                            sx={{
                                bgcolor: index % 2 === 0 ? 'transparent' : 'action.hover',
                                ...(map.activeMap ? activeRowBorderSx : {}),
                            }}
                        >
                            <TableCell>
                                <Tooltip title={map.name}>
                                    <Typography
                                        variant='body2'
                                        sx={{
                                            color: 'text.primary',
                                            fontWeight: 500,
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap',
                                            maxWidth: 200,
                                        }}
                                    >
                                        {map.name}
                                    </Typography>
                                </Tooltip>
                            </TableCell>
                            <TableCell>
                                <Typography variant='body2' sx={{color: 'text.secondary'}}>
                                    {formatDimensions(map.canvasWidth, map.canvasHeight)}
                                </Typography>
                            </TableCell>
                            <TableCell>
                                <Typography variant='body2' sx={{color: 'text.secondary'}}>
                                    {formatGridStep(map.gridStep)}
                                </Typography>
                            </TableCell>
                            <TableCell>
                                {map.activeMap ? (
                                    <Chip size='small' color='success' label='Active' />
                                ) : (
                                    <Typography variant='body2' sx={{color: 'text.disabled'}}>
                                        &mdash;
                                    </Typography>
                                )}
                            </TableCell>
                            <TableCell>
                                <Typography variant='body2' sx={{color: 'text.disabled'}}>
                                    {timeAgo(map.updatedAt)}
                                </Typography>
                            </TableCell>
                            <TableCell>
                                <Stack direction='row' spacing={0.5} sx={{alignItems: 'center'}}>
                                    <Button
                                        size='small'
                                        variant='text'
                                        startIcon={<OpenInNew sx={{fontSize: 16}} />}
                                        onClick={() => onOpenEditor(map.id)}
                                        sx={{textTransform: 'none'}}
                                        aria-label={`Open floor map: ${map.name}`}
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
                                </Stack>
                            </TableCell>
                        </TableRow>
                    ))}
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
                    Rename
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
