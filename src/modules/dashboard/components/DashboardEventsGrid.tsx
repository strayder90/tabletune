import React from 'react';
import {Paper, Skeleton, Stack, Typography} from '@mui/material';

import UpcomingEventCard from '@modules/dashboard/components/UpcomingEventCard';
import type {DashboardEvent} from '@modules/dashboard/types';
import {themePalette as dashboardPalette} from '@utils/mui';

interface DashboardEventsGridProps {
    events: DashboardEvent[];
    isLoading: boolean;
    // eslint-disable-next-line no-unused-vars
    onSelectEvent(eventIdentifier: string): void;
}

function DashboardEventsGrid({events, isLoading, onSelectEvent}: DashboardEventsGridProps): React.JSX.Element {
    if (isLoading) {
        return <DashboardEventsGridSkeleton/>;
    }

    if (!events.length) {
        return (
            <Paper
                elevation={0}
                sx={{
                    p: 3,
                    borderRadius: 3,
                    border: `1px dashed ${dashboardPalette.borderLight}`,
                    backgroundColor: dashboardPalette.backgroundSurface,
                }}
            >
                <Stack spacing={0.5}>
                    <Typography variant='h6' sx={{color: dashboardPalette.textPrimary}}>
                        No events scheduled
                    </Typography>
                    <Typography variant='body2' sx={{color: dashboardPalette.textSecondary}}>
                        Add a new event to begin reservations and floor operations.
                    </Typography>
                </Stack>
            </Paper>
        );
    }

    return (
        <Stack
            sx={{
                display: 'grid',
                gridTemplateColumns: {
                    xs: '1fr',
                    md: 'repeat(2, minmax(0, 1fr))',
                },
                gap: 2,
            }}
        >
            {events.map((event) => (
                <UpcomingEventCard key={event.id} event={event} onSelect={onSelectEvent}/>
            ))}
        </Stack>
    );
}

function DashboardEventsGridSkeleton(): React.JSX.Element {
    return (
        <Stack
            sx={{
                display: 'grid',
                gridTemplateColumns: {
                    xs: '1fr',
                    md: 'repeat(2, minmax(0, 1fr))',
                },
                gap: 2,
            }}
        >
            {[1, 2, 3, 4].map((item) => (
                <Paper
                    key={item}
                    elevation={0}
                    sx={{
                        p: 2,
                        borderRadius: 3,
                        border: `1px solid ${dashboardPalette.borderPrimary}`,
                        backgroundColor: dashboardPalette.backgroundSurface,
                    }}
                >
                    <Stack spacing={1.2}>
                        <Skeleton variant='text' height={34} sx={{bgcolor: dashboardPalette.backgroundSurfaceLight}}/>
                        <Skeleton variant='text' height={26} sx={{bgcolor: dashboardPalette.backgroundSurfaceLight}}/>
                        <Skeleton variant='rounded' height={86} sx={{bgcolor: dashboardPalette.backgroundSurfaceLight}}/>
                        <Skeleton variant='rounded' height={30} sx={{bgcolor: dashboardPalette.backgroundSurfaceLight}}/>
                    </Stack>
                </Paper>
            ))}
        </Stack>
    );
}

export default DashboardEventsGrid;
