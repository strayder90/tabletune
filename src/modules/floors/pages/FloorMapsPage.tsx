import React, {useCallback, useEffect, useState} from 'react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import {
    AlertTitle,
    Box,
    Button,
    LinearProgress,
    Snackbar,
    Stack,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {Add, MapOutlined} from '@mui/icons-material';

import AppBanner from '@modules/app/components/AppBanner';
import {useCloseRouteDialog} from '@modules/app/components/RouteHistoryProvider';
import PageInfoBanner from '@modules/app/components/PageInfoBanner';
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
import {MOBILE_NAV_LIFT} from '@utils/layout/constants';
import {PermissionAction} from '@/utils/permission';
import type {FloorMap} from '@/types/firestore';
import type {CreateFloorMapFormValues} from '@modules/floors/types';

/** Keeps messages above the bottom navigation on phones. */
const snackbarSx = {bottom: {xs: MOBILE_NAV_LIFT, sm: 24}};

function FloorMapsPage(): React.JSX.Element {
    const closeRouteDialog = useCloseRouteDialog('/floor-maps');
    const navigate = useNavigate();
    const theme = useTheme();
    // Cards until the table has room for all its columns, the actions included.
    const isMobile = useMediaQuery(theme.breakpoints.down(720));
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
        defaultFloorCount,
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
        handleDuplicate,
        isDuplicating,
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
    const handleClose = closeRouteDialog;

    const handleCreateSubmit = useCallback((data: CreateFloorMapFormValues) => {
        handleCreate(data, closeRouteDialog);
    }, [handleCreate, closeRouteDialog]);

    const handleEditSubmit = useCallback((data: CreateFloorMapFormValues) => {
        if (editingFloorMap) {
            handleUpdate(editingFloorMap.id, data, closeRouteDialog);
        }
    }, [handleUpdate, editingFloorMap, closeRouteDialog]);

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
                    onBack={() => navigate('/dashboard')}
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
                onBack={() => navigate('/dashboard')}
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
                        <PageInfoBanner spaced>
                            <AlertTitle>Desktop Editor</AlertTitle>
                            <Typography variant='body2' sx={{color: 'textMuted'}}>
                                Switch to a desktop to edit floor tables.
                            </Typography>
                        </PageInfoBanner>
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
                        {isDuplicating && <LinearProgress aria-label='Duplicating floor map' sx={{mb: 1}} />}
                        {isMobile ? (
                            /* Mobile card list */
                            <Stack spacing={1.5}>
                                {floorMaps.map((floorMap) => (
                                    <MobileFloorMapCard
                                        key={floorMap.id}
                                        floorMap={floorMap}
                                        onRename={handleEditFloorMap}
                                        onSetActive={handleSetActive}
                                        onDuplicate={handleDuplicate}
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
                                onDuplicate={handleDuplicate}
                                onDelete={openDelete}
                            />
                        )}
                </PageScrollArea>
            )}

            {/* ── Dialogs ── */}
            <CreateFloorMapDialog
                open={isAddMode}
                defaultFloorCount={defaultFloorCount}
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
                sx={snackbarSx}
            >
                <AppBanner
                    onClose={clearSuccessMessage}
                    severity='success'
                    sx={{width: '100%'}}
                >
                    {successMessage}
                </AppBanner>
            </Snackbar>

            {/* ── Set Active Error Snackbar ── */}
            <Snackbar
                open={Boolean(setActiveError)}
                autoHideDuration={6000}
                onClose={clearSetActiveError}
                anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
                sx={snackbarSx}
            >
                <AppBanner
                    onClose={clearSetActiveError}
                    severity='error'
                    sx={{width: '100%'}}
                >
                    {setActiveError}
                </AppBanner>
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
                    onChange={(section) => {
                        if (section === 'menu') {
                            toggleDrawer();
                        } else {
                            closeDrawer();
                            setNavSection(section);
                            navigate(section === 'overview' ? '/dashboard' : `/operations/${section}`);
                        }
                    }}
                />
            )}
        </PageShell>
    );
}

export default FloorMapsPage;
