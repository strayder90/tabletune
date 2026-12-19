import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    IconButton,
    LinearProgress,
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
import {useEvent} from '@/hooks/events.hooks';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useFloorMap} from '@/hooks/floorMaps.hooks';
import {useGuest} from '@/hooks/guests.hooks';
import {useReservationsByEvent, useUpdateReservation} from '@/hooks/reservations.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useTableStatusMap} from '@/hooks/useTableStatusMap';
import ReservationMapPanel from '@modules/floorEditor/components/ReservationMapPanel';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useFloorMapViewport} from '@modules/floorEditor/hooks/useFloorMapViewport';
import {ROOM_WIDTH, ROOM_HEIGHT} from '@modules/floorEditor/utils/gridUtils';
import {DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';

function ReservationFloorPlanPage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {isDrawerOpen, toggleDrawer} = useDrawer();
    const {eventId, floorId, tableId} = useParams<{eventId: string; floorId: string; tableId?: string}>();
    const highlightTableId = tableId;

    const handleMobileNavChange = useMobileNavHandler();

    // ── Data fetching ──
    const {data: event, isLoading: eventLoading, isError: eventError} = useEvent(eventId);
    const floorMapSnapshotId = event?.floorMapSnapshotId;

    const organizationId = event?.organizationId ?? '';
    const venueId = event?.venueId ?? '';

    const {data: eventFloorMap, isLoading: floorMapLoading} = useEventFloorMap(floorMapSnapshotId);
    const resolvedFloorMapId = eventFloorMap?.originalFloorMapId ?? floorMapSnapshotId;
    // floorId from URL takes highest priority, then existing resolution chain
    const floorMapId = floorId ?? resolvedFloorMapId;

    const {data: tables, isLoading: tablesLoading} = useTablesByFloorMap(venueId, floorMapId);
    const {data: reservations} = useReservationsByEvent(eventId, organizationId);
    const {data: floorMapData, isLoading: floorMapDataLoading} = useFloorMap(floorMapId);

    const tableStatusOverride = useTableStatusMap(reservations);
    const roomWidth = floorMapData?.canvasWidth ?? ROOM_WIDTH;
    const roomHeight = floorMapData?.canvasHeight ?? ROOM_HEIGHT;
    const floorBgColor = floorMapData?.backgroundColor ?? '#333333';
    const gridStep = floorMapData?.gridStep ?? DEFAULT_GRID_STEP;

    // ── Disable table clicks when viewing checked-in reservation ──
    const isCheckedInView = useMemo(() => {
        if (!highlightTableId || !reservations) return false;
        const reservation = reservations.find(r => r.tableId === highlightTableId);

        return reservation?.status === 'checked_in';
    }, [highlightTableId, reservations]);

    // ── UI state ──
    const [tableSelection, setTableSelection] = useState({selected: highlightTableId, card: highlightTableId});

    useEffect(() => {
        setTableSelection({selected: highlightTableId, card: highlightTableId});
    }, [highlightTableId]);

    const isLoading = eventLoading || floorMapLoading || tablesLoading;
    const hasFloorMap = Boolean(floorMapSnapshotId);

    // ── Floor canvas state ──
    const {viewport, containerSize, fitToScreen} = useFloorMapViewport(roomWidth, roomHeight);

    // ── Check-in dialog state ──
    const [checkInTarget, setCheckInTarget] = useState<{
        id: string;
        label: string;
        reservationId: string;
        guestId: string;
    } | null>(null);

    const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);

    useEffect(() => {
        if (!snackbarMessage) return;
        const timer = setTimeout(() => setSnackbarMessage(null), 3000);

        return () => clearTimeout(timer);
    }, [snackbarMessage]);

    const {data: checkInGuest} = useGuest(checkInTarget?.guestId);
    const checkInMutation = useUpdateReservation();
    const guestName = checkInGuest ? `${checkInGuest.firstName} ${checkInGuest.lastName}` : '...';

    const handleTableClick = useCallback(
        (tableId: string) => {
            if (isCheckedInView) return; // Read-only — no interactions

            setTableSelection((prev) => ({...prev, selected: prev.selected === tableId ? undefined : tableId}));
            setCheckInTarget(null);
            setSnackbarMessage(null);

            const tableLabel = tables?.find(t => t.id === tableId)?.label ?? tableId;
            const existing = reservations?.find((r) => r.tableId === tableId);

            if (existing) {
                if (tableId === highlightTableId) {
                    // User's own reservation table
                    if (existing.status === 'checked_in' || existing.status === 'arrived') {
                        setSnackbarMessage('Table has checked in reservation.');
                    } else {
                        setCheckInTarget({
                            id: tableId,
                            label: tableLabel,
                            reservationId: existing.id,
                            guestId: existing.guestId,
                        });
                    }
                } else {
                    setSnackbarMessage('Table has a different reservation assigned.');
                }
            } else {
                setSnackbarMessage('Please check in reservation to already assigned table.');
            }
        },
        [tables, reservations, highlightTableId, isCheckedInView]
    );

    const handleCheckInConfirm = useCallback(() => {
        if (!checkInTarget) return;
        checkInMutation.mutate(
            {reservationId: checkInTarget.reservationId, data: {status: 'checked_in'}},
            {onSuccess: () => setCheckInTarget(null)}
        );
    }, [checkInTarget, checkInMutation]);

    const handleCanvasClick = useCallback(() => {
        setTableSelection((prev) => ({...prev, selected: prev.card}));
    }, []);

    const handleBack = useCallback(() => navigate('/operations/reservations'), [navigate]);

    // ── Render: Error state ──
    if (eventError && !eventLoading) {
        return (
            <PageLoadError
                title='Event not found'
                description="This event may have been deleted or you don't have access."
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
                    title={event?.name || 'Tables Management'}
                    description='View, manage and organize all your tables.'
                    onBack={handleBack}
                    onRecenter={fitToScreen}
                    onOpenMenu={toggleDrawer}
                    dividerSpacing={1.25}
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
                        selectedTableId={tableSelection.selected}
                        highlightedTableId={tableSelection.card}
                        visibleTableIds={undefined}
                        backgroundColor={floorBgColor}
                        roomWidth={roomWidth}
                        roomHeight={roomHeight}
                        onTableClick={handleTableClick}
                        onCanvasClick={handleCanvasClick}
                        tableStatusOverride={tableStatusOverride}
                    />
                    {/* Check-in dialog */}
                    <Dialog
                        open={!!checkInTarget}
                        onClose={() => {
                            if (!checkInMutation.isPending) setCheckInTarget(null);
                        }}
                        maxWidth='xs'
                        fullWidth
                        slotProps={dialogSlotProps}
                        sx={{'& .MuiPaper-root': {borderRadius: '16px'}}}
                    >
                        {checkInMutation.isPending && (
                            <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />
                        )}
                        <DialogTitle>
                            <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                                <Typography variant='subtitle1' sx={{fontWeight: 600}}>
                                    Check in Reservation
                                </Typography>
                                <IconButton onClick={() => setCheckInTarget(null)} size='small' sx={{color: 'text.disabled'}} disabled={checkInMutation.isPending}>
                                    <CloseIcon />
                                </IconButton>
                            </Box>
                        </DialogTitle>
                        <Divider />
                        <DialogContent>
                            <Typography variant='body2' sx={{color: 'text.secondary', mb: 1}}>
                                Check in <strong>{guestName}</strong> at the table{' '}
                                <strong>{checkInTarget?.label}</strong>?
                            </Typography>
                            <Typography variant='caption' sx={{color: 'text.disabled'}}>
                                This will mark the reservation as checked in.
                            </Typography>
                        </DialogContent>
                        <DialogActions sx={{px: 3, pb: 2}}>
                            <Button
                                onClick={() => setCheckInTarget(null)}
                                variant='outlined'
                                size='small'
                                disabled={checkInMutation.isPending}
                                sx={{textTransform: 'none'}}
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={handleCheckInConfirm}
                                variant='outlined'
                                size='small'
                                color='success'
                                disabled={checkInMutation.isPending}
                                startIcon={<CheckCircleOutlined />}
                                sx={{textTransform: 'none'}}
                            >
                                {checkInMutation.isPending ? 'Checking...' : 'Check'}
                            </Button>
                        </DialogActions>
                    </Dialog>

                    {/* ── Desktop snackbar ── */}
                    {!isMobile && <FloorPlanNotice message={snackbarMessage} onClose={() => setSnackbarMessage(null)} />}
        </FloorPlanPageShell>
    );
}

export default ReservationFloorPlanPage;
