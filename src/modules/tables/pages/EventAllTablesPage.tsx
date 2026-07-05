import React, {useCallback, useMemo, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {
    Box, Button, CircularProgress, Container, Divider, IconButton, InputAdornment,
    Menu, MenuItem, Stack, TextField,
    ToggleButton, ToggleButtonGroup, Typography,
    useMediaQuery, useTheme,
} from '@mui/material';
import {
    ArrowBackRounded, CalendarMonthOutlined,
    ChevronRight, CloseOutlined,
    GridViewOutlined, MenuOutlined,
    PeopleOutlined,
    SearchOutlined, TableBarOutlined, ViewListOutlined,
} from '@mui/icons-material';

import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useEvent} from '@/hooks/events.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useVenuesByOwner} from '@/hooks/venues.hooks';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useReservationsByEvent} from '@/hooks/reservations.hooks';
import TableCard from '@modules/tables/components/TableCard';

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
}

function StatCard({icon, value, title, subtitle, color, glowColor, isActive, onClick}: StatCardProps): React.JSX.Element {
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
    const {data: _reservations} = useReservationsByEvent(eventId);

    const {data: venuesData} = useVenuesByOwner(user?.uid);
    const venueName = useMemo(() => {
        if (!venuesData || !event?.venueId) return '';

        return venuesData.find(v => v.id === event.venueId)?.name || '';
    }, [venuesData, event?.venueId]);

    // ── Stats ──
    const stats = useMemo(() => ({
        total: tables?.length ?? 0,
        available: tables?.filter(t => t.status === 'free').length ?? 0,
        occupied: tables?.filter(t => t.status === 'occupied').length ?? 0,
        reserved: tables?.filter(t => t.status === 'reserved' || t.status === 'confirmed').length ?? 0,
        outOfService: tables?.filter(t => !['free', 'occupied', 'reserved', 'confirmed'].includes(t.status)).length ?? 0,
    }), [tables]);

    // ── UI state ──
    const [activeFilter, setActiveFilter] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [sortAnchorEl, setSortAnchorEl] = useState<HTMLElement | null>(null);

    const isLoading = eventLoading || floorMapLoading || tablesLoading;
    const hasFloorMap = Boolean(floorMapSnapshotId);

    // ── Filter + Sort ──
    const filteredTables = useMemo(() => {
        if (!tables) return [];
        let result = [...tables];

        if (activeFilter === 'available') result = result.filter(t => t.status === 'free');
        else if (activeFilter === 'occupied') result = result.filter(t => t.status === 'occupied');
        else if (activeFilter === 'reserved') result = result.filter(t => t.status === 'reserved' || t.status === 'confirmed');
        else if (activeFilter === 'out-of-service') result = result.filter(t => !['free', 'occupied', 'reserved', 'confirmed'].includes(t.status));

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            result = result.filter(t => t.label.toLowerCase().includes(q));
        }

        return result.sort((a, b) => a.label.localeCompare(b.label, undefined, {numeric: true}));
    }, [tables, activeFilter, searchQuery]);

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
            minHeight: '100vh', pb: {xs: 10, md: 0},
            background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
        }}>
            <Container maxWidth='lg' sx={{py: {xs: 2, md: 3}}}>
                {/* ── Header ── */}
                <Box sx={{display: 'flex', alignItems: 'center', gap: 1, mb: 2}}>
                    <IconButton onClick={handleBack} sx={{color: 'text.secondary'}}>
                        <ArrowBackRounded />
                    </IconButton>
                    <Typography variant='h4' sx={{fontWeight: 700, fontSize: {xs: '1.35rem', md: '1.75rem'}, color: 'text.primary', flex: 1}}>
                        Tables Management
                    </Typography>
                    <IconButton onClick={toggleDrawer} sx={{display: {xs: 'none', md: 'inline-flex'}, color: 'text.secondary'}}>
                        <MenuOutlined />
                    </IconButton>
                </Box>
                <Typography variant='body1' color='text.secondary' sx={{mb: 2}}>
                    View, manage and organize all your tables.
                </Typography>
                <Divider sx={{mb: 3, borderColor: 'rgba(255, 255, 255, 0.08)'}} />



                {/* ── Search & Toolbar ── */}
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

                {/* ── Loading spinner ── */}
                {isLoading && (
                    <Box sx={{display: 'flex', justifyContent: 'center', py: 6}}>
                        <CircularProgress size={40} sx={{color: 'primary.main'}} />
                    </Box>
                )}

                {/* ── Statistics Cards ── */}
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

                {/* ── No Floor Map State ── */}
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

                {/* ── No Tables on Floor Map ── */}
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

                {/* ── Tables Section (only when tables exist) ── */}
                {!isLoading && hasFloorMap && tables && tables.length > 0 && (
                    <>
                        {/* Section Header */}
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

                        {/* ── Table Cards ── */}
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
                                    <TableCard key={table.id} table={table} venueName={venueName} eventId={eventId} showMenu={false} />
                                ))}
                            </Box>
                        ) : (
                            <Stack spacing={1.5}>
                                {filteredTables.map(table => (
                                    <TableCard key={table.id} table={table} venueName={venueName} eventId={eventId} showMenu={false} />
                                ))}
                            </Stack>
                        )}
                    </>
                )}
            </Container>

            {/* Mobile bottom navigation */}
            {isMobile && renderMobileNav()}
        </Box>
    );
}

export default EventAllTablesPage;
