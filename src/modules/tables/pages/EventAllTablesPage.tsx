import React, {useCallback, useMemo, useState, useRef} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {
    Box, Button, CircularProgress, Container, Divider, IconButton, InputAdornment,
    Menu, MenuItem, Stack, TextField,
    ToggleButton, ToggleButtonGroup, Typography,
    useMediaQuery, useTheme,
} from '@mui/material';
import {
    AddOutlined, ArrowBackRounded, CalendarMonthOutlined,
    CenterFocusStrongOutlined, ChevronRight, CloseOutlined,
    GridViewOutlined, MenuOutlined,
    PeopleOutlined, RemoveOutlined,
    SearchOutlined, TableBarOutlined, ViewListOutlined,
} from '@mui/icons-material';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import MapOutlined from '@mui/icons-material/MapOutlined';
import type Konva from 'konva';

import {useFloorMap} from '@/hooks/floorMaps.hooks';
import type {Reservation} from '@/types/firestore';
import {useEvent} from '@/hooks/events.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useVenuesByOwner} from '@/hooks/venues.hooks';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useReservationsByEvent} from '@/hooks/reservations.hooks';
import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';
import ReservationFormDialog from '@modules/floorEditor/components/ReservationFormDialog';
import {useCanvasZoom} from '@modules/floorEditor/hooks/useCanvasZoom';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import type {CanvasViewportRef} from '@modules/floorEditor/types';
import {ROOM_WIDTH, ROOM_HEIGHT, ROOM_BOUNDARY_PADDING} from '@modules/floorEditor/utils/gridUtils';
import {DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';
import {useTableStatusMap} from '@/hooks/useTableStatusMap';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import TableCard from '@modules/tables/components/TableCard';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';

const STATUS_ICONS = {
    table: TableBarOutlined,
    people: PeopleOutlined,
    calendar: CalendarMonthOutlined,
    blocked: CloseOutlined,
} as const;

// ── Stat Card Component ──
interface StatCardProps {
    icon: keyof typeof STATUS_ICONS;
    value: number;
    title: string;
    subtitle: string;
    color: string;
    glowColor: string;
    isActive: boolean;
    onClick: () => void;
    sx?: Record<string, unknown>;
}

function StatCard({icon, value, title, subtitle, color, glowColor, isActive, onClick, sx}: StatCardProps): React.JSX.Element {
    const Icon = STATUS_ICONS[icon];

    return (
        <Box
            onClick={onClick}
            sx={{
                flex: 1, p: {xs: 0.6, sm: 1.75}, borderRadius: {xs: 1.5, sm: 2.5},
                bgcolor: 'background.paper',
                border: '1.5px solid',
                borderColor: isActive ? color : 'borderPrimary',
                boxShadow: isActive ? `0 0 24px ${glowColor}` : `0 0 20px ${glowColor}08`,
                minWidth: 0,
                cursor: 'pointer',
                transition: 'all 0.25s ease',
                '&:hover': {
                    borderColor: isActive ? color : 'rgba(255,255,255,0.15)',
                    boxShadow: isActive ? `0 0 28px ${glowColor}` : `0 0 20px ${glowColor}15`,
                },
                ...sx,
            }}
        >
            <Box sx={{display: 'flex', alignItems: 'center', gap: {xs: 0.5, sm: 1}, mb: {xs: 0.25, sm: 1},
                justifyContent: {xs: 'center', sm: 'flex-start'},
            }}>
                <Box sx={{
                    width: {xs: 22, sm: 34}, height: {xs: 22, sm: 34}, borderRadius: {xs: 1, sm: 1.5},
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    bgcolor: `${color}15`,
                }}>
                    <Icon sx={{fontSize: {xs: 13, sm: 18}, color}} />
                </Box>
            </Box>
            <Typography sx={{fontWeight: 800, fontSize: {xs: '0.85rem', sm: '1.5rem'}, color: 'text.primary', lineHeight: {xs: 1.3, sm: 1.2}, mb: 0,
                textAlign: {xs: 'center', sm: 'left'},
            }}>
                {value}
            </Typography>
            <Typography sx={{fontWeight: 600, fontSize: {xs: '0.5rem', sm: '0.75rem'}, color: 'text.primary', mb: 0,
                textAlign: {xs: 'center', sm: 'left'}, lineHeight: {xs: 1.2, sm: 1.3},
            }}>
                {title}
            </Typography>
            {subtitle && (
                <Typography sx={{fontSize: {xs: '0.45rem', sm: '0.65rem'}, color: 'text.disabled',
                    display: {xs: 'none', sm: 'block'},
                }}>
                    {subtitle}
                </Typography>
            )}
        </Box>
    );
}

function EventAllTablesPage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {toggleDrawer} = useDrawer();
    const {eventId} = useParams<{eventId: string}>();
    const user = useAppSelector(selectUser);

    // ── Data fetching ──
    const {data: event, isLoading: eventLoading, isError: eventError} = useEvent(eventId);
    const floorMapSnapshotId = event?.floorMapSnapshotId;

    const {data: eventFloorMap, isLoading: floorMapLoading} = useEventFloorMap(floorMapSnapshotId);
    const floorMapId = eventFloorMap?.originalFloorMapId ?? floorMapSnapshotId;

    const {data: tables, isLoading: tablesLoading} = useTablesByFloorMap(floorMapId);
    const {data: reservations} = useReservationsByEvent(eventId);
    const {data: floorMapData, isLoading: floorMapDataLoading} = useFloorMap(floorMapId);

    // Derive per-event table status from reservations (not from table doc)
    const tableStatusOverride = useTableStatusMap(reservations);
    const roomWidth = floorMapData?.canvasWidth ?? ROOM_WIDTH;
    const roomHeight = floorMapData?.canvasHeight ?? ROOM_HEIGHT;
    const floorBgColor = floorMapData?.backgroundColor ?? '#333333';
    const gridStep = floorMapData?.gridStep ?? DEFAULT_GRID_STEP;

    const {data: venuesData} = useVenuesByOwner(user?.uid);
    const venueName = useMemo(() => {
        if (!venuesData || !event?.venueId) return '';

        return venuesData.find(v => v.id === event.venueId)?.name || '';
    }, [venuesData, event?.venueId]);

    // ── Stats — uses derived status from reservations, not table doc ──
    const stats = useMemo(() => {
        if (!tables) return {total: 0, available: 0, occupied: 0, reserved: 0, outOfService: 0};

        let available = 0;
        let occupied = 0;
        let reserved = 0;
        const outOfService = 0;

        for (const table of tables) {
            const derived = tableStatusOverride[table.id];

            if (derived === 'reserved') {
                reserved++;
            } else if (derived === 'occupied') {
                occupied++;
            } else {
                available++;
            }
        }

        return {
            total: tables.length,
            available,
            occupied,
            reserved,
            outOfService,
        };
    }, [tables, tableStatusOverride]);

    // ── UI state ──
    const [activeFilter, setActiveFilter] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [sortAnchorEl, setSortAnchorEl] = useState<HTMLElement | null>(null);

    const isLoading = eventLoading || floorMapLoading || tablesLoading;
    const hasFloorMap = Boolean(floorMapSnapshotId);

    // ── Tab state ──
    const [tabValue, setTabValue] = useState<'list' | 'floor'>('list');
    const [selectedTableId, setSelectedTableId] = useState<string | undefined>(undefined);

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

    // ── Reservation dialog state ──
    const [selectedReservationTable, setSelectedReservationTable] = useState<{
        id: string;
        label: string;
        existingReservation?: Reservation;
    } | null>(null);

    const handleTableClick = useCallback(
        (tableId: string) => {
            setSelectedTableId((prev) => prev === tableId ? undefined : tableId);
            const tableLabel = tables?.find(t => t.id === tableId)?.label ?? tableId;
            const existing = reservations?.find((r) => r.tableId === tableId);
            setSelectedReservationTable({
                id: tableId,
                label: tableLabel,
                existingReservation: existing,
            });
        },
        [tables, reservations]
    );

    const handleReservationDialogClose = useCallback(() => {
        setSelectedReservationTable(null);
    }, []);

    const handleTableCardClick = useCallback((tableId: string) => {
        setTabValue('floor');
        setSelectedTableId(tableId);
    }, []);

    const handleCanvasClick = useCallback(() => {
        setSelectedTableId(undefined);
    }, []);

    const organizationId = event?.organizationId ?? '';
    const venueId = event?.venueId ?? '';

    // ── Floor visibility filter from activeFilter — uses derived status from reservations ──
    const floorVisibleTableIds = useMemo(() => {
        if (!tables) return undefined;

        if (activeFilter === 'all') return undefined;

        return tables
            .filter(t => {
                const derived = tableStatusOverride[t.id];

                if (activeFilter === 'available') return !derived;

                if (activeFilter === 'reserved') return derived === 'reserved';

                if (activeFilter === 'occupied') return derived === 'occupied';

                // Out-of-service is a non-operational status set directly on the table doc
                // (future feature — currently no code writes non-standard table status)
                if (activeFilter === 'out-of-service') return false;

                return false;
            })
            .map(t => t.id);
    }, [tables, activeFilter, tableStatusOverride]);

    // ── Filter + Sort — uses derived status from reservations, not table doc status ──
    const filteredTables = useMemo(() => {
        if (!tables) return [];
        let result = [...tables];

        result = result.filter(t => {
            const derived = tableStatusOverride[t.id];

            if (activeFilter === 'all') return true;

            if (activeFilter === 'available') return !derived;

            if (activeFilter === 'reserved') return derived === 'reserved';

            if (activeFilter === 'occupied') return derived === 'occupied';

            return false;
        });

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            result = result.filter(t => t.label.toLowerCase().includes(q));
        }

        return result.sort((a, b) => a.label.localeCompare(b.label, undefined, {numeric: true}));
    }, [tables, activeFilter, searchQuery, tableStatusOverride]);

    // ── Handlers ──
    const handleBack = useCallback(() => navigate('/operations/tables'), [navigate]);

    const handleFilterClick = useCallback((filter: string) => {
        setActiveFilter(prev => prev === filter ? 'all' : filter);
    }, []);

    const handleSortClick = useCallback((e: React.MouseEvent<HTMLElement>) => {
        setSortAnchorEl(e.currentTarget);
    }, []);

    const handleSortClose = useCallback(() => {
        setSortAnchorEl(null);
    }, []);

    // ── Mobile bottom nav shared render ──
    const renderMobileNav = useCallback(() => (
        <MobileBottomNav
            value='overview'
            onChange={(newValue) => {
                if (newValue === 'menu') { toggleDrawer(); }
                else { navigate('/dashboard'); }
            }}
        />
    ), [navigate, toggleDrawer]);

    const statusChips = (
        <>
            {/* Available */}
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

            {/* Occupied */}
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

            {/* Reserved */}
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

            {/* Unavailable */}
            <Box
                onClick={() => handleFilterClick('out-of-service')}
                sx={{
                    display: 'flex', alignItems: 'center', gap: 0.5,
                    px: {xs: 0.75, sm: 1.0}, py: {xs: 0.3, sm: 0.4}, borderRadius: 1.5,
                    border: '1.5px solid',
                    borderColor: activeFilter === 'out-of-service' ? '#EF5350' : 'borderPrimary',
                    bgcolor: activeFilter === 'out-of-service' ? 'rgba(239, 83, 80, 0.1)' : 'transparent',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                        borderColor: '#EF5350',
                        bgcolor: 'rgba(239, 83, 80, 0.05)',
                    },
                }}
            >
                <Box sx={{
                    width: {xs: 16, sm: 18}, height: {xs: 16, sm: 18}, borderRadius: 0.75,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    bgcolor: 'rgba(239, 83, 80, 0.15)',
                }}>
                    <CloseOutlined sx={{fontSize: {xs: 10, sm: 11}, color: '#EF5350'}} />
                </Box>
                <Typography sx={{fontWeight: 500, fontSize: '0.7rem', color: 'text.primary', whiteSpace: 'nowrap'}}>
                    Unavailable
                </Typography>
            </Box>
        </>
    );

    const zoomControls = (
        <Box sx={{display: 'flex', alignItems: 'center', gap: {xs: 0.5, sm: 0.75}}}>
            {/* Group A: Zoom pill */}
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
            {/* Group B: Recenter button */}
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
                        <Button variant='contained' onClick={handleBack}>Back to Events</Button>
                    </Box>
                </Container>
                {isMobile && renderMobileNav()}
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
            {/* Content area — subtracts bottom nav height on mobile */}
            <Box sx={{
                display: 'flex', flexDirection: 'column',
                height: {xs: 'calc(100dvh - 56px)', sm: '100dvh'},
                overflow: 'hidden',
            }}>
                {/* ── Fixed header section ── */}
                <Box sx={{flexShrink: 0}}>
                    <Container maxWidth='lg' sx={{pt: {xs: 2, md: 3}}}>
                        {/* Header */}
                        <Box sx={{display: 'flex', alignItems: 'center', gap: 1, mb: 2}}>
                            <IconButton onClick={handleBack} sx={{color: 'text.secondary'}}>
                                <ArrowBackRounded />
                            </IconButton>
                            <Typography variant='h4' sx={{fontWeight: 700, fontSize: {xs: '1.35rem', md: '1.75rem'}, color: 'text.primary', flex: 1}}>
                                {event?.name || 'Tables Management'}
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
                    {/* Tabs + chips + zoom toolbar */}
                    <Container maxWidth='lg'>
                        <Box sx={{mb: 2.5}}>
                            {/* Desktop: Tabs + Chips + Zoom inline, chips+zoom on right */}
                            <Box sx={{display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: {xs: 1, sm: 1.5}}}>
                                <Tabs
                                    value={tabValue}
                                    onChange={(_e, val) => setTabValue(val)}
                                    sx={{
                                        '& .MuiTab-root': {
                                            textTransform: 'none',
                                            fontWeight: 600,
                                            fontSize: '0.85rem',
                                            minHeight: 36,
                                            py: 0.5,
                                            px: 2,
                                            color: 'text.secondary',
                                            '&.Mui-selected': {color: '#5B8CFF'},
                                        },
                                        '& .MuiTabs-indicator': {backgroundColor: '#5B8CFF'},
                                    }}
                                >
                                    <Tab value='list' label='Table List' icon={<TableBarOutlined sx={{fontSize: 18}} />} iconPosition='start' />
                                    <Tab value='floor' label='Floor Plan' icon={<MapOutlined sx={{fontSize: 18}} />} iconPosition='start' />
                                </Tabs>

                                {/* Chips + Zoom — desktop: inline with tabs, right side */}
                                {tabValue === 'floor' && !isLoading && tables && (
                                    <Box sx={{display: {xs: 'none', sm: 'flex'}, alignItems: 'center', gap: 1.5, ml: 'auto'}}>
                                        {statusChips}
                                        {zoomControls}
                                    </Box>
                                )}
                            </Box>

                            {/* Mobile: Chips under tabs */}
                            {tabValue === 'floor' && !isLoading && tables && (
                                <Box sx={{display: {xs: 'flex', sm: 'none'}, gap: 0.5, alignItems: 'center', flexWrap: 'wrap', mt: 1}}>
                                    {statusChips}
                                </Box>
                            )}

                            {/* Mobile: Zoom under chips, right-aligned */}
                            {tabValue === 'floor' && (
                                <Box sx={{display: {xs: 'flex', sm: 'none'}, justifyContent: 'flex-end', mt: 0.5}}>
                                    {zoomControls}
                                </Box>
                            )}
                        </Box>
                    </Container>
                    {/* ── Table List Tab: Fixed header content ── */}
                    {tabValue === 'list' && (
                        <Container maxWidth='lg'>
                            {/* Search & Toolbar */}
                            <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5, mb: 2.5}}>
                                <TextField
                                    fullWidth
                                    size='small'
                                    placeholder='Search tables...'
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    sx={{
                                        '& .MuiOutlinedInput-root': {
                                            bgcolor: 'backgroundSurface',
                                            borderRadius: 2.5,
                                            border: '1px solid', borderColor: 'borderPrimary',
                                            '&:hover': {borderColor: 'borderLight'},
                                            '&.Mui-focused': {borderColor: 'primary.main'},
                                            '& fieldset': {border: 'none'},
                                        },
                                        '& .MuiInputBase-input': {fontSize: '0.85rem', py: 1.25},
                                    }}
                                    slotProps={{
                                        input: {
                                            startAdornment: (
                                                <InputAdornment position='start'>
                                                    <SearchOutlined sx={{fontSize: 20, color: 'text.disabled'}} />
                                                </InputAdornment>
                                            ),
                                        },
                                    }}
                                />
                                {/* View switch */}
                                <ToggleButtonGroup
                                    value={viewMode}
                                    exclusive
                                    onChange={(_e, val) => val && setViewMode(val)}
                                    size='small'
                                    sx={{
                                        '& .MuiToggleButton-root': {
                                            border: '1px solid', borderColor: 'borderPrimary',
                                            bgcolor: 'backgroundSurface',
                                            color: 'text.disabled',
                                            px: 1.25, py: 0.8,
                                            borderRadius: '8px !important',
                                            '&.Mui-selected': {
                                                bgcolor: '#5B8CFF',
                                                color: '#fff',
                                                '&:hover': {bgcolor: '#4A7AE8'},
                                            },
                                            '&:hover': {bgcolor: 'rgba(255,255,255,0.04)'},
                                            '&:not(:first-of-type)': {ml: 0.5},
                                        },
                                    }}
                                >
                                    <ToggleButton value='grid' aria-label='grid view'>
                                        <GridViewOutlined sx={{fontSize: 18}} />
                                    </ToggleButton>
                                    <ToggleButton value='list' aria-label='list view'>
                                        <ViewListOutlined sx={{fontSize: 18}} />
                                    </ToggleButton>
                                </ToggleButtonGroup>
                            </Box>

                            {/* Statistics Cards */}
                            {!isLoading && tables && (
                                <Box sx={{display: 'flex', gap: {xs: 0.5, sm: 1.5}, mb: 2.5, justifyContent: 'center'}}>
                                    <StatCard
                                        icon='table' value={stats.total} title='Total Tables' subtitle='All tables'
                                        color='#5B8CFF' glowColor='rgba(91, 140, 255, 0.3)'
                                        isActive={activeFilter === 'all'} onClick={() => handleFilterClick('all')}
                                    />
                                    <StatCard
                                        icon='table' value={stats.available} title='Available' subtitle='Ready for guests'
                                        color='#4CAF50' glowColor='rgba(76, 175, 80, 0.3)'
                                        isActive={activeFilter === 'available'} onClick={() => handleFilterClick('available')}
                                    />
                                    <StatCard
                                        icon='people' value={stats.occupied} title='Occupied' subtitle='Currently in use'
                                        color='#FF9800' glowColor='rgba(255, 152, 0, 0.3)'
                                        isActive={activeFilter === 'occupied'} onClick={() => handleFilterClick('occupied')}
                                    />
                                    <StatCard
                                        icon='calendar' value={stats.reserved} title='Reserved' subtitle='Upcoming bookings'
                                        color='#2196F3' glowColor='rgba(33, 150, 243, 0.3)'
                                        isActive={activeFilter === 'reserved'} onClick={() => handleFilterClick('reserved')}
                                    />
                                    <StatCard
                                        icon='blocked' value={stats.outOfService} title='Out of Service' subtitle='Unavailable'
                                        color='#EF5350' glowColor='rgba(239, 83, 80, 0.3)'
                                        isActive={activeFilter === 'out-of-service'} onClick={() => handleFilterClick('out-of-service')}
                                    />
                                </Box>
                            )}

                            {/* Tables Section Title + Sort */}
                            {!isLoading && hasFloorMap && tables && tables.length > 0 && (
                                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5}}>
                                    <Typography sx={{fontWeight: 700, fontSize: '1rem', color: 'text.primary'}}>
                                        All Tables ({filteredTables.length})
                                    </Typography>
                                    <Button onClick={handleSortClick} endIcon={<ChevronRight />}
                                        sx={{textTransform: 'none', color: 'text.disabled', fontSize: '0.78rem', fontWeight: 500}}>
                                        Sort by: Table Number
                                    </Button>
                                    <Menu
                                        anchorEl={sortAnchorEl}
                                        open={Boolean(sortAnchorEl)}
                                        onClose={handleSortClose}
                                        slotProps={{paper: {sx: {bgcolor: 'backgroundSurface', border: '1px solid', borderColor: 'borderPrimary', borderRadius: 2, minWidth: 160}}}}
                                    >
                                        {['Table Number', 'Status', 'Capacity'].map(opt => (
                                            <MenuItem key={opt} onClick={handleSortClose} sx={{py: 1}}>
                                                <Typography variant='body2'>{opt}</Typography>
                                            </MenuItem>
                                        ))}
                                    </Menu>
                                </Box>
                            )}
                        </Container>
                    )}
                </Box>

                {/* ── Table List Tab: Scrollable content ── */}
                {tabValue === 'list' && (
                    <Box sx={{flex: 1, overflowY: 'auto', pb: {xs: 10, md: 0}}}>
                        <Container maxWidth='lg' sx={{pb: {xs: 2, md: 3}}}>
                            {/* Loading spinner */}
                            {isLoading && (
                                <Box sx={{display: 'flex', justifyContent: 'center', py: 6}}>
                                    <CircularProgress size={40} sx={{color: 'primary.main'}} />
                                </Box>
                            )}

                            {/* No Floor Map State */}
                            {!isLoading && !hasFloorMap && (
                                <Box sx={{textAlign: 'center', py: 8}}>
                                    <TableBarOutlined sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4, mb: 1.5}} />
                                    <Typography variant='h6' sx={{color: 'text.primary', fontWeight: 600, mb: 0.5}}>
                                        No Floor Map Assigned
                                    </Typography>
                                    <Typography variant='body2' sx={{color: 'text.disabled', maxWidth: 360, mx: 'auto'}}>
                                        This event doesn&apos;t have a floor map yet. Assign it via event form to see the tables.
                                    </Typography>
                                </Box>
                            )}

                            {/* No Tables on Floor Map */}
                            {!isLoading && hasFloorMap && tables && tables.length === 0 && (
                                <Box sx={{textAlign: 'center', py: 8}}>
                                    <TableBarOutlined sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4, mb: 1.5}} />
                                    <Typography variant='h6' sx={{color: 'text.primary', fontWeight: 600, mb: 0.5}}>
                                        No Tables Found
                                    </Typography>
                                    <Typography variant='body2' sx={{color: 'text.disabled', maxWidth: 360, mx: 'auto'}}>
                                        No tables were added to this floor map. Add tables to the floor map from the venue editor and they will appear here.
                                    </Typography>
                                </Box>
                            )}

                            {/* Tables Section — Cards only */}
                            {!isLoading && hasFloorMap && tables && tables.length > 0 && (
                                <>
                                    {filteredTables.length === 0 ? (
                                        <Box sx={{textAlign: 'center', py: 8}}>
                                            <TableBarOutlined sx={{fontSize: 48, color: 'text.disabled', opacity: 0.4, mb: 1}} />
                                            <Typography variant='h6' sx={{color: 'text.secondary', mb: 0.5}}>
                                                {tables.length === 0 ? 'No tables found' : 'No tables match the filter'}
                                            </Typography>
                                            <Typography variant='body2' sx={{color: 'text.disabled'}}>
                                                {tables.length === 0
                                                    ? 'Add tables to the floor map first.'
                                                    : 'Try adjusting the search or tab filter.'}
                                            </Typography>
                                        </Box>
                                    ) : viewMode === 'grid' ? (
                                        <Box sx={{display: 'grid', gridTemplateColumns: {xs: '1fr', sm: '1fr 1fr'}, gap: 1.5}}>
                                            {filteredTables.map(table => (
                                                <TableCard key={table.id} table={table} venueName={venueName} eventId={eventId} showMenu={false} onCardClick={handleTableCardClick} statusOverride={tableStatusOverride[table.id]} />
                                            ))}
                                        </Box>
                                    ) : (
                                        <Stack spacing={1.5}>
                                            {filteredTables.map(table => (
                                                <TableCard key={table.id} table={table} venueName={venueName} eventId={eventId} showMenu={false} onCardClick={handleTableCardClick} statusOverride={tableStatusOverride[table.id]} />
                                            ))}
                                        </Stack>
                                    )}
                                </>
                            )}
                        </Container>
                    </Box>
                )}

                {/* ── Floor Plan Tab ── */}
                {tabValue === 'floor' && (
                    <Box sx={{flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0}}>
                        {/* Loading state */}
                        {(isLoading || floorMapDataLoading) && (
                            <Box sx={{display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1}}>
                                <CircularProgress size={40} sx={{color: 'primary.main'}} />
                            </Box>
                        )}

                        {/* No floor map */}
                        {!isLoading && !floorMapDataLoading && !floorMapId && (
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

                        {/* Floor canvas — fills remaining space */}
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
                            </Box>
                        )}

                        {/* Reservation dialog */}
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
                    </Box>
                )}
            </Box>

            {/* Mobile bottom navigation */}
            {isMobile && renderMobileNav()}
        </Box>
    );
}

export default EventAllTablesPage;
