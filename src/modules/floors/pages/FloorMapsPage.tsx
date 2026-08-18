import React, {useCallback, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    Container,
    Divider,
    IconButton,
    CircularProgress,
    Snackbar,
    Stack,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {Add, ArrowBackRounded, MapOutlined, MenuOutlined} from '@mui/icons-material';

import ErrorState from '@modules/app/components/ErrorState';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import NavigationDrawer from '@modules/dashboard/components/NavigationDrawer';
import {DashboardViewProvider} from '@modules/dashboard/hooks/useDashboardView';
import type {MobileSection} from '@modules/dashboard/types';
import {MOBILE_NAV_LIFT, MOBILE_NAV_LIFT_FALLBACK} from '@utils/layout/constants';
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
        handleRetry,
        successMessage,
        clearSuccessMessage,
        clearSetActiveError,

        // Edit mode
        userLookup,
        isEditOpen,
        editTarget,
        isUpdating,
        updateError,
        openEdit,
        closeEdit,
        handleUpdate,
    } = useFloorMaps();

    const {data: floorMaps, isLoading, error} = floorMapsQuery;

    const hasFloorMaps = floorMaps && floorMaps.length > 0;

    // ── Error state ──
    if (error) {
        return (
            <Box sx={{display: 'flex', flexDirection: 'column', minHeight: '100dvh'}}>
                <ErrorState
                    title='Unable to Load Floor Maps'
                    description={"We couldn't load your floor maps right now. This may be a temporary issue or require additional configuration. Please try again in a moment."}
                    error={error}
                    onRetry={handleRetry}
                    secondaryAction={{
                        label: 'Go Back',
                        onClick: () => navigate(-1),
                    }}
                />
            </Box>
        );
    }

    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                height: '100dvh',
                overflow: 'hidden',
                background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
            }}
        >
            {/* Fixed header section */}
            <Box sx={{flexShrink: 0, overflow: 'visible'}}>
                <Container maxWidth='lg' sx={[{pt: {xs: 3, md: 4}}, {pt: {xs: 'calc(24px + env(safe-area-inset-top))', md: 4}}]}>
                    {/* Header */}
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            mb: 3,
                            gap: 1.5,
                        }}
                    >
                        <IconButton onClick={() => navigate(-1)} sx={{color: 'text.secondary'}}>
                            <ArrowBackRounded />
                        </IconButton>
                        <Box sx={{flex: 1}}>
                            <Typography
                                variant='h4'
                                sx={{
                                    fontWeight: 700,
                                    fontSize: {xs: '1.35rem', md: '1.75rem'},
                                    letterSpacing: '-0.02em',
                                }}
                            >
                                Floor Maps
                            </Typography>
                        </Box>
                        <IconButton onClick={toggleDrawer} sx={{display: {xs: 'none', md: 'inline-flex'}, color: 'text.secondary'}}>
                            <MenuOutlined />
                        </IconButton>
                    </Box>

                    {/* Description */}
                    <Typography variant='body1' sx={{mb: 2, color: 'rgba(255, 255, 255, 0.25)'}}>
                        Pick a floor and manage it&apos;s tables.
                    </Typography>

                    <Divider sx={{mb: 2, borderColor: 'rgba(255, 255, 255, 0.08)'}} />

                    <Box sx={{display: 'flex', justifyContent: 'flex-end', mb: 0}}>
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

                    {/* Mobile-only hint */}
                    {isMobile && (
                        <Box
                            sx={{
                                mt: 2,
                                px: 2,
                                py: 1.5,
                                borderRadius: 2,
                                backgroundColor: 'rgba(91, 140, 255, 0.06)',
                                border: '1px solid',
                                borderColor: 'rgba(91, 140, 255, 0.12)',
                            }}
                        >
                            <Typography
                                variant='body2'
                                sx={{
                                    color: 'text.secondary',
                                    fontSize: '13px',
                                    lineHeight: '20px',
                                    textAlign: 'center',
                                }}
                            >
                                Switch to a desktop browser to open and edit floor maps in the interactive editor.
                            </Typography>
                        </Box>
                    )}
                </Container>
            </Box>

            {/* Loading spinner — centered in remaining space */}
            {isLoading ? (
                <Box sx={{display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1}}>
                    <CircularProgress size={40} sx={{color: 'primary.main'}} />
                </Box>
            ) : !hasFloorMaps ? (
                /* Empty state — centered in remaining space */
                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flex: 1,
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
            ) : (
                /* Scrollable content */
                <Box sx={{flex: 1, overflowY: 'auto', pb: {xs: [MOBILE_NAV_LIFT_FALLBACK, MOBILE_NAV_LIFT], md: 0}}}>
                    <Container maxWidth='lg' sx={{pt: 2.5, pb: {xs: 2, md: 3}}}>
                        {isMobile ? (
                            /* Mobile card list */
                            <Stack spacing={1.5}>
                                {floorMaps.map((floorMap) => (
                                    <MobileFloorMapCard
                                        key={floorMap.id}
                                        floorMap={floorMap}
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
                                onRename={openEdit}
                                onSetActive={handleSetActive}
                                onDelete={openDelete}
                            />
                        )}
                    </Container>
                </Box>
            )}

            {/* ── Dialogs ── */}
            <CreateFloorMapDialog
                open={isCreateOpen}
                onClose={closeCreate}
                onSubmit={handleCreate}
                isSubmitting={isCreating}
                submitError={createError}
            />

            <CreateFloorMapDialog
                open={isEditOpen}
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
                    isMenuActive={drawerOpen}
                    onChange={(newValue) => {
                        if (newValue === 'menu') {
                            toggleDrawer();
                        } else {
                            closeDrawer();

                            if (newValue === 'overview') {
                                setNavSection(newValue);
                                navigate('/dashboard');
                            } else if (newValue === 'events') {
                                setNavSection(newValue);
                                navigate('/operations/events');
                            } else if (newValue === 'reservations') {
                                setNavSection(newValue);
                                navigate('/operations/reservations');
                            }
                        }
                    }}
                />
            )}
        </Box>
    );
}

export default FloorMapsPage;
