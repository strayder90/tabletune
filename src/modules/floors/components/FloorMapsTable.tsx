import React, {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
    Box,
    Button,
    IconButton,
    Menu,
    MenuItem,
    TableCell,
    TableRow,
    Typography,
} from '@mui/material';
import {
    CalendarMonthOutlined,
    ContentCopyOutlined,
    DeleteOutlined,
    EditOutlined,
    LayersOutlined,
    MapOutlined,
    MoreVert,
    StarBorder,
} from '@mui/icons-material';

import AppBanner from '@modules/app/components/AppBanner';
import DataTable, {CenteredHeaderCell, headerCellSx, wideOnlySx} from '@modules/app/components/DataTable';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import BackgroundSwatch from '@modules/floors/components/BackgroundSwatch';
import FloorMapStatusBadge from '@modules/floors/components/FloorMapStatusBadge';
import Can from '@modules/authorization/components/Can';
import {useFloorMapActions} from '@modules/floors/hooks/useFloorMapActions';
import {PermissionAction} from '@/utils/permission';
import type {FloorMap} from '@/types/firestore';
import type {FloorMapsTableProps} from '@modules/floors/types';
import {formatDateTime} from '@utils/date-utils';
import {floorCount} from '@/utils/floorLevels';
import {activeRowBorderSx, emptyStateIconSx} from '@modules/floors/styles/floorMaps.styles';
import {GOLD_ACCENT} from '@utils/mui/colorTokens';

function FloorMapsTable({
    floorMaps,
    isLoading,
    isError,
    error,
    onRefetch,
    onCreateNew,
    onRename,
    onSetActive,
    onDuplicate,
    onDelete,
    userLookup,
}: FloorMapsTableProps): React.JSX.Element {
    const navigate = useNavigate();
    // ── Action menu state ──
    const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
    const [menuMap, setMenuMap] = useState<FloorMap | null>(null);

    // Read-only roles get no action affordances at all: the whole Actions column
    // disappears rather than offering a menu whose every item would be denied.
    const {canDuplicate, canDelete, showActions} = useFloorMapActions();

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
        return <LoadingSpinner />;
    }

    // ── Error state ──
    if (isError) {
        return (
            <AppBanner
                severity='error'
                action={
                    <Button color='inherit' size='small' onClick={onRefetch}>
                        Retry
                    </Button>
                }
            >
                {error?.message || 'Failed to load floor maps'}
            </AppBanner>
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
        <>
            <DataTable header={(
                <>
                    <TableCell sx={headerCellSx}>Name</TableCell>
                    <CenteredHeaderCell>Status</CenteredHeaderCell>
                    <CenteredHeaderCell>Width/Height</CenteredHeaderCell>
                    <CenteredHeaderCell>Background</CenteredHeaderCell>
                    <CenteredHeaderCell>Floors</CenteredHeaderCell>
                    <CenteredHeaderCell wideOnly>Created</CenteredHeaderCell>
                    <CenteredHeaderCell wideOnly>Created By</CenteredHeaderCell>
                    <CenteredHeaderCell>Last Updated</CenteredHeaderCell>
                    {showActions && <CenteredHeaderCell>Actions</CenteredHeaderCell>}
                </>
            )}>
                {floorMaps.map((map, index) => {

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
                                <FloorMapStatusBadge active={map.activeMap} />
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Typography variant='body2' sx={{color: 'text.secondary'}}>
                                    {map.canvasWidth && map.canvasHeight
                                        ? `${map.canvasWidth}\u00D7${map.canvasHeight}`
                                        : '\u2014'}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <BackgroundSwatch color={map.backgroundColor}/>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5}}>
                                    <LayersOutlined sx={{fontSize: 16, color: 'text.disabled'}}/>
                                    <Typography variant='body2' sx={{color: 'text.secondary'}}>{floorCount(map)}</Typography>
                                </Box>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center', ...wideOnlySx}}>
                                <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5}}>
                                    <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                    <Typography variant='body2' color='text.disabled'>
                                        {formatDateTime(map.createdAt)}
                                    </Typography>
                                </Box>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center', ...wideOnlySx}}>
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
                            {showActions && (
                                <TableCell sx={{textAlign: 'center'}}>
                                    <IconButton
                                        size='small'
                                        aria-label={`Actions for ${map.name}`}
                                        onClick={(e) => { e.stopPropagation(); handleMenuOpen(e, map); }}
                                    >
                                        <MoreVert sx={{fontSize: 18}} />
                                    </IconButton>
                                </TableCell>
                            )}
                        </TableRow>
                    );
                })}
            </DataTable>

            {/* ── Action Menu ── */}
            <Menu
                anchorEl={menuAnchor}
                open={Boolean(menuAnchor)}
                onClose={handleMenuClose}
            >
                <Can resource='floors' action={PermissionAction.UPDATE}>
                    <MenuItem onClick={() => handleMenuAction(onRename)}>
                        <EditOutlined sx={{fontSize: 18, mr: 1, color: 'primary.main'}} />
                        Edit
                    </MenuItem>
                    <MenuItem onClick={() => menuMap && handleMenuAction((m) => onSetActive(m.id))}>
                        <StarBorder sx={{fontSize: 18, mr: 1, color: GOLD_ACCENT}} />
                        {menuMap?.activeMap ? 'Deactivate' : 'Activate'}
                    </MenuItem>
                </Can>
                {canDuplicate && (
                    <MenuItem onClick={() => handleMenuAction(onDuplicate)}>
                        <ContentCopyOutlined sx={{fontSize: 18, mr: 1, color: 'primary.main'}} />
                        Duplicate
                    </MenuItem>
                )}
                {canDelete && [
                    <Box key='divider' sx={{borderTop: 1, borderColor: 'divider', my: 0.5}} />,
                    <MenuItem key='delete' onClick={() => handleMenuAction(onDelete)}>
                        <DeleteOutlined sx={{fontSize: 18, mr: 1, color: 'error.main'}} />
                        Delete
                    </MenuItem>,
                ]}
            </Menu>
        </>
    );
}

export default FloorMapsTable;
