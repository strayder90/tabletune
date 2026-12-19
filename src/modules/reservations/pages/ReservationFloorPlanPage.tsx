import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {
    Alert, Box, Button, Container, Dialog, DialogActions, DialogContent, DialogTitle,
    Divider, IconButton, LinearProgress, Snackbar, Typography, useMediaQuery, useTheme,
} from '@mui/material';
import {
    ArrowBackRounded, CenterFocusStrong,
    CheckCircleOutlined, Close as CloseIcon, InfoOutlined, MenuOutlined,
} from '@mui/icons-material';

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
import {NAV_CONTENT_HEIGHT_XS} from '@utils/layout/constants';
import type {MobileSection} from '@modules/dashboard/types';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useFloorMapViewport} from '@modules/floorEditor/hooks/useFloorMapViewport';
import {ROOM_WIDTH, ROOM_HEIGHT} from '@modules/floorEditor/utils/gridUtils';
import {DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';

function ReservationFloorPlanPage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const {eventId, floorId, tableId} = useParams<{eventId: string; floorId: string; tableId?: string}>();
    const highlightTableId = tableId;

    const handleMobileNavChange = (newValue: MobileSection): void => {
        if (newValue === 'menu') {
            toggleDrawer();

            return;
        }
        closeDrawer();

        if (newValue === 'events') {
            navigate('/operations/events');
        } else if (newValue === 'reservations') {
            navigate('/operations/reservations');
        } else {
            navigate('/dashboard');
        }
    };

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
            <Box sx={{
                minHeight: '100vh',
                background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
            }}>
                <Container maxWidth='lg' sx={{py: {xs: 3, md: 4}}}>
                    <Box sx={{
                        display: 'flex', flexDirection: 'column', alignItems: 'center',
                        justifyContent: 'center', minHeight: '60vh', gap: 2, textAlign: 'center',
                    }}>
                        <Typography variant='h5' sx={{fontWeight: 600, color: 'text.primary'}}>Event not found</Typography>
                        <Typography variant='body2' color='text.secondary'>
                            This event may have been deleted or you don&apos;t have access.
                        </Typography>
                        <Button variant='contained' onClick={handleBack}>Back to Reservations</Button>
                    </Box>
                </Container>
                {isMobile && <MobileBottomNav value='reservations' isMenuActive={isDrawerOpen} onChange={handleMobileNavChange} />}
            </Box>
        );
    }

    return (
        <Box sx={{
            display: 'flex', flexDirection: 'column',
            height: {xs: ['100vh', 'calc(100dvh)'], sm: ['100vh', '100dvh']},
            overflow: 'hidden',
            background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
        }}>
            <Box sx={{
                display: 'flex', flexDirection: 'column',
                height: {xs: NAV_CONTENT_HEIGHT_XS, sm: ['100vh', '100dvh']},
                overflow: 'hidden',
            }}>
                {/* ── Fixed header ── */}
                <Box sx={{flexShrink: 0}}>
                    <Container maxWidth='lg' sx={[{pt: {xs: 2, md: 3}}, {pt: {xs: 'calc(16px + env(safe-area-inset-top))', md: 3}}]}>
                        <Box sx={{display: 'flex', alignItems: 'center', mb: '5px', gap: 1}}>
                            <IconButton onClick={handleBack} sx={{color: 'text.secondary'}}>
                                <ArrowBackRounded />
                            </IconButton>
                            <Typography variant='h4' sx={{fontWeight: 700, fontSize: {xs: '1.35rem', md: '1.75rem'}, flex: 1}}>
                                {event?.name || 'Tables Management'}
                            </Typography>
                            <IconButton onClick={fitToScreen} sx={{color: 'text.secondary'}} aria-label='recenter floor map'>
                                <CenterFocusStrong />
                            </IconButton>
                            <IconButton onClick={toggleDrawer} sx={{display: {xs: 'none', md: 'inline-flex'}, color: 'text.secondary'}}>
                                <MenuOutlined />
                            </IconButton>
                        </Box>
                        <Typography variant='body1' sx={{mb: '5px', color: 'rgba(255, 255, 255, 0.25)'}}>
                            View, manage and organize all your tables.
                        </Typography>
                        <Divider sx={{mb: '10px', borderColor: 'rgba(255, 255, 255, 0.08)'}} />
                    </Container>
                </Box>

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
                    {!isMobile && (
                        <Snackbar
                            open={!!snackbarMessage}
                            autoHideDuration={3000}
                            onClose={() => setSnackbarMessage(null)}
                            anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
                        >
                            <Alert
                                severity='info'
                                icon={<InfoOutlined />}
                                onClose={() => setSnackbarMessage(null)}
                                sx={(theme) => ({
                                    borderRadius: 2,
                                    borderLeft: `4px solid ${theme.palette.primary.main}`,
                                    backgroundColor: theme.palette.backgroundInput,
                                    color: theme.palette.text.primary,
                                    '& .MuiAlert-icon': {color: theme.palette.primary.main},
                                })}
                            >
                                {snackbarMessage}
                            </Alert>
                        </Snackbar>
                    )}
            </Box>

            {isMobile && <MobileBottomNav value='reservations' isMenuActive={isDrawerOpen} onChange={handleMobileNavChange} />}
        </Box>
    );
}

export default ReservationFloorPlanPage;
