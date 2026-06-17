import React from 'react';
import {
    Alert,
    Box,
    Button,
    Snackbar,
    Stack,
    Typography,
} from '@mui/material';
import {ArrowBackRounded, AddRounded} from '@mui/icons-material';
import {useNavigate} from 'react-router-dom';

import {useVenueSettings} from '@modules/venueSettings/hooks/useVenueSettings';
import FloorMapsTable from '@modules/venueSettings/components/FloorMapsTable';
import MobileFloorMapCard from '@modules/venueSettings/components/MobileFloorMapCard';
import CreateFloorMapDialog from '@modules/venueSettings/components/CreateFloorMapDialog';
import RenameFloorMapDialog from '@modules/venueSettings/components/RenameFloorMapDialog';
import DeleteFloorMapDialog from '@modules/venueSettings/components/DeleteFloorMapDialog';
import {
    pageContainerSx,
    contentCardSx,
    sectionHeaderSx,
    backButtonSx,
} from '@modules/venueSettings/styles/VenueSettings.styles';

function VenueSettings(): React.JSX.Element {
    const navigate = useNavigate();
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
        openCreate,
        closeCreate,
        openRename,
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
        setActiveError,
        clearSetActiveError,
    } = useVenueSettings();

    const {data: floorMaps, isLoading, isError, error} = floorMapsQuery;

    return (
        <Box
            sx={(theme) => ({
                ...pageContainerSx,
                background: theme.palette.gradientDark,
            })}
        >
            <Box sx={contentCardSx}>
                <Stack spacing={3}>
                    {/* ── Back + Header ── */}
                    <Stack spacing={2}>
                        <Button
                            variant='outlined'
                            startIcon={<ArrowBackRounded />}
                            onClick={() => navigate('/dashboard')}
                            sx={backButtonSx}
                        >
                            Back to Dashboard
                        </Button>
                        <Typography variant='h4' sx={{color: 'text.primary', fontWeight: 700}}>
                            Venue Settings
                        </Typography>
                    </Stack>

                    {/* ── Floor Maps Section ── */}
                    <Stack spacing={2}>
                        <Box sx={sectionHeaderSx}>
                            <Typography variant='h6' sx={{color: 'text.primary', fontWeight: 600}}>
                                Floor Maps
                            </Typography>
                            <Button
                                variant='contained'
                                startIcon={<AddRounded />}
                                onClick={openCreate}
                                size='small'
                            >
                                New Floor Map
                            </Button>
                        </Box>

                        {/* ── Desktop Table ── */}
                        <Box sx={{display: {xs: 'none', sm: 'block'}}}>
                            <FloorMapsTable
                                floorMaps={floorMaps ?? []}
                                isLoading={isLoading}
                                isError={isError}
                                error={error}
                                onRefetch={handleRetry}
                                onCreateNew={openCreate}
                                onOpenEditor={handleOpenEditor}
                                onRename={openRename}
                                onSetActive={handleSetActive}
                                onDelete={openDelete}
                            />
                        </Box>

                        {/* ── Mobile Cards ── */}
                        <Stack
                            spacing={1}
                            sx={{display: {xs: 'flex', sm: 'none'}}}
                        >
                            {isLoading ? (
                                <>
                                    {Array.from({length: 3}).map((_, index) => (
                                        <Box
                                            key={index}
                                            sx={{
                                                bgcolor: 'backgroundSurface',
                                                border: '1px solid',
                                                borderColor: 'borderPrimary',
                                                borderRadius: 2,
                                                height: 120,
                                            }}
                                        >
                                            <Box sx={{p: 2}}>
                                                <Box sx={{display: 'flex', gap: 1, mb: 1}}>
                                                    <Box sx={{bgcolor: 'action.hover', borderRadius: 1, height: 16, width: '60%'}} />
                                                    <Box sx={{bgcolor: 'action.hover', borderRadius: 1, height: 16, width: 60, ml: 'auto'}} />
                                                </Box>
                                                <Box sx={{bgcolor: 'action.hover', borderRadius: 1, height: 14, width: '80%', mb: 0.5}} />
                                                <Box sx={{bgcolor: 'action.hover', borderRadius: 1, height: 12, width: '40%'}} />
                                            </Box>
                                        </Box>
                                    ))}
                                </>
                            ) : isError ? (
                                <Alert
                                    severity='error'
                                    action={
                                        <Button color='inherit' size='small' onClick={handleRetry}>
                                            Retry
                                        </Button>
                                    }
                                    sx={{borderRadius: 2}}
                                >
                                    {error?.message || 'Failed to load floor maps'}
                                </Alert>
                            ) : !floorMaps || floorMaps.length === 0 ? (
                                <Box sx={{textAlign: 'center', py: 6}}>
                                    <Typography variant='h6' sx={{color: 'text.secondary', mb: 0.5}}>
                                        No floor maps yet
                                    </Typography>
                                    <Typography variant='body2' sx={{color: 'text.disabled', mb: 2}}>
                                        Create your first floor map to start managing tables
                                    </Typography>
                                    <Button variant='contained' onClick={openCreate}>
                                        New Floor Map
                                    </Button>
                                </Box>
                            ) : (
                                floorMaps.map((map) => (
                                    <MobileFloorMapCard
                                        key={map.id}
                                        floorMap={map}
                                        onOpenEditor={handleOpenEditor}
                                        onRename={openRename}
                                        onSetActive={handleSetActive}
                                        onDelete={openDelete}
                                    />
                                ))
                            )}
                        </Stack>
                    </Stack>
                </Stack>
            </Box>

            {/* ── Dialogs ── */}
            <CreateFloorMapDialog
                open={isCreateOpen}
                onClose={closeCreate}
                onSubmit={handleCreate}
                isSubmitting={isCreating}
                submitError={createError}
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
        </Box>
    );
}

export default VenueSettings;
