import React from 'react';
import {Box, TextField, Typography} from '@mui/material';
import type {Theme} from '@mui/material';

import type {AnalyticsEventOption, AnalyticsFilters, AnalyticsPresetKey, AnalyticsVenueScope} from '@modules/analytics/types';

interface AnalyticsFilterBarProps {
    venueOptions: AnalyticsVenueScope[];
    filters: AnalyticsFilters;
    eventOptions: AnalyticsEventOption[];
    rangeError: string | null;
    onVenueChange: (venueId: string) => void;
    onPresetChange: (preset: AnalyticsPresetKey) => void;
    onEventChange: (eventId: string) => void;
    onCustomStartChange: (value: string) => void;
    onCustomEndChange: (value: string) => void;
}

const PRESET_OPTIONS: ReadonlyArray<{value: AnalyticsPresetKey; label: string}> = [
    {value: 'thisWeek', label: 'This week'},
    {value: 'lastWeek', label: 'Last week'},
    {value: 'thisMonth', label: 'This month'},
    {value: 'lastMonth', label: 'Last month'},
    {value: 'custom', label: 'Custom range'},
];

/** Shared compact input surface, aligned with the operations/reservations filter controls. */
function analyticsFilterFieldSx(theme: Theme) {
    return {
        height: {xs: '44px', md: '42px'},
        borderRadius: '14px',
        backgroundColor: theme.palette.backgroundInput,
        '& .MuiOutlinedInput-root': {
            height: {xs: '44px', md: '42px'},
            borderRadius: '14px',
            backgroundColor: theme.palette.backgroundInput,
        },
        '& .MuiOutlinedInput-notchedOutline': {
            borderColor: theme.palette.borderPrimary,
            borderRadius: '14px',
        },
        '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: theme.palette.borderLight,
        },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: theme.palette.borderFocus,
        },
        '& .MuiInputBase-input, & .MuiSelect-select': {
            color: theme.palette.text.primary,
            fontSize: '14px',
        },
    };
}

function AnalyticsFilterBar({
    venueOptions,
    filters,
    eventOptions,
    rangeError,
    onVenueChange,
    onPresetChange,
    onEventChange,
    onCustomStartChange,
    onCustomEndChange,
}: AnalyticsFilterBarProps): React.JSX.Element {
    return (
        <Box data-testid='analytics-filter-bar' sx={{width: '100%', minWidth: 0}}>
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: {xs: 'column', sm: 'row'},
                    alignItems: {xs: 'stretch', sm: 'center'},
                    gap: 2,
                    mb: 2,
                    flexWrap: {xs: 'nowrap', sm: 'wrap'},
                    minWidth: 0,
                }}
            >
                <TextField
                    select
                    size='small'
                    label='Venue'
                    value={filters.venueId}
                    onChange={(event) => onVenueChange(event.target.value)}
                    slotProps={{select: {native: true, inputProps: {'data-testid': 'analytics-venue-filter'}}}}
                    sx={(theme) => ({
                        ...analyticsFilterFieldSx(theme),
                        minWidth: 0,
                        flex: {xs: '1 1 auto', sm: '1 1 140px'},
                    })}
                >
                    {venueOptions.map((venue) => (
                        <option key={venue.id} value={venue.id}>{venue.name}</option>
                    ))}
                </TextField>

                <TextField
                    select
                    size='small'
                    label='Date range'
                    value={filters.preset}
                    onChange={(event) => onPresetChange(event.target.value as AnalyticsPresetKey)}
                    slotProps={{select: {native: true}}}
                    sx={(theme) => ({
                        ...analyticsFilterFieldSx(theme),
                        minWidth: 0,
                        flex: {xs: '1 1 auto', sm: '1 1 140px'},
                    })}
                >
                    {PRESET_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                </TextField>

                <TextField
                    select
                    size='small'
                    label='Event'
                    value={filters.eventId}
                    onChange={(event) => onEventChange(event.target.value)}
                    slotProps={{select: {native: true}}}
                    sx={(theme) => ({
                        ...analyticsFilterFieldSx(theme),
                        minWidth: 0,
                        flex: {xs: '1 1 auto', sm: '1 1 140px'},
                    })}
                >
                    <option value='all'>All Events</option>
                    {eventOptions.map((option) => (
                        <option key={option.id} value={option.id}>{option.name}</option>
                    ))}
                </TextField>

                {filters.preset === 'custom' && (
                    <>
                        <TextField
                            size='small'
                            type='date'
                            label='Start date'
                            value={filters.customStart}
                            onChange={(event) => onCustomStartChange(event.target.value)}
                            slotProps={{
                                inputLabel: {shrink: true},
                                htmlInput: {'data-testid': 'analytics-custom-start'},
                            }}
                            sx={(theme) => ({
                                ...analyticsFilterFieldSx(theme),
                                minWidth: 0,
                                flex: {xs: '1 1 auto', sm: '1 1 140px'},
                            })}
                        />
                        <TextField
                            size='small'
                            type='date'
                            label='End date'
                            value={filters.customEnd}
                            onChange={(event) => onCustomEndChange(event.target.value)}
                            slotProps={{
                                inputLabel: {shrink: true},
                                htmlInput: {'data-testid': 'analytics-custom-end'},
                            }}
                            sx={(theme) => ({
                                ...analyticsFilterFieldSx(theme),
                                minWidth: 0,
                                flex: {xs: '1 1 auto', sm: '1 1 140px'},
                            })}
                        />
                    </>
                )}
            </Box>

            {rangeError && (
                <Typography
                    data-testid='analytics-range-error'
                    variant='body2'
                    role='alert'
                    sx={{color: 'error.main', mt: 1}}
                >
                    {rangeError}
                </Typography>
            )}
        </Box>
    );
}

export default AnalyticsFilterBar;
