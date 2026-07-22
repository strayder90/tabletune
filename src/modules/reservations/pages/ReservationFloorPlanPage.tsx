import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useNavigate, useParams, useSearchParams} from 'react-router-dom';
import {
    Alert, Box, Button, CircularProgress, Container, Dialog, DialogActions, DialogContent, DialogTitle,
    Divider, IconButton, Snackbar, Typography, useMediaQuery, useTheme,
} from '@mui/material';
import {
    AddOutlined, ArrowBackRounded, CalendarMonthOutlined, CenterFocusStrongOutlined,
    CheckCircleOutlined, Close as CloseIcon, InfoOutlined, MenuOutlined, PeopleOutlined,
    RemoveOutlined, TableBarOutlined,
} from '@mui/icons-material';
import type Konva from 'konva';

import {useEvent} from '@/hooks/events.hooks';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useFloorMap} from '@/hooks/floorMaps.hooks';
import {useGuest} from '@/hooks/guests.hooks';
import {useReservationsByEvent, useUpdateReservation} from '@/hooks/reservations.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useTableStatusMap} from '@/hooks/useTableStatusMap';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';
import {useCanvasZoom} from '@modules/floorEditor/hooks/useCanvasZoom';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import type {CanvasViewportRef} from '@modules/floorEditor/types';
import {ROOM_WIDTH, ROOM_HEIGHT, ROOM_BOUNDARY_PADDING} from '@modules/floorEditor/utils/gridUtils';
import {DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';

function ReservationFloorPlanPage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {toggleDrawer} = useDrawer();
    const {eventId} = useParams<{eventId: string}>();
    const [searchParams] = useSearchParams();
    const highlightTableId = searchParams.get('tableId');

    // ── Data fetching ──
    const {data: event, isLoading: eventLoading, isError: eventError} = useEvent(eventId);
    const floorMapSnapshotId = event?.floorMapSnapshotId;

    const {data: eventFloorMap, isLoading: floorMapLoading} = useEventFloorMap(floorMapSnapshotId);
    const floorMapId = eventFloorMap?.originalFloorMapId ?? floorMapSnapshotId;

    const {data: tables, isLoading: tablesLoading} = useTablesByFloorMap(floorMapId);
    const {data: reservations} = useReservationsByEvent(eventId);
    const {data: floorMapData, isLoading: floorMapDataLoading} = useFloorMap(floorMapId);

    const tableStatusOverride = useTableStatusMap(reservations);
    const roomWidth = floorMapData?.canvasWidth ?? ROOM_WIDTH;
    const roomHeight = floorMapData?.canvasHeight ?? ROOM_HEIGHT;
    const floorBgColor = floorMapData?.backgroundColor ?? '#333333';
    const gridStep = floorMapData?.gridStep ?? DEFAULT_GRID_STEP;

    // ── UI state ──
    const [activeFilter, setActiveFilter] = useState<string>('all');
    const [selectedTableId, setSelectedTableId] = useState<string | undefined>(highlightTableId ?? undefined);

    const isLoading = eventLoading || floorMapLoading || tablesLoading;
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
            setSelectedTableId((prev) => prev === tableId ? undefined : tableId);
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
        [tables, reservations, highlightTableId]
    );

    const handleCheckInConfirm = useCallback(() => {
        if (!checkInTarget) return;
        checkInMutation.mutate(
            {reservationId: checkInTarget.reservationId, data: {status: 'checked_in'}},
            {onSuccess: () => setCheckInTarget(null)}
        );
    }, [checkInTarget, checkInMutation]);

    const handleCanvasClick = useCallback(() => {
        // Don't clear selectedTableId so the highlight persists
    }, []);

    // ── Floor visibility filter from activeFilter ──
    const floorVisibleTableIds = useMemo(() => {
        if (!tables) return undefined;

        if (activeFilter === 'all') return undefined;

        return tables
            .filter(t => {
                const derived = tableStatusOverride[t.id];

                return (
                    (activeFilter === 'available' && !derived) ||
                    (activeFilter === 'reserved' && derived === 'reserved') ||
                    (activeFilter === 'occupied' && derived === 'occupied')
                );
            })
            .map(t => t.id);
    }, [tables, activeFilter, tableStatusOverride]);

    const handleFilterClick = useCallback((filter: string) => {
        setActiveFilter(prev => prev === filter ? 'all' : filter);
    }, []);

    const handleBack = useCallback(() => navigate('/operations/reservations'), [navigate]);

    // ── Status chips (same as EventAllTablesPage) ──
    const statusChips = (
        <>
            <Box
                onClick={() => handleFilterClick('available')}
                sx={{
                    display: 'flex', alignItems: 'center', gap: 0.5,
                    px: {xs: 0.75, sm: 1.0}, py: {xs: 0.3, sm: 0.4}, borderRadius: 1.5,
                    border: '1.5px solid',
                    borderColor: activeFilter === 'available' ? '#4CAF50' : 'borderPrimary',
                    bgcolor: activeFilter === 'available' ? 'rgba(76, 175, 80, 0.1)' : 'transparent',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                        borderColor: '#4CAF50',
                        bgcolor: 'rgba(76, 175, 80, 0.05)',
                    },
                }}
            >
                <Box sx={{
                    width: {xs: 16, sm: 18}, height: {xs: 16, sm: 18}, borderRadius: 0.75,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    bgcolor: 'rgba(76, 175, 80, 0.15)',
                }}>
                    <TableBarOutlined sx={{fontSize: {xs: 10, sm: 11}, color: '#4CAF50'}} />
                </Box>
                <Typography sx={{fontWeight: 500, fontSize: '0.7rem', color: 'text.primary', whiteSpace: 'nowrap'}}>
                    Available
                </Typography>
            </Box>
            <Box
                onClick={() => handleFilterClick('occupied')}
                sx={{
                    display: 'flex', alignItems: 'center', gap: 0.5,
                    px: {xs: 0.75, sm: 1.0}, py: {xs: 0.3, sm: 0.4}, borderRadius: 1.5,
                    border: '1.5px solid',
                    borderColor: activeFilter === 'occupied' ? '#FF9800' : 'borderPrimary',
                    bgcolor: activeFilter === 'occupied' ? 'rgba(255, 152, 0, 0.1)' : 'transparent',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                        borderColor: '#FF9800',
                        bgcolor: 'rgba(255, 152, 0, 0.05)',
                    },
                }}
            >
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
            <Box
                onClick={() => handleFilterClick('reserved')}
                sx={{
                    display: 'flex', alignItems: 'center', gap: 0.5,
                    px: {xs: 0.75, sm: 1.0}, py: {xs: 0.3, sm: 0.4}, borderRadius: 1.5,
                    border: '1.5px solid',
                    borderColor: activeFilter === 'reserved' ? '#2196F3' : 'borderPrimary',
                    bgcolor: activeFilter === 'reserved' ? 'rgba(33, 150, 243, 0.1)' : 'transparent',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                        borderColor: '#2196F3',
                        bgcolor: 'rgba(33, 150, 243, 0.05)',
                    },
                }}
            >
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
        </>
    );

    // ── Zoom controls (same as EventAllTablesPage) ──
    const zoomControls = (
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
    );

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
                {isMobile && <MobileBottomNav value='overview' onChange={() => navigate('/dashboard')} />}
            </Box>
        );
    }

    return (
        <Box sx={{
            display: 'flex', flexDirection: 'column',
            height: {xs: 'calc(100dvh)', sm: '100dvh'},
            overflow: 'hidden',
            background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
        }}>
            <Box sx={{
                display: 'flex', flexDirection: 'column',
                height: {xs: 'calc(100dvh - 56px)', sm: '100dvh'},
                overflow: 'hidden',
            }}>
                {/* ── Fixed header ── */}
                <Box sx={{flexShrink: 0}}>
                    <Container maxWidth='lg' sx={{pt: {xs: 2, md: 3}}}>
                        <Box sx={{display: 'flex', alignItems: 'center', gap: 1, mb: 2}}>
                            <IconButton onClick={handleBack} sx={{color: 'text.secondary'}}>
                                <ArrowBackRounded />
                            </IconButton>
                            <Typography variant='h4' sx={{fontWeight: 700, fontSize: {xs: '1.35rem', md: '1.75rem'}, color: 'text.primary', flex: 1}}>
                                {event?.name || 'Floor Plan'}
                            </Typography>
                            <IconButton onClick={toggleDrawer} sx={{display: {xs: 'none', md: 'inline-flex'}, color: 'text.secondary'}}>
                                <MenuOutlined />
                            </IconButton>
                        </Box>
                        <Typography variant='body1' sx={{mb: 2, color: 'rgba(255, 255, 255, 0.25)'}}>
                            View, manage and organize all your tables.
                        </Typography>
                        <Divider sx={{mb: 3, borderColor: 'rgba(255, 255, 255, 0.08)'}} />
                    </Container>
                    {/* Toolbar — chips + zoom */}
                    <Container maxWidth='lg'>
                        <Box sx={{display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 2.5}}>
                            {/* Chips */}
                            {!isLoading && tables && (
                                <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap'}}>
                                    {statusChips}
                                </Box>
                            )}
                            {/* Zoom controls — pushed right */}
                            <Box sx={{ml: 'auto'}}>
                                {zoomControls}
                            </Box>
                        </Box>
                    </Container>
                </Box>

                {/* ── Floor canvas ── */}
                <Box sx={{flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0}}>
                    {/* Loading */}
                    {(isLoading || floorMapDataLoading) && (
                        <Box sx={{display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1}}>
                            <CircularProgress size={40} sx={{color: 'primary.main'}} />
                        </Box>
                    )}

                    {/* No floor map */}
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

                    {/* Floor canvas */}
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
                                selectedTableId={selectedTableId}
                                visibleTableIds={floorVisibleTableIds}
                                backgroundColor={floorBgColor}
                                roomWidth={roomWidth}
                                roomHeight={roomHeight}
                                onTableClick={handleTableClick}
                                onCanvasClick={handleCanvasClick}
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

                    {/* Check-in dialog */}
                    <Dialog
                        open={!!checkInTarget}
                        onClose={() => setCheckInTarget(null)}
                        maxWidth='xs'
                        fullWidth
                        sx={{'& .MuiPaper-root': {borderRadius: '16px'}}}
                    >
                        <DialogTitle>
                            <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                                <Typography variant='subtitle1' sx={{fontWeight: 600}}>
                                    Check In
                                </Typography>
                                <IconButton onClick={() => setCheckInTarget(null)} size='small' sx={{color: 'text.disabled'}}>
                                    <CloseIcon />
                                </IconButton>
                            </Box>
                        </DialogTitle>
                        <DialogContent>
                            <Typography variant='body2' sx={{color: 'text.secondary', mb: 1}}>
                                Check in <strong>{guestName}</strong> at table{' '}
                                <strong>{checkInTarget?.label}</strong>?
                            </Typography>
                            <Typography variant='caption' sx={{color: 'text.disabled'}}>
                                This will mark the reservation as checked in.
                            </Typography>
                        </DialogContent>
                        <DialogActions sx={{px: 3, pb: 2}}>
                            <Button onClick={() => setCheckInTarget(null)} variant='outlined' size='small' disabled={checkInMutation.isPending}>
                                Cancel
                            </Button>
                            <Button
                                onClick={handleCheckInConfirm}
                                variant='contained'
                                size='small'
                                color='success'
                                disabled={checkInMutation.isPending}
                                startIcon={<CheckCircleOutlined />}
                            >
                                {checkInMutation.isPending ? 'Checking In...' : 'Check In'}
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
            </Box>

            {isMobile && <MobileBottomNav value='overview' onChange={(v) => { if (v === 'menu') toggleDrawer(); else navigate('/dashboard'); }} />}
        </Box>
    );
}

export default ReservationFloorPlanPage;
