import React from 'react';
import {Box, TextField, Typography} from '@mui/material';

import type {AnalyticsEventOption, AnalyticsFilters, AnalyticsPresetKey} from '@modules/analytics/types';

interface AnalyticsFilterBarProps {
    filters: AnalyticsFilters;
    eventOptions: AnalyticsEventOption[];
    rangeError: string | null;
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

function AnalyticsFilterBar({
    filters,
    eventOptions,
    rangeError,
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
                    gap: 1.5,
                    alignItems: {xs: 'stretch', sm: 'center'},
                }}
            >
                <TextField
                    select
                    label='Date range'
                    value={filters.preset}
                    onChange={(event) => onPresetChange(event.target.value as AnalyticsPresetKey)}
                    slotProps={{select: {native: true}}}
                    sx={{minWidth: {xs: 0, sm: 170}, flex: {xs: 1, sm: '0 1 170px'}}}
                >
                    {PRESET_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                </TextField>

                <TextField
                    select
                    label='Event'
                    value={filters.eventId}
                    onChange={(event) => onEventChange(event.target.value)}
                    slotProps={{select: {native: true}}}
                    sx={{minWidth: {xs: 0, sm: 200}, flex: {xs: 1, sm: '1 1 220px'}}}
                >
                    <option value='all'>All Events</option>
                    {eventOptions.map((option) => (
                        <option key={option.id} value={option.id}>{option.name}</option>
                    ))}
                </TextField>

                {filters.preset === 'custom' && (
                    <>
                        <TextField
                            type='date'
                            label='Start date'
                            value={filters.customStart}
                            onChange={(event) => onCustomStartChange(event.target.value)}
                            slotProps={{
                                inputLabel: {shrink: true},
                                htmlInput: {'data-testid': 'analytics-custom-start'},
                            }}
                            sx={{minWidth: {xs: 0, sm: 160}, flex: {xs: 1, sm: '0 1 160px'}}}
                        />
                        <TextField
                            type='date'
                            label='End date'
                            value={filters.customEnd}
                            onChange={(event) => onCustomEndChange(event.target.value)}
                            slotProps={{
                                inputLabel: {shrink: true},
                                htmlInput: {'data-testid': 'analytics-custom-end'},
                            }}
                            sx={{minWidth: {xs: 0, sm: 160}, flex: {xs: 1, sm: '0 1 160px'}}}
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
