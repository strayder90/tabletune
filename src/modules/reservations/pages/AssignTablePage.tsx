import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    Container,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    IconButton,
    Snackbar,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {
    AddOutlined,
    ArrowBackRounded,
    CalendarMonthOutlined,
    CenterFocusStrongOutlined,
    CheckCircleOutlined,
    Close as CloseIcon,
    InfoOutlined,
    MenuOutlined,
    PeopleOutlined,
    RemoveOutlined,
    TableBarOutlined,
} from '@mui/icons-material';
import type Konva from 'konva';

import {dialogSlotProps} from '@constants';
import {useReservation, useReservationsByEvent, useUpdateReservation} from '@/hooks/reservations.hooks';
import {useEvent} from '@/hooks/events.hooks';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useFloorMap} from '@/hooks/floorMaps.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useTableStatusMap} from '@/hooks/useTableStatusMap';
import {useGuest} from '@/hooks/guests.hooks';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {NAV_CONTENT_HEIGHT_XS} from '@utils/layout/constants';
import type {MobileSection} from '@modules/dashboard/types';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';
import {useCanvasZoom} from '@modules/floorEditor/hooks/useCanvasZoom';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import type {CanvasViewportRef} from '@modules/floorEditor/types';
import {ROOM_WIDTH, ROOM_HEIGHT, ROOM_BOUNDARY_PADDING} from '@modules/floorEditor/utils/gridUtils';
import {DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';

function AssignTablePage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const {reservationId} = useParams<{reservationId: string}>();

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
    const stageRef = useRef<Konva.Stage | null>(null);
    const containerSize = useContainerSize();
    const canvasViewportRef = useRef<CanvasViewportRef>({
        scale: 1,
        position: {x: 0, y: 0},
        containerSize: {width: 0, height: 0},
    });

    const panBoundsConfig = useMemo(() => ({
        roomWidth,
        roomHeight,
        padding: ROOM_BOUNDARY_PADDING,
    }), [roomWidth, roomHeight]);

    const {
        scale,
        position,
        handleWheel,
        handleDragEnd,
        handleDragStart,
        isDragging,
        zoomIn,
        zoomOut,
        fitToScreen,
        relativeZoom,
        transformRef,
        commitTransform,
    } = useCanvasZoom(stageRef, panBoundsConfig, containerSize, roomWidth, roomHeight, true);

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
            <Box sx={{
                minHeight: '100vh',
                background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
            }}>
                <Container maxWidth='lg' sx={{py: {xs: 3, md: 4}}}>
                    <Box sx={{
                        display: 'flex', flexDirection: 'column', alignItems: 'center',
                        justifyContent: 'center', minHeight: '60vh', gap: 2, textAlign: 'center',
                    }}>
                        <Typography variant='h5' sx={{fontWeight: 600, color: 'text.primary'}}>Reservation not found</Typography>
                        <Typography variant='body2' color='text.secondary'>
                            This reservation may have been deleted or you don&apos;t have access.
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
                        <Box sx={{display: 'flex', alignItems: 'center', gap: 1, mb: 2}}>
                            <IconButton onClick={handleBack} sx={{color: 'text.secondary'}}>
                                <ArrowBackRounded />
                            </IconButton>
                            <Typography variant='h4' sx={{fontWeight: 700, fontSize: {xs: '1.35rem', md: '1.75rem'}, color: 'text.primary', flex: 1}}>
                                {event?.name || 'Assign Table'}
                            </Typography>
                            <IconButton onClick={toggleDrawer} sx={{display: {xs: 'none', md: 'inline-flex'}, color: 'text.secondary'}}>
                                <MenuOutlined />
                            </IconButton>
                        </Box>
                        <Typography variant='body1' sx={{mb: 2, color: 'rgba(255, 255, 255, 0.25)'}}>
                            Select a free table to assign this reservation.
                        </Typography>
                        <Divider sx={{mb: 3, borderColor: 'rgba(255, 255, 255, 0.08)'}} />
                    </Container>
                    {/* Toolbar — status chips only */}
                    <Container maxWidth='lg'>
                        <Box sx={{display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 2.5}}>
                            {!isLoading && tables && (
                                <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap'}}>
                                    <Box sx={{
                                        display: 'flex', alignItems: 'center', gap: 0.5,
                                        px: {xs: 0.75, sm: 1.0}, py: {xs: 0.3, sm: 0.4}, borderRadius: 1.5,
                                        border: '1.5px solid', borderColor: 'borderPrimary',
                                        bgcolor: 'transparent',
                                    }}>
                                        <Box sx={{
                                            width: {xs: 16, sm: 18}, height: {xs: 16, sm: 18}, borderRadius: 0.75,
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            bgcolor: 'rgba(33, 150, 243, 0.15)',
                                        }}>
                                            <CalendarMonthOutlined sx={{fontSize: {xs: 10, sm: 11}, color: '#2196F3'}} />
                                        </Box>
                                        <Typography sx={{fontWeight: 500, fontSize: '0.7rem', color: 'text.primary', whiteSpace: 'nowrap'}}>
                                            Reserved
                                        </Typography>
                                    </Box>
                                    <Box sx={{
                                        display: 'flex', alignItems: 'center', gap: 0.5,
                                        px: {xs: 0.75, sm: 1.0}, py: {xs: 0.3, sm: 0.4}, borderRadius: 1.5,
                                        border: '1.5px solid', borderColor: 'borderPrimary',
                                        bgcolor: 'transparent',
                                    }}>
                                        <Box sx={{
                                            width: {xs: 16, sm: 18}, height: {xs: 16, sm: 18}, borderRadius: 0.75,
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            bgcolor: 'rgba(255, 152, 0, 0.15)',
                                        }}>
                                            <PeopleOutlined sx={{fontSize: {xs: 10, sm: 11}, color: '#FF9800'}} />
                                        </Box>
                                        <Typography sx={{fontWeight: 500, fontSize: '0.7rem', color: 'text.primary', whiteSpace: 'nowrap'}}>
                                            Occupied
                                        </Typography>
                                    </Box>
                                </Box>
                            )}
                            <Box sx={{ml: 'auto'}}>
                                <Box sx={{display: 'flex', alignItems: 'center', gap: {xs: 0.5, sm: 0.75}}}>
                                    <Box sx={{display: 'flex', alignItems: 'center', gap: 0.25, bgcolor: 'background.paper', borderRadius: {xs: 1.5, sm: 2}, border: '1px solid', borderColor: 'borderPrimary', px: {xs: 0.5, sm: 0.75}}}>
                                        <IconButton size='small' onClick={zoomOut} sx={{color: 'text.secondary', p: 0.25}}>
                                            <RemoveOutlined sx={{fontSize: {xs: 14, sm: 18}}} />
                                        </IconButton>
                                        <Typography sx={{fontSize: {xs: '0.625rem', sm: '0.75rem'}, minWidth: {xs: 28, sm: 35}, textAlign: 'center', color: 'text.secondary', fontWeight: 600, fontFeatureSettings: '"tnum"'}}>
                                            {relativeZoom}%
                                        </Typography>
                                        <IconButton size='small' onClick={zoomIn} sx={{color: 'text.secondary', p: 0.25}}>
                                            <AddOutlined sx={{fontSize: {xs: 14, sm: 18}}} />
                                        </IconButton>
                                    </Box>
                                    <IconButton size='small' onClick={fitToScreen} sx={{bgcolor: 'background.paper', borderRadius: {xs: 1.5, sm: 2}, border: '1px solid', borderColor: 'borderPrimary', color: 'text.secondary', p: {xs: 0.5, sm: 0.5}}}>
                                        <CenterFocusStrongOutlined sx={{fontSize: {xs: 14, sm: 18}}} />
                                    </IconButton>
                                </Box>
                            </Box>
                        </Box>
                    </Container>


                </Box>

                {/* ── Floor canvas ── */}
                <Box sx={{flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0}}>
                    {(isLoading || floorMapDataLoading) && (
                        <LoadingSpinner />
                    )}

                    {!isLoading && !floorMapDataLoading && !hasFloorMap && (
                        <Box sx={{textAlign: 'center', py: 8, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center'}}>
                            <TableBarOutlined sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4, mb: 1.5}} />
                            <Typography variant='h6' sx={{color: 'text.primary', fontWeight: 600, mb: 0.5}}>
                                No Floor Map Assigned
                            </Typography>
                            <Typography variant='body2' sx={{color: 'text.disabled', maxWidth: 360, mx: 'auto'}}>
                                This event doesn&apos;t have a floor map yet.
                            </Typography>
                        </Box>
                    )}

                    {!isLoading && !floorMapDataLoading && floorMapId && (
                        <Box
                            ref={containerSize.ref}
                            sx={{
                                flex: 1,
                                position: 'relative',
                                overflow: 'hidden',
                            }}
                        >
                            <FloorCanvas
                                eventId={eventId ?? ''}
                                floorMapId={floorMapId}
                                venueId={venueId}
                                canvasViewportRef={canvasViewportRef}
                                gridStep={gridStep}
                                stageRef={stageRef}
                                canvasContainerRef={containerSize.ref}
                                containerWidth={containerSize.width}
                                containerHeight={containerSize.height}
                                scale={scale}
                                position={position}
                                handleWheel={handleWheel}
                                handleDragEnd={handleDragEnd}
                                handleDragStart={handleDragStart}
                                isDragging={isDragging}
                                showGrid={false}
                                previewMode={true}
                                tableClickable={true}
                                selectedTableId={undefined}
                                visibleTableIds={undefined}
                                backgroundColor={floorBgColor}
                                roomWidth={roomWidth}
                                roomHeight={roomHeight}
                                onTableClick={handleTableClick}
                                onCanvasClick={() => setSnackbarMessage(null)}
                                panBoundsConfig={panBoundsConfig}
                                transformRef={transformRef}
                                commitTransform={commitTransform}
                                tableStatusOverride={tableStatusOverride}
                            />
                            {/* Mobile snackbar — floats over canvas */}
                            {isMobile && snackbarMessage && (
                                <Alert
                                    severity='info'
                                    icon={<InfoOutlined />}
                                    sx={(theme) => ({
                                        position: 'absolute',
                                        top: 8,
                                        left: 0,
                                        right: 0,
                                        mx: 1,
                                        maxWidth: 'none',
                                        borderRadius: 2,
                                        backgroundColor: theme.palette.backgroundInput,
                                        border: `1px solid ${theme.palette.borderPrimary}`,
                                        '& .MuiAlert-message': {
                                            color: theme.palette.text.primary,
                                            fontSize: '0.8rem',
                                            textAlign: 'center',
                                            width: '100%',
                                        },
                                        '& .MuiAlert-icon': {
                                            color: theme.palette.primary.main,
                                        },
                                    })}
                                >
                                    {snackbarMessage}
                                </Alert>
                            )}
                        </Box>
                    )}
                </Box>
            </Box>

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

            {isMobile && <MobileBottomNav value='reservations' isMenuActive={isDrawerOpen} onChange={handleMobileNavChange} />}
        </Box>
    );
}

export default AssignTablePage;
