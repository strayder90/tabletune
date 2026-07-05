import React, {useRef, useMemo, useCallback, useState} from 'react';
import {useNavigate, useParams, useSearchParams} from 'react-router-dom';
import {Box, Button, Chip, CircularProgress, Paper, Stack, Typography} from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import PeopleOutlinedIcon from '@mui/icons-material/PeopleOutlined';
import type Konva from 'konva';

import {useEvent} from '@/hooks/events.hooks';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useFloorMap} from '@/hooks/floorMaps.hooks';
import {useReservationsByEvent} from '@/hooks/reservations.hooks';
import type {Reservation} from '@/types/firestore';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import type {MobileSection} from '@modules/dashboard/types';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';
import ReservationFormDialog from '@modules/floorEditor/components/ReservationFormDialog';
import {useAutoCreateFloorMap} from '@modules/floorEditor/hooks/useAutoCreateFloorMap';
import {useCanvasZoom} from '@modules/floorEditor/hooks/useCanvasZoom';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import {useResolveFloorMapId} from '@modules/floorEditor/hooks/useResolveFloorMapId';
import type {CanvasViewportRef} from '@modules/floorEditor/types';
import {ROOM_WIDTH, ROOM_HEIGHT, ROOM_BOUNDARY_PADDING} from '@modules/floorEditor/utils/gridUtils';
import {DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';

function EventFloorPage(): React.JSX.Element {
    const {eventId} = useParams<{eventId: string}>();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const highlightFromUrl = searchParams.get('highlight');
    const [selectedTableId, setSelectedTableId] = useState<string | undefined>(highlightFromUrl ?? undefined);

    // Floor map resolution — supports both event snapshot and active floor map
    // Priority: Event's floorMapSnapshotId (direct floorMaps ref) → eventFloorMaps snapshot → active venue floor map
    const {data: eventForFloor, isLoading: eventLoading} = useEvent(eventId);
    const snapshotId = eventForFloor?.floorMapSnapshotId;

    // floorMapSnapshotId is a floorMaps document ID — fetch directly
    const directFloorMap = useFloorMap(snapshotId);

    // Legacy event floor map snapshot path
    const {data: eventFloorMapData, isLoading: snapshotLoading} = useEventFloorMap(snapshotId);
    const originalFloorMapId = eventFloorMapData?.originalFloorMapId;
    const snapshotFloorMap = useFloorMap(originalFloorMapId);

    // Standard resolution (fallback when no snapshot)
    const queryResult = useResolveFloorMapId(eventId);

    const {floorMapId: autoFloorMapId, isCreating, isCreateError} = useAutoCreateFloorMap(eventId, queryResult);

    // Determine which floor map ID to use
    const floorMapId = originalFloorMapId ?? snapshotId ?? autoFloorMapId;
    const activeMap = snapshotFloorMap.data ?? directFloorMap.data ?? queryResult.data;

    // Derived values
    const roomWidth = activeMap?.canvasWidth ?? ROOM_WIDTH;
    const roomHeight = activeMap?.canvasHeight ?? ROOM_HEIGHT;
    const floorBgColor = activeMap?.backgroundColor ?? '#333333';
    const gridStep = activeMap?.gridStep ?? DEFAULT_GRID_STEP;

    // Canvas setup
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
        updatePanBy,
        zoomIn,
        setZoom,
    } = useCanvasZoom(stageRef, panBoundsConfig, containerSize, roomWidth, roomHeight, true);

    // ── Event & reservation data ──
    // eventForFloor is already fetched above for floor map resolution
    const organizationId = eventForFloor?.organizationId ?? activeMap?.organizationId ?? '';
    const venueId = eventForFloor?.venueId ?? activeMap?.venueId ?? '';

    const {data: reservations = []} = useReservationsByEvent(eventId);
    const totalGuests = useMemo(
        () => reservations.reduce((sum, r) => sum + (r.guestsCount ?? 1), 0),
        [reservations]
    );

    // Format event date for display
    const eventDateDisplay = useMemo(() => {
        if (!eventForFloor?.startDate) return '';

        const d = new Date(eventForFloor.startDate);
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

        return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
    }, [eventForFloor?.startDate]);

    // ── Reservation dialog state ──
    const [selectedReservationTable, setSelectedReservationTable] = useState<{
        id: string;
        label: string;
        existingReservation?: Reservation;
    } | null>(null);

    const handleTableClick = useCallback(
        (tableId: string) => {
            // Clear highlight if this is the highlighted table
            setSelectedTableId((prev) => prev === tableId ? undefined : prev);

            const tableLabel = tableId;

            // Look for existing reservation for this table
            const existing = reservations.find((r) => r.tableId === tableId);

            setSelectedReservationTable({
                id: tableId,
                label: tableLabel,
                existingReservation: existing,
            });
        },
        [reservations]
    );

    const handleReservationDialogClose = useCallback(() => {
        setSelectedReservationTable(null);
    }, []);

    // ── Mobile bottom nav ──
    const [mobileSection, setMobileSection] = useState<MobileSection>('overview');
    const {toggleDrawer} = useDrawer();

    const handleMobileNavChange = useCallback((section: MobileSection) => {
        setMobileSection(section);

        switch (section) {
            case 'overview':
                navigate('/dashboard');
                break;
            case 'events':
                navigate('/operations/events');
                break;
            case 'menu':
                toggleDrawer();
                break;
        }
    }, [navigate, toggleDrawer]);

    // ── Loading state — block rendering until ALL queries settle ──
    const isLoading = eventLoading
        || directFloorMap.isLoading
        || snapshotLoading
        || snapshotFloorMap.isLoading
        || queryResult.isLoading;

    function renderContent(): React.ReactNode {
        if (isLoading) {
            return (
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%'}}>
                    <CircularProgress />
                </Box>
            );
        }

        // ── Error state ──
        if (queryResult.isError || isCreateError) {
            return (
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', p: 3}}>
                    <Typography color='error'>Failed to load floor plan</Typography>
                </Box>
            );
        }

        // ── Creating floor map ──
        if (isCreating) {
            return (
                <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 2}}>
                    <CircularProgress />
                    <Typography sx={{color: 'text.secondary'}}>Creating floor plan...</Typography>
                </Box>
            );
        }

        // ── No floor map fallback ──
        if (!floorMapId) {
            return (
                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: '100%',
                        gap: 2,
                        p: 3,
                    }}
                >
                    <MapOutlinedIcon sx={{fontSize: 72, color: 'text.secondary', opacity: 0.6}} />
                    <Typography variant='h5' sx={{fontWeight: 600, textAlign: 'center'}}>
                        No dedicated floors found
                    </Typography>
                    <Typography
                        variant='body1'
                        sx={{color: 'text.secondary', textAlign: 'center', maxWidth: 420, lineHeight: 1.6}}
                    >
                        Please create and assign a floor to this event.
                    </Typography>
                    <Button
                        variant='contained'
                        startIcon={<ArrowBackRoundedIcon />}
                        onClick={() => navigate(-1)}
                        sx={{
                            mt: 2,
                            textTransform: 'none',
                            fontWeight: 600,
                            borderRadius: 1.5,
                            px: 2.5,
                            background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                            boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
                            '&:hover': {
                                background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                                boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
                            },
                        }}
                    >
                        Go Back
                    </Button>
                </Box>
            );
        }

        // ── Render read-only floor canvas with clickable tables ──
        return (
            <>
                {/* Desktop header — hidden on mobile */}
                <Box sx={{display: {xs: 'none', sm: 'block'}, flexShrink: 0, px: 2.5, py: 1.5}}>
                    <Paper
                        elevation={0}
                        sx={({palette}) => ({
                            p: {xs: 2, md: 2.5},
                            borderRadius: 3,
                            border: '1px solid',
                            borderColor: 'glassBorder',
                            background: `linear-gradient(155deg, ${palette.backgroundSurfaceLight} 0%, ${palette.backgroundSurface} 75%)`,
                            backdropFilter: 'blur(6px)',
                            boxShadow: '0 18px 34px rgba(0, 0, 0, 0.35)',
                            maxWidth: 1200,
                            mx: 'auto',
                        })}
                        data-testid='event-floor-header'
                    >
                        <Stack spacing={1.5}>
                            {/* Top row: title + back to events */}
                            <Stack direction='row' sx={{alignItems: 'center', justifyContent: 'space-between'}}>
                                <Typography variant='h6' sx={{fontWeight: 700, fontSize: '1.1rem'}}>
                                    {eventForFloor?.name || 'Floor Plan'}
                                </Typography>
                                <Button
                                    variant='contained'
                                    size='small'
                                    startIcon={<ArrowBackRoundedIcon />}
                                    onClick={() => navigate('/operations/events')}
                                    sx={{
                                        textTransform: 'none',
                                        fontWeight: 600,
                                        borderRadius: 1.5,
                                        px: 2,
                                        background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                                        boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
                                        '&:hover': {
                                            background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                                            boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
                                        },
                                    }}
                                >
                                    Back to events
                                </Button>
                            </Stack>

                            {/* Info chips row */}
                            <Stack direction='row' spacing={1.5} sx={{flexWrap: 'wrap'}}>
                                {eventDateDisplay && (
                                    <Chip
                                        icon={<CalendarTodayOutlinedIcon sx={{fontSize: '0.85rem !important'}} />}
                                        label={eventDateDisplay}
                                        size='small'
                                        variant='outlined'
                                        sx={{color: 'text.secondary', borderColor: 'glassBorder'}}
                                    />
                                )}
                                <Chip
                                    icon={<PeopleOutlinedIcon sx={{fontSize: '0.85rem !important'}} />}
                                    label={`${totalGuests} guest${totalGuests === 1 ? '' : 's'}`}
                                    size='small'
                                    variant='outlined'
                                    sx={{color: 'text.secondary', borderColor: 'glassBorder'}}
                                />
                                {activeMap?.name && (
                                    <Chip
                                        icon={<MapOutlinedIcon sx={{fontSize: '0.85rem !important'}} />}
                                        label={activeMap.name}
                                        size='small'
                                        variant='outlined'
                                        sx={{color: 'text.secondary', borderColor: 'glassBorder'}}
                                    />
                                )}
                            </Stack>
                        </Stack>
                    </Paper>
                </Box>

                {/* Canvas wrapper — fills remaining space */}
                <Box sx={{width: '100%', flex: 1, position: 'relative', overflow: 'hidden'}}>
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
                        backgroundColor={floorBgColor}
                        roomWidth={roomWidth}
                        roomHeight={roomHeight}
                        onTableClick={handleTableClick}
                        panBoundsConfig={panBoundsConfig}
                        updatePanBy={updatePanBy}
                        zoomIn={zoomIn}
                        setZoom={setZoom}
                    />
                </Box>

                {/* Reservation dialog — unchanged */}
                {selectedReservationTable && (
                    <ReservationFormDialog
                        open={!!selectedReservationTable}
                        onClose={handleReservationDialogClose}
                        tableLabel={selectedReservationTable.label}
                        tableId={selectedReservationTable.id}
                        eventId={eventId ?? ''}
                        venueId={venueId}
                        organizationId={organizationId}
                        existingReservation={selectedReservationTable.existingReservation}
                    />
                )}
            </>
        );
    }

    return (
        <Box sx={{display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden'}}>
            <Box sx={{display: 'flex', flexDirection: 'column', height: {xs: 'calc(100vh - 56px)', sm: '100vh'}, overflow: 'hidden'}}>
                {renderContent()}
            </Box>
            <MobileBottomNav
                value={mobileSection}
                onChange={handleMobileNavChange}
            />
        </Box>
    );
}

export default EventFloorPage;
