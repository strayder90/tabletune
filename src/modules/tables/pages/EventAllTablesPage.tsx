import React, {useCallback, useMemo, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {
    Box, Button, Container, Divider, IconButton, InputAdornment,
    LinearProgress, Menu, MenuItem, Stack, Tab, Tabs, TextField,
    ToggleButton, ToggleButtonGroup, Typography,
    useMediaQuery, useTheme,
} from '@mui/material';
import {
    ArrowBackRounded, CalendarMonthOutlined,
    ChevronRight, CloseOutlined,
    GridViewOutlined, HomeOutlined, PeopleOutlined,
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

// ── Status tab config ──
const TAB_CONFIG: {value: string; label: string}[] = [
    {value: 'all', label: 'All'},
    {value: 'available', label: 'Available'},
    {value: 'occupied', label: 'Occupied'},
    {value: 'reserved', label: 'Reserved'},
    {value: 'out-of-service', label: 'Out of Service'},
];

const STATUS_ICONS = {
    table: TableBarOutlined,
    people: PeopleOutlined,
    calendar: CalendarMonthOutlined,
    blocked: CloseOutlined,
} as const;

// ── Stat Card Component ──
interface StatCardData {
    icon: keyof typeof STATUS_ICONS;
    value: number;
    title: string;
    subtitle: string;
    color: string;
    glowColor: string;
}

function StatCard({data}: {data: StatCardData}): React.JSX.Element {
    const Icon = STATUS_ICONS[data.icon];

    return (
        <Box sx={{
            flex: 1, p: {xs: 0.6, sm: 1.75}, borderRadius: {xs: 1.5, sm: 2.5},
            bgcolor: 'background.paper',
            border: '1px solid', borderColor: 'borderPrimary',
            boxShadow: `0 0 20px ${data.glowColor}08`,
            minWidth: 0,
        }}>
            <Box sx={{display: 'flex', alignItems: 'center', gap: {xs: 0.5, sm: 1}, mb: {xs: 0.25, sm: 1},
                justifyContent: {xs: 'center', sm: 'flex-start'},
            }}>
                <Box sx={{
                    width: {xs: 22, sm: 34}, height: {xs: 22, sm: 34}, borderRadius: {xs: 1, sm: 1.5},
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    bgcolor: `${data.color}15`,
                }}>
                    <Icon sx={{fontSize: {xs: 13, sm: 18}, color: data.color}} />
                </Box>
            </Box>
            <Typography sx={{fontWeight: 800, fontSize: {xs: '0.85rem', sm: '1.5rem'}, color: 'text.primary', lineHeight: {xs: 1.3, sm: 1.2}, mb: 0,
                textAlign: {xs: 'center', sm: 'left'},
            }}>
                {data.value}
            </Typography>
            <Typography sx={{fontWeight: 600, fontSize: {xs: '0.5rem', sm: '0.75rem'}, color: 'text.primary', mb: 0,
                textAlign: {xs: 'center', sm: 'left'}, lineHeight: {xs: 1.2, sm: 1.3},
            }}>
                {data.title}
            </Typography>
            {data.subtitle && (
                <Typography sx={{fontSize: {xs: '0.45rem', sm: '0.65rem'}, color: 'text.disabled',
                    display: {xs: 'none', sm: 'block'},
                }}>
                    {data.subtitle}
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
        outOfService: 0,
    }), [tables]);

    // ── UI state ──
    const [statusTab, setStatusTab] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [sortAnchorEl, setSortAnchorEl] = useState<HTMLElement | null>(null);

    const isLoading = eventLoading || floorMapLoading || tablesLoading;
    const hasFloorMap = Boolean(floorMapSnapshotId);

    // ── Filter + Sort ──
    const filteredTables = useMemo(() => {
        if (!tables) return [];
        let result = [...tables];

        if (statusTab === 'available') result = result.filter(t => t.status === 'free');
        else if (statusTab === 'occupied') result = result.filter(t => t.status === 'occupied');
        else if (statusTab === 'reserved') result = result.filter(t => t.status === 'reserved' || t.status === 'confirmed');
        else if (statusTab === 'out-of-service') result = [];

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            result = result.filter(t => t.label.toLowerCase().includes(q));
        }

        return result.sort((a, b) => a.label.localeCompare(b.label, undefined, {numeric: true}));
    }, [tables, statusTab, searchQuery]);

    // ── Handlers ──
    const handleBack = useCallback(() => navigate('/operations/tables'), [navigate]);

    const handleTabChange = useCallback((_event: React.SyntheticEvent, newValue: string) => {
        if (newValue !== null) setStatusTab(newValue);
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
                {/* Loading */}
                {isLoading && <LinearProgress sx={{mb: 3, borderRadius: 1}} />}

                {/* ── Header ── */}
                <Box sx={{display: 'flex', alignItems: 'center', gap: 1, mb: 2}}>
                    {isMobile && (
                        <IconButton onClick={handleBack} sx={{color: 'text.secondary'}}>
                            <ArrowBackRounded />
                        </IconButton>
                    )}
                    <Typography variant='h4' sx={{fontWeight: 700, fontSize: {xs: '1.35rem', md: '1.75rem'}, color: 'text.primary', flex: 1}}>
                        Tables Management
                    </Typography>
                    <Button variant='contained' startIcon={<HomeOutlined />} onClick={() => navigate('/dashboard')}
                        sx={{display: {xs: 'none', md: 'inline-flex'}, textTransform: 'none', fontWeight: 600, borderRadius: 1.5, px: 2.5,
                            background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                            boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
                            '&:hover': {background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)', boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)'},
                    }}>
                        Dashboard
                    </Button>
                </Box>
                <Typography variant='body1' color='text.secondary' sx={{mb: 2}}>
                    View, manage and organize all your restaurant tables.
                </Typography>
                <Divider sx={{mb: 3, borderColor: 'rgba(255, 255, 255, 0.08)'}} />

                {/* ── Status Tabs ── */}
                <Box sx={{mb: 2}}>
                    <Tabs
                        value={statusTab}
                        onChange={handleTabChange}
                        variant='fullWidth'
                        sx={{
                            minHeight: 38,
                            bgcolor: 'backgroundSurface',
                            borderRadius: 2.5,
                            p: 0.5,
                            border: '1px solid', borderColor: 'borderPrimary',
                            '& .MuiTabs-indicator': {display: 'none'},
                            '& .MuiTab-root': {
                                minHeight: 32, py: 0.5,
                                textTransform: 'none', fontWeight: 600,
                                fontSize: {xs: '0.72rem', sm: '0.85rem'},
                                color: 'text.disabled', borderRadius: 2,
                                minWidth: 0, flex: 1,
                                transition: 'color 0.2s ease, background-color 0.2s ease',
                                '&.Mui-selected': {color: '#fff', bgcolor: '#5B8CFF'},
                            },
                        }}
                    >
                        {TAB_CONFIG.map(tab => (
                            <Tab key={tab.value} value={tab.value} label={tab.label} />
                        ))}
                    </Tabs>
                </Box>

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

                {/* ── Statistics Cards ── */}
                {!isLoading && tables && (
                    <Box sx={{display: 'flex', gap: {xs: 0.5, sm: 1.5}, mb: 2.5, justifyContent: 'center'}}>
                        {[
                            {icon: 'table' as const, value: stats.total, title: 'Total Tables', subtitle: 'All tables', color: '#5B8CFF', glowColor: 'rgba(91, 140, 255, 0.3)'},
                            {icon: 'table' as const, value: stats.available, title: 'Available', subtitle: 'Ready for guests', color: '#4CAF50', glowColor: 'rgba(76, 175, 80, 0.3)'},
                            {icon: 'people' as const, value: stats.occupied, title: 'Occupied', subtitle: 'Currently in use', color: '#FF9800', glowColor: 'rgba(255, 152, 0, 0.3)'},
                            {icon: 'calendar' as const, value: stats.reserved, title: 'Reserved', subtitle: 'Upcoming bookings', color: '#2196F3', glowColor: 'rgba(33, 150, 243, 0.3)'},
                            {icon: 'blocked' as const, value: 0, title: 'Out of Service', subtitle: 'Unavailable', color: '#EF5350', glowColor: 'rgba(239, 83, 80, 0.3)'},
                        ].map(card => (
                            <StatCard key={card.title} data={card} />
                        ))}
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
                            This event doesn&apos;t have a floor map yet. Create a floor map from the venue editor and assign it to this event to see tables.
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
                                    <TableCard key={table.id} table={table} venueName={venueName} />
                                ))}
                            </Box>
                        ) : (
                            <Stack spacing={1.5}>
                                {filteredTables.map(table => (
                                    <TableCard key={table.id} table={table} venueName={venueName} />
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
