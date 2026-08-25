import {useCallback, useMemo} from 'react';
import {Box, Grid, LinearProgress} from '@mui/material';

import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import CreateVenueDialog from '@modules/venues/components/CreateVenueDialog';
import VenuesHeader from '@modules/venues/components/VenuesHeader';
import VenuesTable from '@modules/venues/components/VenuesTable';
import VenueCard from '@modules/venues/components/VenueCard';
import VenuesErrorState from '@modules/venues/components/VenuesErrorState';
import {useVenuesQuery} from '@modules/venues/hooks/useVenuesQuery';
import {useSelectVenue} from '@modules/venues/hooks/useSelectVenue';
import {useVenueCrudDialogs} from '@modules/venues/hooks/useVenueCrudDialogs';
import {useEnsureOwnerDoc} from '@modules/venues/hooks/useEnsureOwnerDoc';

function VenuesPage() {
    const {venues, isLoading, isFetching, error, refetch} = useVenuesQuery();
    const selectVenue = useSelectVenue();

    const venueDialogs = useVenueCrudDialogs();
    const {
        openCreateDialog,
        openEditDialog,
        dialogOpen,
        editingVenue,
        submitError,
        isEditMode,
        isSubmittingVenue,
        isDeletingVenue,
        handleCloseDialog,
        handleSubmitVenue,
        handleDeleteVenue,
    } = venueDialogs;

    const isTableBusy = isSubmittingVenue || isDeletingVenue || (isFetching && !!venues);

    // Sort venues A-Z by name (case-insensitive, locale-aware)
    const sortedVenues = useMemo(() => {
        if (!venues) return [];

        return [...venues].sort((a, b) => a.name.localeCompare(b.name, undefined, {sensitivity: 'base'}));
    }, [venues]);

    useEnsureOwnerDoc(sortedVenues);

    const handleRetry = useCallback(() => {
        refetch();
    }, [refetch]);

    // Loading state — show header + spinner
    if (isLoading) {
        return (
            <PageShell>
                <PageHeader
                    title='Venues'
                    helper='Select one to manage.'
                />
                <LoadingSpinner />
            </PageShell>
        );
    }

    // Error state
    if (error) {
        return (
            <Box sx={{p: {xs: 2, md: 3}}}>
                <VenuesErrorState error={error} onRetry={handleRetry} />
            </Box>
        );
    }

    // Render: Desktop table + Mobile cards
    return (
        <PageShell>
            <VenuesHeader onCreateClick={openCreateDialog} venueCount={sortedVenues.length} />
            {/* Scrollable content — no bottom nav on /venues, so no MOBILE_NAV_LIFT reserve */}
            <PageScrollArea withNavReserve={false} containerSx={{pb: {xs: 3, md: 4}}}>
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
                </PageScrollArea>

            <CreateVenueDialog
                key={editingVenue?.id ?? 'create'}
                open={dialogOpen}
                onClose={handleCloseDialog}
                onSubmit={handleSubmitVenue}
                isSubmitting={isSubmittingVenue}
                submitError={submitError}
                venue={isEditMode ? editingVenue : undefined}
                onDelete={isEditMode ? handleDeleteVenue : undefined}
                isDeleting={isDeletingVenue}
            />
        </PageShell>
    );
}

export default VenuesPage;
