import React, {useCallback, useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
    Box,
    Button,
    Container,
    LinearProgress,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {Add, CalendarMonthOutlined, ChevronRight, EditOutlined, HomeOutlined} from '@mui/icons-material';
import MapOutlined from '@mui/icons-material/MapOutlined';

import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {selectSelectedVenueId} from '@redux/venue/venueSelectors';
import {selectVenue} from '@redux/venue/VenueSlice';
import {useFloorMapsByOwner, useCreateFloorMap, useUpdateFloorMap, useDeleteFloorMap} from '@/hooks/floors.hooks';
import {useUser} from '@/hooks/users.hooks';
import type {CreateOnboardingFloorMapInput, OnboardingFloorMap} from '@/types/firestore';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import NavigationDrawer from '@modules/dashboard/components/NavigationDrawer';
import {DashboardViewProvider} from '@modules/dashboard/hooks/useDashboardView';
import type {MobileSection} from '@modules/dashboard/types';

import FloorMapCard from '../components/FloorMapCard';
import CreateFloorDialog from '../components/CreateFloorDialog';

const headerCellSx = {
    fontWeight: 600,
    color: 'text.secondary',
    fontSize: '0.75rem',
    letterSpacing: '0.5px',
    textTransform: 'uppercase' as const,
};

function FloorMapsPage() {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const [navSection, setNavSection] = useState<MobileSection>('overview');
    const [drawerOpen, setDrawerOpen] = useState(false);
    const closeDrawer = useCallback(() => setDrawerOpen(false), []);
    const toggleDrawer = useCallback(() => setDrawerOpen((prev) => !prev), []);
    const dispatch = useAppDispatch();
    const user = useAppSelector(selectUser);
    const ownerId = user?.uid;
    const selectedVenueId = useAppSelector(selectSelectedVenueId);
    const {data: floorMaps, isLoading, error, refetch} = useFloorMapsByOwner(ownerId, selectedVenueId);
    const {data: currentUserProfile} = useUser(ownerId);
    const createFloorMap = useCreateFloorMap();
    const updateFloorMap = useUpdateFloorMap();
    const deleteFloorMap = useDeleteFloorMap();
    const isMutating = createFloorMap.isPending || updateFloorMap.isPending || deleteFloorMap.isPending;

    const userName = useMemo(() => {
        if (currentUserProfile?.firstName && currentUserProfile?.lastName) {
            return `${currentUserProfile.firstName} ${currentUserProfile.lastName}`;
        }

        return user?.name || null;
    }, [currentUserProfile, user]);

    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingFloor, setEditingFloor] = useState<OnboardingFloorMap | undefined>(undefined);
    const isEditMode = Boolean(editingFloor);

    const handleOpenDialog = useCallback(() => {
        setEditingFloor(undefined);
        setDialogOpen(true);
    }, []);

    const handleCloseDialog = useCallback(() => {
        setDialogOpen(false);
        setEditingFloor(undefined);
    }, []);

    const handleEditFloor = useCallback((floorMap: OnboardingFloorMap) => {
        setEditingFloor(floorMap);
        setDialogOpen(true);
    }, []);

    const handleCreateFloor = useCallback(
        (name: string) => {
            if (!ownerId) return;

            const input: CreateOnboardingFloorMapInput = {
                name,
                ownerId,
                venueId: selectedVenueId ?? null,
                createdBy: ownerId,
            };

            createFloorMap.mutate(input, {
                onSuccess: () => {
                    handleCloseDialog();
                },
            });
        },
        [ownerId, selectedVenueId, createFloorMap, handleCloseDialog]
    );

    const handleUpdateFloor = useCallback(
        (name: string) => {
            if (!editingFloor || !user) return;

            updateFloorMap.mutate(
                {floorMapId: editingFloor.id, data: {name, updatedBy: user.uid}},
                {
                    onSuccess: () => {
                        handleCloseDialog();
                    },
                }
            );
        },
        [user, editingFloor, updateFloorMap, handleCloseDialog]
    );

    const handleDeleteFloor = useCallback(() => {
        if (!editingFloor) return;

        deleteFloorMap.mutate(editingFloor.id, {
            onSuccess: () => {
                handleCloseDialog();
            },
        });
    }, [editingFloor, deleteFloorMap, handleCloseDialog]);

    const handleFloorClick = useCallback(
        (floorMap: OnboardingFloorMap) => {
            if (floorMap.venueId) {
                dispatch(selectVenue(floorMap.venueId));
            }
            navigate(`/admin/venue/floors/${floorMap.id}/edit`);
        },
        [dispatch, navigate]
    );

    const handleRetry = useCallback(() => {
        refetch();
    }, [refetch]);

    // Loading state
    if (isLoading) {
        return (
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '70vh',
                }}
            >
                <LinearProgress sx={{width: 400}} />
            </Box>
        );
    }

    // Error state
    if (error) {
        return (
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '60vh',
                    gap: 2,
                }}
            >
                <Typography variant='h5' sx={{fontWeight: 600, color: 'text.primary'}}>
                    Error loading floor maps
                </Typography>
                <Typography variant='body2' color='text.secondary'>
                    {error.message}
                </Typography>
                <Button variant='contained' onClick={handleRetry}>
                    Retry
                </Button>
            </Box>
        );
    }

    const hasFloorMaps = floorMaps && floorMaps.length > 0;

    return (
        <Box
            sx={{
                minHeight: '100vh',
                pb: {xs: 7, md: 0},
                background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
            }}
        >
            <Container maxWidth='lg' sx={{py: {xs: 3, md: 4}}}>
                {/* Header */}
                <Box
                    sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        mb: 3,
                    }}
                >
                    <Box>
                        <Typography
                            variant='h4'
                            sx={{
                                fontWeight: 700,
                                fontSize: {xs: '1.5rem', md: '1.75rem'},
                                letterSpacing: '-0.02em',
                            }}
                        >
                            Floor Maps
                        </Typography>
                        {hasFloorMaps && (
                            <Typography variant='body2' color='text.secondary' sx={{mt: 0.25}}>
                                {floorMaps.length} {floorMaps.length === 1 ? 'floor map' : 'floor maps'}
                            </Typography>
                        )}
                    </Box>
                    <Box sx={{display: 'flex', gap: 1.5, alignItems: 'center'}}>
                        <Button
                            variant='contained'
                            size='medium'
                            startIcon={<HomeOutlined />}
                            onClick={() => navigate('/dashboard')}
                            sx={{
                                display: {xs: 'none', md: 'inline-flex'},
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
                            Dashboard
                        </Button>
                        <Button
                            variant='contained'
                            size='medium'
                            startIcon={<Add />}
                            onClick={handleOpenDialog}
                        sx={{
                            whiteSpace: 'nowrap',
                            fontWeight: 600,
                            borderRadius: 1.5,
                            px: 2.5,
                            background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                            boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
                            '&:hover': {
                                background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                                boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
                            },
                            textTransform: 'none' as const,
                        }}
                    >
                        Add Floor
                    </Button>
                    </Box>
                </Box>

                {/* Empty state */}
                {!hasFloorMaps ? (
                    <Box
                        sx={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            minHeight: {xs: '60vh', md: '40vh'},
                            gap: 2,
                            textAlign: 'center',
                        }}
                    >
                        <MapOutlined sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4}} />
                        <Typography variant='h5' sx={{fontWeight: 600, color: 'text.primary'}}>
                            No floor maps yet
                        </Typography>
                        <Typography variant='body1' color='text.secondary'>
                            Create your first floor map to get started.
                        </Typography>
                    </Box>
                ) : isMobile ? (
                    /* Mobile card list */
                    <Stack spacing={1.5} sx={{mb: 2}}>
                        {floorMaps.map((floorMap) => (
                            <FloorMapCard
                                key={floorMap.id}
                                floorMap={floorMap}
                                onClick={handleFloorClick}
                                onEdit={handleEditFloor}
                                createdByName={userName ?? undefined}
                                updatedByName={userName ?? undefined}
                            />
                        ))}
                    </Stack>
                ) : (
                    /* Desktop/tablet table */
                    <TableContainer
                        component={Paper}
                        sx={{
                            bgcolor: 'background.paper',
                            borderRadius: 2,
                            border: '1px solid',
                            borderColor: 'rgba(255, 255, 255, 0.05)',
                            overflow: 'hidden',
                        }}
                    >
                        <Table>
                            <TableHead
                                sx={{
                                    '&& .MuiTableRow-root': {
                                        bgcolor: 'rgba(18, 22, 33, 0.85)',
                                    },
                                }}
                            >
                                <TableRow
                                    sx={{
                                        '& .MuiTableCell-root': {px: 3},
                                    }}
                                >
                                    <TableCell sx={headerCellSx}>
                                        Floor Name
                                    </TableCell>
                                    <TableCell sx={{...headerCellSx, textAlign: 'center'}}>
                                        Created at
                                    </TableCell>
                                    <TableCell sx={{...headerCellSx, textAlign: 'center'}}>
                                        Updated at
                                    </TableCell>
                                    <TableCell sx={{...headerCellSx, textAlign: 'center', display: {xs: 'none', md: 'table-cell'}}}>
                                        Created by
                                    </TableCell>
                                    <TableCell sx={{...headerCellSx, textAlign: 'center', display: {xs: 'none', md: 'table-cell'}}}>
                                        Updated by
                                    </TableCell>
                                    <TableCell sx={{width: 40}} />
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {floorMaps.map((floorMap, index) => (
                                    <TableRow
                                        key={floorMap.id}
                                        hover
                                        onClick={() => handleFloorClick(floorMap)}
                                        sx={{
                                            cursor: 'pointer',
                                            '& .MuiTableCell-root': {px: 3},
                                            '&:hover': {
                                                bgcolor: 'rgba(91, 140, 255, 0.04)',
                                                '& .edit-icon': {opacity: 1},
                                                '& .MuiSvgIcon-root': {opacity: 1},
                                            },
                                            borderBottom: index < floorMaps.length - 1 ? '1px solid' : 'none',
                                            borderColor: 'rgba(255, 255, 255, 0.04)',
                                        }}
                                    >
                                        <TableCell>
                                            <Typography variant='body2' sx={{fontWeight: 600, color: 'text.primary'}}>
                                                {floorMap.name}
                                            </Typography>
                                        </TableCell>
                                        <TableCell sx={{textAlign: 'center'}}>
                                            <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5}}>
                                                <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                                <Typography variant='body2' color='text.disabled'>
                                                    {floorMap.createdAt}
                                                </Typography>
                                            </Box>
                                        </TableCell>
                                        <TableCell sx={{textAlign: 'center'}}>
                                            {floorMap.hasBeenUpdated ? (
                                                <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5}}>
                                                    <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                                    <Typography variant='body2' color='text.disabled'>
                                                        {floorMap.updatedAt}
                                                    </Typography>
                                                </Box>
                                            ) : (
                                                <Typography variant='body2' color='text.disabled'>
                                                    —
                                                </Typography>
                                            )}
                                        </TableCell>
                                        <TableCell sx={{textAlign: 'center', display: {xs: 'none', md: 'table-cell'}}}>
                                            <Typography variant='caption' color='text.disabled'>
                                                {floorMap.createdBy && userName ? userName : '—'}
                                            </Typography>
                                        </TableCell>
                                        <TableCell sx={{textAlign: 'center', display: {xs: 'none', md: 'table-cell'}}}>
                                            <Typography variant='caption' color='text.disabled'>
                                                {floorMap.updatedBy && userName ? userName : '—'}
                                            </Typography>
                                        </TableCell>
                                        <TableCell sx={{width: 80, textAlign: 'center'}}>
                                                <EditOutlined
                                                    className='edit-icon'
                                                    sx={{
                                                        fontSize: 20,
                                                        color: 'primary.main',
                                                        cursor: 'pointer',
                                                        '&:hover': {color: 'primary.main'},
                                                    }}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleEditFloor(floorMap);
                                                    }}
                                                />
                                                <ChevronRight sx={{fontSize: 18, color: 'text.disabled'}} />
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                )}
            </Container>

            <CreateFloorDialog
                key={isEditMode ? editingFloor?.id : 'create'}
                open={dialogOpen}
                onClose={handleCloseDialog}
                onSubmit={isEditMode ? handleUpdateFloor : handleCreateFloor}
                isSubmitting={isMutating}
                floorMap={editingFloor}
                onDelete={isEditMode ? handleDeleteFloor : undefined}
                isDeleting={deleteFloorMap.isPending}
            />

            {/* Navigation drawer */}
            <DashboardViewProvider>
                <NavigationDrawer open={drawerOpen} onClose={closeDrawer} />
            </DashboardViewProvider>

            {/* Mobile bottom navigation */}
            {isMobile && (
                <MobileBottomNav
                    value={navSection}
                    onChange={(newValue) => {
                        if (newValue === 'menu') {
                            toggleDrawer();
                        } else {
                            setNavSection(newValue);
                            navigate('/dashboard');
                        }
                    }}
                />
            )}
        </Box>
    );
}

export default FloorMapsPage;
