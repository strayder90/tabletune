import React, {useCallback, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    Container,
    LinearProgress,
    Snackbar,
    Stack,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {Add, HomeOutlined, MapOutlined} from '@mui/icons-material';

import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import NavigationDrawer from '@modules/dashboard/components/NavigationDrawer';
import {DashboardViewProvider} from '@modules/dashboard/hooks/useDashboardView';
import type {MobileSection} from '@modules/dashboard/types';
import {useFloorMaps} from '@modules/floors/hooks/useFloorMaps';
import FloorMapsTable from '@modules/floors/components/FloorMapsTable';
import MobileFloorMapCard from '@modules/floors/components/MobileFloorMapCard';
import CreateFloorMapDialog from '@modules/floors/components/CreateFloorMapDialog';
import RenameFloorMapDialog from '@modules/floors/components/RenameFloorMapDialog';
import DeleteFloorMapDialog from '@modules/floors/components/DeleteFloorMapDialog';

function FloorMapsPage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const [navSection, setNavSection] = useState<MobileSection>('overview');
    const [drawerOpen, setDrawerOpen] = useState(false);
    const closeDrawer = useCallback(() => setDrawerOpen(false), []);
    const toggleDrawer = useCallback(() => setDrawerOpen((prev) => !prev), []);

    const {
        floorMapsQuery,
        isCreateOpen,
        renameTarget,
        deleteTarget,
        isCreating,
        isRenaming,
        isDeleting,
        createError,
        renameError,
        deleteError,
        setActiveError,
        openCreate,
        closeCreate,
        closeRename,
        openDelete,
        closeDelete,
        handleCreate,
        handleRename,
        handleDelete,
        handleSetActive,
        handleOpenEditor,
        handleRetry,
        successMessage,
        clearSuccessMessage,
        clearSetActiveError,

        // Edit mode
        userLookup,
        editTarget,
        isUpdating,
        updateError,
        openEdit,
        closeEdit,
        handleUpdate,
    } = useFloorMaps();

    const {data: floorMaps, isLoading, error} = floorMapsQuery;

    const hasFloorMaps = floorMaps && floorMaps.length > 0;

    // ── Loading state ──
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

    // ── Error state ──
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
                            onClick={openCreate}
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
                            <MobileFloorMapCard
                                key={floorMap.id}
                                floorMap={floorMap}
                                userLookup={userLookup}
                                onOpenEditor={handleOpenEditor}
                                onRename={openEdit}
                                onSetActive={handleSetActive}
                                onDelete={openDelete}
                            />
                        ))}
                    </Stack>
                ) : (
                    /* Desktop/tablet table */
                    <FloorMapsTable
                        floorMaps={floorMaps}
                        isLoading={false}
                        isError={false}
                        error={null}
                        userLookup={userLookup}
                        onRefetch={handleRetry}
                        onCreateNew={openCreate}
                        onOpenEditor={handleOpenEditor}
                        onRename={openEdit}
                        onSetActive={handleSetActive}
                        onDelete={openDelete}
                    />
                )}
            </Container>

            {/* ── Dialogs ── */}
            <CreateFloorMapDialog
                open={isCreateOpen}
                onClose={closeCreate}
                onSubmit={handleCreate}
                isSubmitting={isCreating}
                submitError={createError}
            />

            <CreateFloorMapDialog
                open={Boolean(editTarget)}
                floorMap={editTarget}
                onClose={closeEdit}
                onSubmit={(data) => {
                    if (editTarget) {
                        handleUpdate(editTarget.id, data);
                    }
                }}
                isSubmitting={isUpdating}
                submitError={updateError}
            />

            <RenameFloorMapDialog
                open={Boolean(renameTarget)}
                currentName={renameTarget?.name ?? ''}
                onClose={closeRename}
                onSubmit={(newName) => {
                    if (renameTarget) {
                        handleRename(renameTarget.id, newName);
                    }
                }}
                isSubmitting={isRenaming}
                submitError={renameError}
            />

            <DeleteFloorMapDialog
                open={Boolean(deleteTarget)}
                floorMap={deleteTarget}
                onClose={closeDelete}
                onConfirm={handleDelete}
                isSubmitting={isDeleting}
                submitError={deleteError}
            />

            {/* ── Success Snackbar ── */}
            <Snackbar
                open={Boolean(successMessage)}
                autoHideDuration={4000}
                onClose={clearSuccessMessage}
                anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
            >
                <Alert
                    onClose={clearSuccessMessage}
                    severity='success'
                    variant='filled'
                    sx={{width: '100%'}}
                >
                    {successMessage}
                </Alert>
            </Snackbar>

            {/* ── Set Active Error Snackbar ── */}
            <Snackbar
                open={Boolean(setActiveError)}
                autoHideDuration={6000}
                onClose={clearSetActiveError}
                anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
            >
                <Alert
                    onClose={clearSetActiveError}
                    severity='error'
                    variant='filled'
                    sx={{width: '100%'}}
                >
                    {setActiveError}
                </Alert>
            </Snackbar>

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
