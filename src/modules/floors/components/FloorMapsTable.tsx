import {useNavigate} from 'react-router-dom';
import {
    Box,
    Button,
    MenuItem,
    Typography,
} from '@mui/material';
import AspectRatioRounded from '@mui/icons-material/AspectRatioRounded';
import CalendarTodayRounded from '@mui/icons-material/CalendarTodayRounded';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import LayersOutlined from '@mui/icons-material/LayersOutlined';
import MapOutlined from '@mui/icons-material/MapOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import StarBorder from '@mui/icons-material/StarBorder';

import ActiveStatusPill from '@modules/app/components/ActiveStatusPill';
import AppBanner from '@modules/app/components/AppBanner';
import CardMenu from '@modules/app/components/CardMenu';
import DataTable from '@modules/app/components/DataTable';
import type {DataColumn} from '@modules/app/components/DataTable';
import ListPagination from '@modules/app/components/ListPagination';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import BackgroundSwatch from '@modules/floors/components/BackgroundSwatch';
import Can from '@modules/authorization/components/Can';
import {useFloorMapActions} from '@modules/floors/hooks/useFloorMapActions';
import {PermissionAction} from '@/utils/permission';
import type {FloorMap} from '@/types/firestore';
import type {FloorMapsTableProps} from '@modules/floors/types';
import {formatDateTime} from '@utils/date-utils';
import {floorCount} from '@/utils/floorLevels';
import {emptyStateIconSx} from '@modules/floors/styles/floorMaps.styles';
import {activeStatusColor} from '@utils/mui/colorTokens';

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
}: FloorMapsTableProps) {
    const navigate = useNavigate();
    // Read-only roles get no action affordances at all: the whole Actions column
    // disappears rather than offering a menu whose every item would be denied.
    const {canDuplicate, canDelete, showActions} = useFloorMapActions();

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
    const columns: DataColumn<FloorMap>[] = [
        {label: 'Name', render: (map) => map.name},
        {label: 'Status', render: (map) => <ActiveStatusPill active={map.activeMap} />},
        {
            label: 'Width/Height',
            Icon: AspectRatioRounded,
            render: ({canvasWidth, canvasHeight}) => canvasWidth && canvasHeight && `${canvasWidth}×${canvasHeight}`,
        },
        {label: 'Background', render: (map) => <BackgroundSwatch color={map.backgroundColor} />},
        {label: 'Floors', Icon: LayersOutlined, render: (map) => floorCount(map)},
        {label: 'Created', from: 'lg', Icon: CalendarTodayRounded, render: (map) => formatDateTime(map.createdAt)},
        {label: 'Created By', from: 'lg', Icon: PersonOutlined, render: (map) => userLookup[map.createdBy ?? ''] || map.createdBy},
        {
            label: 'Last Updated',
            Icon: CalendarTodayRounded,
            render: ({createdAt, updatedAt}) => updatedAt !== createdAt && formatDateTime(updatedAt),
        },
    ];

    if (showActions) {
        columns.push({
            label: 'Actions',
            render: (map) => (
                <CardMenu label={`Actions for ${map.name}`}>
                    <Can resource='floors' action={PermissionAction.UPDATE}>
                        <MenuItem onClick={() => onRename(map)}>
                            <EditOutlined sx={{fontSize: 18, mr: 1.5, color: 'primary.main'}} />
                            Edit
                        </MenuItem>
                        <MenuItem onClick={() => onSetActive(map.id)}>
                            <StarBorder sx={{fontSize: 18, mr: 1.5, color: 'goldAccent'}} />
                            {map.activeMap ? 'Deactivate' : 'Activate'}
                        </MenuItem>
                    </Can>
                    {canDuplicate && (
                        <MenuItem onClick={() => onDuplicate(map)}>
                            <ContentCopyOutlined sx={{fontSize: 18, mr: 1.5, color: 'primary.main'}} />
                            Duplicate
                        </MenuItem>
                    )}
                    {canDelete && [
                        <Box key='divider' sx={{borderTop: 1, borderColor: 'divider', my: 0.5}} />,
                        <MenuItem key='delete' onClick={() => onDelete(map)}>
                            <DeleteOutlined sx={{fontSize: 18, mr: 1.5, color: 'error.main'}} />
                            Delete
                        </MenuItem>,
                    ]}
                </CardMenu>
            ),
        });
    }

    return (
        <>
            <DataTable
                columns={columns}
                rows={floorMaps}
                getRowKey={(map) => map.id}
                getRowColor={(map) => activeStatusColor(map.activeMap)}
                onRowClick={(map) => navigate(`/floor-maps/floors/${map.id}/edit`)}
            />
            <ListPagination total={floorMaps.length} noun='floor map' />
        </>
    );
}

export default FloorMapsTable;
