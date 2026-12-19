import React, {useCallback, useEffect, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {
    CheckCircleOutlined,
    Close as CloseIcon,
} from '@mui/icons-material';

import PageLoadError from '@modules/app/components/PageLoadError';
import FloorPlanNotice from '@modules/floorEditor/components/FloorPlanNotice';
import FloorPlanPageShell from '@modules/floorEditor/components/FloorPlanPageShell';
import {useMobileNavHandler} from '@modules/dashboard/hooks/useMobileNavHandler';
import FloorPlanPageHeader from '@modules/floorEditor/components/FloorPlanPageHeader';
import {dialogSlotProps} from '@constants';
import {useReservation, useReservationsByEvent, useUpdateReservation} from '@/hooks/reservations.hooks';
import {useEvent} from '@/hooks/events.hooks';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useFloorMap} from '@/hooks/floorMaps.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useTableStatusMap} from '@/hooks/useTableStatusMap';
import {useGuest} from '@/hooks/guests.hooks';
import ReservationMapPanel from '@modules/floorEditor/components/ReservationMapPanel';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useFloorMapViewport} from '@modules/floorEditor/hooks/useFloorMapViewport';
import {ROOM_WIDTH, ROOM_HEIGHT} from '@modules/floorEditor/utils/gridUtils';
import {DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';

function AssignTablePage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {isDrawerOpen, toggleDrawer} = useDrawer();
    const {reservationId} = useParams<{reservationId: string}>();

    const handleMobileNavChange = useMobileNavHandler();

    // Ensure venue is selected (required by DashboardGuard)
    const activeVenue = useActiveVenue();

    // ── Data fetching ──
    const {data: reservation, isLoading: reservationLoading, isError: reservationError} = useReservation(reservationId);
    const eventId = reservation?.eventId;

    const {data: event, isLoading: eventLoading} = useEvent(eventId);
    const floorMapSnapshotId = event?.floorMapSnapshotId;

    const {data: eventFloorMap} = useEventFloorMap(floorMapSnapshotId);
    const floorMapId = eventFloorMap?.originalFloorMapId ?? floorMapSnapshotId;

    const organizationId = event?.organizationId ?? activeVenue?.organizationId ?? '';
    const venueId = event?.venueId ?? activeVenue?.id ?? '';

    const {data: tables, isLoading: tablesLoading} = useTablesByFloorMap(venueId, floorMapId);
    const {data: floorMapData, isLoading: floorMapDataLoading} = useFloorMap(floorMapId);

    const {data: existingReservations} = useReservationsByEvent(eventId, organizationId);
    const tableStatusOverride = useTableStatusMap(existingReservations);

    const {data: guestProfile} = useGuest(reservation?.guestId);

    const updateReservation = useUpdateReservation();

    const roomWidth = floorMapData?.canvasWidth ?? ROOM_WIDTH;
    const roomHeight = floorMapData?.canvasHeight ?? ROOM_HEIGHT;
    const floorBgColor = floorMapData?.backgroundColor ?? '#333333';
    const gridStep = floorMapData?.gridStep ?? DEFAULT_GRID_STEP;

    const isLoading = reservationLoading || eventLoading || tablesLoading;
    const hasFloorMap = Boolean(floorMapSnapshotId);

    // ── Floor canvas state ──
    const {viewport, containerSize, fitToScreen} = useFloorMapViewport(roomWidth, roomHeight);

    // ── Confirmation dialog state ──
    const [selectedAssignTable, setSelectedAssignTable] = useState<{id: string; label: string} | null>(null);
    const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);

    const handleTableClick = useCallback(
        (tableId: string) => {
            const tableLabel = tables?.find(t => t.id === tableId)?.label ?? tableId;
            const status = tableStatusOverride[tableId];

            if (status) {
                // Reserved or occupied — show snackbar
                const statusLabel = status === 'reserved' ? 'reserved' : 'occupied';
                setSnackbarMessage(`Table ${tableLabel} is currently ${statusLabel}`);
            } else {
                // Free — open confirmation
                setSelectedAssignTable({id: tableId, label: tableLabel});
            }
        },
        [tables, tableStatusOverride]
    );

    const handleConfirmAssign = useCallback(async () => {
        if (!selectedAssignTable || !reservationId) return;

        try {
            await updateReservation.mutateAsync({
                reservationId,
                data: {
                    tableId: selectedAssignTable.id,
                    status: 'confirmed',
                },
            });
            setSelectedAssignTable(null);
            navigate('/operations/reservations');
        } catch {
            setSnackbarMessage('Failed to assign table. Please try again.');
            setSelectedAssignTable(null);
        }
    }, [selectedAssignTable, reservationId, updateReservation, navigate]);

    const handleBack = useCallback(() => navigate('/operations/reservations'), [navigate]);

    const guestName = guestProfile
        ? `${guestProfile.firstName} ${guestProfile.lastName}`
        : reservation ? `Reservation #${reservation.id.slice(0, 8)}` : 'this reservation';

    // Auto-dismiss snackbar on mobile after 3s
    useEffect(() => {
        if (!isMobile || !snackbarMessage) return;
        const timer = setTimeout(() => setSnackbarMessage(null), 3000);

        return () => clearTimeout(timer);
    }, [isMobile, snackbarMessage]);

    // ── Error state ──
    if (reservationError && !reservationLoading) {
        return (
            <PageLoadError
                title='Reservation not found'
                description="This reservation may have been deleted or you don't have access."
                actionLabel='Back to Reservations'
                onAction={handleBack}
                reserveNav={false}
                footer={isMobile && <MobileBottomNav value='reservations' isMenuActive={isDrawerOpen} onChange={handleMobileNavChange} />}
            />
        );
    }

    return (
        <FloorPlanPageShell footer={isMobile && <MobileBottomNav value='reservations' isMenuActive={isDrawerOpen} onChange={handleMobileNavChange} />}>
                {/* ── Fixed header ── */}
                <FloorPlanPageHeader
                    title={event?.name || 'Assign Table'}
                    description='Select a free table to assign this reservation.'
                    onBack={handleBack}
                    onRecenter={fitToScreen}
                    onOpenMenu={toggleDrawer}
                    dividerSpacing={3}
                />

                {/* ── Floor canvas ── */}
                <ReservationMapPanel
                        loading={isLoading || floorMapDataLoading}
                        hasFloorMap={hasFloorMap}
                        notice={isMobile ? snackbarMessage : null}
                        containerSize={containerSize}
                        viewport={{...viewport, gridStep}}
                        eventId={eventId ?? ''}
                        floorMapId={floorMapId}
                        venueId={venueId}
                        selectedTableId={undefined}
                        visibleTableIds={undefined}
                        backgroundColor={floorBgColor}
                        roomWidth={roomWidth}
                        roomHeight={roomHeight}
                        onTableClick={handleTableClick}
                        onCanvasClick={() => setSnackbarMessage(null)}
                        tableStatusOverride={tableStatusOverride}
                    />


            {/* ── Assign confirmation dialog ── */}
            <Dialog
                open={!!selectedAssignTable}
                onClose={() => setSelectedAssignTable(null)}
                maxWidth='xs'
                fullWidth
                slotProps={dialogSlotProps}
                sx={{'& .MuiPaper-root': {borderRadius: '16px'}}}
            >
                <DialogTitle>
                    <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                        <Typography variant='subtitle1' sx={{fontWeight: 600}}>
                            Assign Table
                        </Typography>
                        <IconButton onClick={() => setSelectedAssignTable(null)} size='small' sx={{color: 'text.disabled'}}>
                            <CloseIcon />
                        </IconButton>
                    </Box>
                </DialogTitle>
                <DialogContent>
                    <Typography variant='body2' sx={{color: 'text.secondary', mb: 1}}>
                        Assign <strong>{guestName}</strong> to table <strong>{selectedAssignTable?.label}</strong>?
                    </Typography>
                    <Typography variant='caption' sx={{color: 'text.disabled'}}>
                        This will mark the reservation as confirmed and assign the table.
                    </Typography>
                </DialogContent>
                <DialogActions sx={{px: 3, pb: 2}}>
                    <Button onClick={() => setSelectedAssignTable(null)} variant='outlined' size='small' disabled={updateReservation.isPending}>
                        Cancel
                    </Button>
                    <Button
                        onClick={handleConfirmAssign}
                        variant='contained'
                        size='small'
                        disabled={updateReservation.isPending}
                        startIcon={<CheckCircleOutlined />}
                    >
                        {updateReservation.isPending ? 'Assigning...' : 'Assign'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ── Desktop snackbar ── */}
            {!isMobile && <FloorPlanNotice message={snackbarMessage} onClose={() => setSnackbarMessage(null)} />}
        </FloorPlanPageShell>
    );
}

export default AssignTablePage;
