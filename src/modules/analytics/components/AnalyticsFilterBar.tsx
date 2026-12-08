import React from 'react';
import {Alert, Box, MenuItem, TextField} from '@mui/material';
import type {Theme} from '@mui/material';
import dayjs from 'dayjs';
import {DatePicker} from '@mui/x-date-pickers/DatePicker';

import type {AnalyticsFilterBarProps, AnalyticsPresetKey} from '@modules/analytics/types';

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
        backgroundColor: theme.palette.backgroundApp,
        '& .MuiOutlinedInput-root, & .MuiPickersOutlinedInput-root': {
            height: {xs: '44px', md: '42px'},
            minHeight: {xs: '44px', md: '42px'},
            borderRadius: '14px',
            backgroundColor: theme.palette.backgroundInput,
            boxSizing: 'border-box',
        },
        '& .MuiOutlinedInput-notchedOutline, & .MuiPickersOutlinedInput-notchedOutline': {
            borderColor: theme.palette.borderPrimary,
            borderRadius: '14px',
        },
        '&:hover .MuiOutlinedInput-notchedOutline, &:hover .MuiPickersOutlinedInput-notchedOutline': {
            borderColor: theme.palette.borderLight,
        },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline, &.Mui-focused .MuiPickersOutlinedInput-notchedOutline': {
            borderColor: theme.palette.borderFocus,
        },
        '& .MuiInputBase-input, & .MuiSelect-select, & .MuiPickersInputBase-root input': {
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
    useNativeSelect = true,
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
                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: 'row',
                        gap: 2,
                        width: {xs: '100%', sm: 'auto'},
                        minWidth: 0,
                        flex: {xs: '1 1 auto', sm: '0 1 auto'},
                    }}
                >
                    <TextField
                        select
                        size='small'
                        label='Venue'
                        value={filters.venueId}
                        onChange={(event) => onVenueChange(event.target.value)}
                        slotProps={{
                            select: useNativeSelect
                                ? {native: true, inputProps: {'data-testid': 'analytics-venue-filter'}}
                                // MUI types omit data-* from HTMLAttributes; this is the visible combobox element.
                                : {
                                    native: false,
                                    SelectDisplayProps: {'data-testid': 'analytics-venue-filter'} as React.HTMLAttributes<HTMLDivElement>,
                                },
                        }}
                        sx={(theme) => ({
                            ...analyticsFilterFieldSx(theme),
                            ...(useNativeSelect ? {} : {'& .MuiSelect-icon': {color: theme.palette.text.secondary}}),
                            minWidth: 0,
                            flex: {xs: '1 1 0%', sm: '1 1 140px'},
                        })}
                    >
                        {useNativeSelect
                            ? venueOptions.map((venue) => (
                                <option key={venue.id} value={venue.id}>{venue.name}</option>
                            ))
                            : venueOptions.map((venue) => (
                                <MenuItem key={venue.id} value={venue.id}>{venue.name}</MenuItem>
                            ))}
                    </TextField>

                    <TextField
                        select
                        size='small'
                        label='Date range'
                        value={filters.preset}
                        onChange={(event) => onPresetChange(event.target.value as AnalyticsPresetKey)}
                        slotProps={{select: {native: useNativeSelect}}}
                        sx={(theme) => ({
                            ...analyticsFilterFieldSx(theme),
                            ...(useNativeSelect ? {} : {'& .MuiSelect-icon': {color: theme.palette.text.secondary}}),
                            minWidth: {xs: 0, sm: 200},
                            flex: {xs: '1 1 0%', sm: '0 0 200px'},
                        })}
                    >
                        {useNativeSelect
                            ? PRESET_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>{option.label}</option>
                            ))
                            : PRESET_OPTIONS.map((option) => (
                                <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
                            ))}
                    </TextField>
                </Box>

                <TextField
                    select
                    size='small'
                    label='Event'
                    value={filters.eventId}
                    onChange={(event) => onEventChange(event.target.value)}
                    slotProps={{select: {native: useNativeSelect}}}
                    sx={(theme) => ({
                        ...analyticsFilterFieldSx(theme),
                        ...(useNativeSelect ? {} : {'& .MuiSelect-icon': {color: theme.palette.text.secondary}}),
                        minWidth: 0,
                        // Fixed desktop width: slightly smaller than Date range and never stretches when dates are hidden.
                        flex: {xs: '1 1 auto', sm: '0 0 150px'},
                        width: {xs: '100%', sm: '150px'},
                        maxWidth: {sm: '150px'},
                    })}
                >
                    {useNativeSelect
                        ? [
                            <option key='all' value='all'>All Events</option>,
                            ...eventOptions.map((option) => (
                                <option key={option.id} value={option.id}>{option.name}</option>
                            )),
                        ]
                        : [
                            <MenuItem key='all' value='all'>All Events</MenuItem>,
                            ...eventOptions.map((option) => (
                                <MenuItem key={option.id} value={option.id}>{option.name}</MenuItem>
                            )),
                        ]}
                </TextField>

                {filters.preset === 'custom' && (
                    <Box
                        sx={{
                            display: 'flex',
                            flexDirection: 'row',
                            gap: 2,
                            width: {xs: '100%', sm: 'auto'},
                            minWidth: 0,
                            flex: {xs: '1 1 auto', sm: '0 1 auto'},
                        }}
                    >
                        <DatePicker
                            label='Start date'
                            value={filters.customStart ? dayjs(filters.customStart, 'YYYY-MM-DD') : null}
                            onChange={(newValue) => {
                                onCustomStartChange(newValue ? newValue.format('YYYY-MM-DD') : '');
                            }}
                            format='DD/MMM/YYYY'
                            closeOnSelect
                            slotProps={{
                                textField: {
                                    size: 'small',
                                    fullWidth: true,
                                    slotProps: {htmlInput: {'data-testid': 'analytics-custom-start'}} as unknown as object,
                                    sx: (theme: Theme) => ({
                                        ...analyticsFilterFieldSx(theme as Theme),
                                        minWidth: 0,
                                        flex: {xs: '1 1 0%', sm: '1 1 140px'},
                                        width: '100%',
                                        '& .MuiPickersOutlinedInput-root, & .MuiOutlinedInput-root': {
                                            cursor: 'pointer',
                                            boxSizing: 'border-box',
                                        },
                                        '& .MuiPickersInputBase-sectionsContainer': {
                                            paddingTop: 0,
                                            paddingBottom: 0,
                                        },
                                        '& .MuiPickersInputBase-root': {
                                            boxSizing: 'border-box',
                                        },
                                    }),
                                },
                                openPickerButton: {
                                    size: 'small',
                                    sx: {
                                        mr: {xs: -1, sm: -0.5},
                                        cursor: 'pointer',
                                        '& .MuiSvgIcon-root': {
                                            fontSize: {xs: '1rem', sm: '1.25rem'},
                                        },
                                    },
                                },
                            } as unknown as object}
                        />
                        <DatePicker
                            label='End date'
                            value={filters.customEnd ? dayjs(filters.customEnd, 'YYYY-MM-DD') : null}
                            onChange={(newValue) => {
                                onCustomEndChange(newValue ? newValue.format('YYYY-MM-DD') : '');
                            }}
                            format='DD/MMM/YYYY'
                            closeOnSelect
                            slotProps={{
                                textField: {
                                    size: 'small',
                                    fullWidth: true,
                                    slotProps: {htmlInput: {'data-testid': 'analytics-custom-end'}} as unknown as object,
                                    sx: (theme: Theme) => ({
                                        ...analyticsFilterFieldSx(theme as Theme),
                                        minWidth: 0,
                                        flex: {xs: '1 1 0%', sm: '1 1 140px'},
                                        width: '100%',
                                        '& .MuiPickersOutlinedInput-root, & .MuiOutlinedInput-root': {
                                            cursor: 'pointer',
                                            boxSizing: 'border-box',
                                        },
                                        '& .MuiPickersInputBase-sectionsContainer': {
                                            paddingTop: 0,
                                            paddingBottom: 0,
                                        },
                                        '& .MuiPickersInputBase-root': {
                                            boxSizing: 'border-box',
                                        },
                                    }),
                                },
                                openPickerButton: {
                                    size: 'small',
                                    sx: {
                                        mr: {xs: -1, sm: -0.5},
                                        cursor: 'pointer',
                                        '& .MuiSvgIcon-root': {
                                            fontSize: {xs: '1rem', sm: '1.25rem'},
                                        },
                                    },
                                },
                            } as unknown as object}
                        />
                    </Box>
                )}
            </Box>

            {rangeError && (
                <Alert
                    data-testid='analytics-range-error'
                    severity='error'
                    role='alert'
                    sx={{mt: 1}}
                >
                    {rangeError}
                </Alert>
            )}
        </Box>
    );
}

export default AnalyticsFilterBar;
