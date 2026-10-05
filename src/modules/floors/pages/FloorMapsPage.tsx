import React, {useCallback, useEffect, useState} from 'react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    Snackbar,
    Stack,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {Add, InfoOutlined, MapOutlined} from '@mui/icons-material';

import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import ErrorState from '@modules/app/components/ErrorState';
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
import Can from '@modules/authorization/components/Can';
import {PermissionAction} from '@/utils/permission';
import type {FloorMap} from '@/types/firestore';
import type {CreateFloorMapFormValues} from '@modules/floors/types';

function FloorMapsPage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const [navSection, setNavSection] = useState<MobileSection>('overview');
    const [drawerOpen, setDrawerOpen] = useState(false);
    const closeDrawer = useCallback(() => setDrawerOpen(false), []);
    const toggleDrawer = useCallback(() => setDrawerOpen((prev) => !prev), []);

    // ── URL-derived dialog state ──
    const {floorMapId} = useParams<{floorMapId?: string}>();
    const location = useLocation();

    const isAddMode = location.pathname.endsWith('/add');
    const isEditMode = Boolean(floorMapId) && !isAddMode;

    const {
        floorMapsQuery,
        renameTarget,
        deleteTarget,
        deleteUsage,
        isCreating,
        isRenaming,
        isDeleting,
        createError,
        renameError,
        deleteError,
        setActiveError,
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
        isUpdating,
        updateError,
        handleUpdate,
        venuesError,
    } = useFloorMaps();

    const {data: floorMaps, isLoading, error} = floorMapsQuery;

    const editingFloorMap = isEditMode
        ? floorMaps?.find(m => m.id === floorMapId) ?? null
        : null;

    // ── Guard: redirect if floorMapId doesn't exist ──
    useEffect(() => {
        if (isEditMode && !isLoading && floorMaps && !editingFloorMap) {
            navigate('/floor-maps', {replace: true});
        }
    }, [isEditMode, isLoading, floorMaps, editingFloorMap, navigate]);

    const hasFloorMaps = floorMaps && floorMaps.length > 0;

    // ── URL-based navigation callbacks ──
    const handleOpenCreate = useCallback(() => navigate('/floor-maps/add'), [navigate]);
    const handleEditFloorMap = useCallback((m: FloorMap) => navigate(`/floor-maps/${m.id}/edit`), [navigate]);
    const handleClose = useCallback(() => navigate('/floor-maps'), [navigate]);

    const handleCreateSubmit = useCallback((data: CreateFloorMapFormValues) => {
        handleCreate(data, () => navigate('/floor-maps'));
    }, [handleCreate, navigate]);

    const handleEditSubmit = useCallback((data: CreateFloorMapFormValues) => {
        if (editingFloorMap) {
            handleUpdate(editingFloorMap.id, data, () => navigate('/floor-maps'));
        }
    }, [handleUpdate, editingFloorMap, navigate]);

    // ── Error state ──
    //
    // `venuesError` is a denied/timed-out VENUE read: the org-scoped floor map
    // query is disabled while the org is unknown, so it produces no error of its
    // own. It is NOT an empty floor map list — rendering the empty state here
    // offered an "Add Floor" CTA, i.e. a write into a tenant we could not read,
    // with no retry. Same retryable `ErrorState` the read failure already used.
    if (error || venuesError) {
        return (
            <Box sx={{display: 'flex', flexDirection: 'column', minHeight: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']}}}>
                <ErrorState
                    title={venuesError ? 'Unable to Load Venues' : 'Unable to Load Floor Maps'}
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

    // ── Loading state: header + divider + spinner, nothing else ──
    if (isLoading) {
        return (
            <PageShell>
                <PageHeader
                    title='Floor Maps'
                    helper="Pick a floor and manage it's tables."
                    onBack={() => navigate(-1)}
                    onToggleDrawer={toggleDrawer}
                />
                <LoadingSpinner />
            </PageShell>
        );
    }

    return (
        <PageShell>
            <PageHeader
                title='Floor Maps'
                helper="Pick a floor and manage it's tables."
                onBack={() => navigate(-1)}
                onToggleDrawer={toggleDrawer}
                tools={(
                    <>
                    <Box sx={{display: 'flex', justifyContent: 'flex-end', mb: 0}}>
                        {/* Hidden, not disabled: a read-only role is not offered an
                            action it may not perform. */}
                        <Can resource='floors' action={PermissionAction.CREATE}>
                            <Button
                                variant='contained'
                                size='medium'
                                startIcon={<Add />}
                                onClick={handleOpenCreate}
                                sx={{
                                    whiteSpace: 'nowrap',
                                    fontWeight: 600,
                                    borderRadius: 1.5,
                                    height: {xs: 40, md: 'auto'},
                                    ml: 'auto',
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
                        </Can>
                    </Box>

                    {/* Mobile-only hint */}
                    {isMobile && (
                        <Alert
                            severity='info'
                            icon={<InfoOutlined />}
                            sx={(theme) => ({
                                mt: 2,
                                borderRadius: 2,
                                backgroundColor: theme.palette.backgroundInput,
                                border: `1px solid ${theme.palette.borderPrimary}`,
                                borderLeft: `4px solid ${theme.palette.primary.main}`,
                                '& .MuiAlert-message': {
                                    color: theme.palette.text.primary,
                                },
                                '& .MuiAlert-icon': {
                                    color: theme.palette.primary.main,
                                },
                                '& .MuiAlertTitle-root': {
                                    color: theme.palette.text.primary,
                                    fontWeight: 600,
                                },
                            })}
                        >
                            <AlertTitle>Desktop Editor</AlertTitle>
                            <Typography variant='body2' sx={{color: 'textMuted'}}>
                                Switch to a desktop to edit floor tables.
                            </Typography>
                        </Alert>
                    )}
                    </>
                )}
            />

            {/* Loading spinner — centered in remaining space */}
            {!hasFloorMaps ? (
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
                        Create a floor to get started.
                    </Typography>
                </Box>
            ) : (
                /* Scrollable content */
                <PageScrollArea containerSx={{pt: {xs: 2, md: 2.5}}}>
                        {isMobile ? (
                            /* Mobile card list */
                            <Stack spacing={1.5}>
                                {floorMaps.map((floorMap) => (
                                    <MobileFloorMapCard
                                        key={floorMap.id}
                                        floorMap={floorMap}
                                        onRename={handleEditFloorMap}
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
                                onCreateNew={handleOpenCreate}
                                onRename={handleEditFloorMap}
                                onSetActive={handleSetActive}
                                onDelete={openDelete}
                            />
                        )}
                </PageScrollArea>
            )}

            {/* ── Dialogs ── */}
            <CreateFloorMapDialog
                open={isAddMode}
                onClose={handleClose}
                onSubmit={handleCreateSubmit}
                isSubmitting={isCreating}
                submitError={createError}
            />

            <CreateFloorMapDialog
                open={isEditMode}
                floorMap={editingFloorMap}
                onClose={handleClose}
                onSubmit={handleEditSubmit}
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
                usageEvents={deleteUsage ?? undefined}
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
        </PageShell>
    );
}

export default FloorMapsPage;
