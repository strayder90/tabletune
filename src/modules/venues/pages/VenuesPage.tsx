import {Box, Container, Grid, LinearProgress} from '@mui/material';
import {useCallback, useMemo, useState} from 'react';
import CreateVenueDialog from '@modules/venues/components/CreateVenueDialog';
import VenuesHeader from '@modules/venues/components/VenuesHeader';
import VenuesTable from '@modules/venues/components/VenuesTable';
import VenueCard from '@modules/venues/components/VenueCard';
import VenuesEmptyState from '@modules/venues/components/VenuesEmptyState';
import VenuesLoadingState from '@modules/venues/components/VenuesLoadingState';
import VenuesErrorState from '@modules/venues/components/VenuesErrorState';
import {useVenuesQuery} from '@modules/venues/hooks/useVenuesQuery';
import {useSelectVenue} from '@modules/venues/hooks/useSelectVenue';
import {useCreateVenue, useUpdateVenue, useDeleteVenue} from '@/hooks/venues.hooks';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {selectHasVenues} from '@redux/venue/venueSelectors';
import type {CreateVenueFormValues} from '@modules/venues/forms/createVenueSchema';
import type {CreateVenueInput, UpdateVenueInput, Venue, VenueType} from '@/types/firestore';

function VenuesPage() {
    const {venues, isLoading, isFetching, error, refetch} = useVenuesQuery();
    const selectVenue = useSelectVenue();
    const user = useAppSelector(selectUser);
    const hasVenues = useAppSelector(selectHasVenues);
    const createVenue = useCreateVenue();
    const updateVenue = useUpdateVenue();
    const deleteVenue = useDeleteVenue();

    const isTableBusy = (createVenue.isPending || updateVenue.isPending || deleteVenue.isPending) || (isFetching && !!venues);

    // Sort venues A-Z by name (case-insensitive, locale-aware)
    const sortedVenues = useMemo(() => {
        if (!venues) return venues;

        return [...venues].sort((a, b) => a.name.localeCompare(b.name, undefined, {sensitivity: 'base'}));
    }, [venues]);

    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingVenue, setEditingVenue] = useState<Venue | undefined>(undefined);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const isEditMode = editingVenue !== undefined;

    const openCreateDialog = useCallback(() => {
        setEditingVenue(undefined);
        setDialogOpen(true);
        setSubmitError(null);
    }, []);

    const openEditDialog = useCallback((venue: Venue) => {
        setEditingVenue(venue);
        setDialogOpen(true);
        setSubmitError(null);
    }, []);

    const handleCloseDialog = useCallback(() => {
        setDialogOpen(false);
        setEditingVenue(undefined);
        setSubmitError(null);
    }, []);

    const handleCreateVenue = useCallback(
        (values: CreateVenueFormValues) => {
            if (!user?.uid) {
                setSubmitError('You must be signed in to create a venue.');

                return;
            }

            const input: CreateVenueInput = {
                ownerId: user.uid,
                organizationId: user.uid,
                name: values.name,
                type: values.type as VenueType,
                address: values.address,
                active: values.active,
            };

            createVenue.mutate(input, {
                onSuccess: () => {
                    handleCloseDialog();
                },
                onError: (err) => {
                    setSubmitError(err.message);
                },
            });
        },
        [user, createVenue, handleCloseDialog]
    );

    const handleUpdateVenue = useCallback(
        (values: CreateVenueFormValues) => {
            if (!editingVenue) return;

            const input: UpdateVenueInput = {
                name: values.name,
                type: values.type as VenueType,
                address: values.address,
                active: values.active,
            };

            updateVenue.mutate(
                {venueId: editingVenue.id, data: input},
                {
                    onSuccess: () => {
                        handleCloseDialog();
                    },
                    onError: (err) => {
                        setSubmitError(err.message);
                    },
                }
            );
        },
        [editingVenue, updateVenue, handleCloseDialog]
    );

    const handleDeleteVenue = useCallback(() => {
        if (!editingVenue) return;

        deleteVenue.mutate(editingVenue.id, {
            onSuccess: () => {
                handleCloseDialog();
            },
            onError: (err) => {
                setSubmitError(err.message);
            },
        });
    }, [editingVenue, deleteVenue, handleCloseDialog]);

    const handleRetry = useCallback(() => {
        refetch();
    }, [refetch]);

    const dialogSubmitHandler = isEditMode ? handleUpdateVenue : handleCreateVenue;

    if (isLoading) {
        return <VenuesLoadingState count={3} isEmpty={!hasVenues} />;
    }

    // Error state
    if (error) {
        return (
            <Box sx={{p: {xs: 2, md: 3}}}>
                <VenuesErrorState error={error} onRetry={handleRetry} />
            </Box>
        );
    }

    // Empty state
    if (!sortedVenues || sortedVenues.length === 0) {
        return (
            <>
                <VenuesEmptyState onCreateClick={openCreateDialog} />
                <CreateVenueDialog
                    open={dialogOpen}
                    onClose={handleCloseDialog}
                    onSubmit={dialogSubmitHandler}
                    isSubmitting={createVenue.isPending}
                    submitError={submitError}
                />
            </>
        );
    }

    // Render: Desktop table + Mobile cards
    return (
        <Box
            sx={{
                minHeight: '100vh',
                background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
            }}
        >
            <Container maxWidth='lg' sx={{py: {xs: 3, md: 4}}}>
                <VenuesHeader onCreateClick={openCreateDialog} venueCount={sortedVenues.length} />

                {isTableBusy ? (
                    <LinearProgress sx={{borderRadius: 1}} />
                ) : (
                    <>
                        {/* Desktop/Tablet: Table */}
                        <Box sx={{display: {xs: 'none', md: 'block'}}}>
                            <VenuesTable
                                venues={sortedVenues}
                                onVenueClick={selectVenue}
                                isLoading={false}
                                error={null}
                                selectedVenueId={editingVenue?.id}
                                onEditVenue={openEditDialog}
                            />
                        </Box>

                        {/* Mobile: Card Grid */}
                        <Grid container spacing={2} sx={{display: {xs: 'flex', md: 'none'}}}>
                            {sortedVenues.map(venue => (
                                <Grid key={venue.id} size={{xs: 12}}>
                                    <VenueCard
                                        venue={venue}
                                        onSelectClick={selectVenue}
                                        isSelecting={false}
                                        onEditVenue={openEditDialog}
                                    />
                                </Grid>
                            ))}
                        </Grid>
                    </>
                )}
            </Container>

            <CreateVenueDialog
                key={isEditMode ? editingVenue.id : 'create'}
                open={dialogOpen}
                onClose={handleCloseDialog}
                onSubmit={dialogSubmitHandler}
                isSubmitting={createVenue.isPending || updateVenue.isPending}
                submitError={submitError}
                venue={isEditMode ? editingVenue : undefined}
                onDelete={isEditMode ? handleDeleteVenue : undefined}
                isDeleting={deleteVenue.isPending}
            />
        </Box>
    );
}

export default VenuesPage;
