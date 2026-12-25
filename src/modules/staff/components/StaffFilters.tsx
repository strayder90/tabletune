import {Box, Button, InputAdornment, MenuItem, TextField, Typography, useTheme} from '@mui/material';
import Add from '@mui/icons-material/Add';
import SearchRounded from '@mui/icons-material/SearchRounded';

import {sheetNativeSelectStyles} from '@utils/mui/sheetNativeSelectStyles';
import type {StaffFiltersProps} from '@modules/staff/types';
import {STAFF_ROLE_LABELS} from '@modules/staff/types';
import {searchFieldStyles as searchFieldSx} from '@utils/mui/searchFieldStyles';
import {renderClearSearchAdornment} from '@utils/mui/clearSearchAdornment';

const DEFAULT_ROLE_OPTIONS = Object.entries(STAFF_ROLE_LABELS)
    .filter(([role]) => role !== 'venue_owner')
    .map(([id, name]) => ({id, name}));

function StaffFilters({
    searchValue,
    onSearchChange,
    roleFilter,
    onRoleFilterChange,
    venueFilter,
    onVenueFilterChange,
    venues,
    customRoles = [],
    onAddUser,
    showAddUser = true,
    sheetMode = false,
}: StaffFiltersProps): React.JSX.Element {
    const showVenueFilter = venues.length > 1;
    const roleOptions = [...DEFAULT_ROLE_OPTIONS, ...customRoles];

    const theme = useTheme();
    const desktopSelectSx = {
        minWidth: 160,
        '& .MuiOutlinedInput-root': {
            borderRadius: '14px',
            backgroundColor: theme.palette.backgroundInput,
        },
        '& .MuiInputLabel-root': {
            color: theme.palette.textMuted,
        },
        '& .MuiInputLabel-root.Mui-focused': {
            color: theme.palette.text.primary,
        },
    };

    const renderSelected = (selected: unknown, options: {id: string; name: string}[], allLabel: string) => {
        const value = String(selected ?? '');
        const label = value ? options.find(({id}) => id === value)?.name ?? value : allLabel;

        return (
            <Typography
                variant='body2'
                sx={{color: theme.palette.text.primary, fontWeight: 500, fontSize: '14px', lineHeight: 1.5}}
            >
                {label}
            </Typography>
        );
    };

    const venueControl = (
        <TextField
            select
            size='small'
            id='staff-venue-filter-desktop'
            label='Venue'
            value={venueFilter}
            onChange={(e) => onVenueFilterChange(e.target.value)}
            slotProps={{
                select: {
                    displayEmpty: true,
                    renderValue: (selected) => renderSelected(selected, venues, 'All Venues'),
                },
                inputLabel: {shrink: true},
            }}
            sx={{...desktopSelectSx, minWidth: 160}}
        >
            <MenuItem value=''>
                <Typography color='text.disabled' variant='body2'>All Venues</Typography>
            </MenuItem>
            {venues.map((venue) => (
                <MenuItem key={venue.id} value={venue.id}>
                    {venue.name}
                </MenuItem>
            ))}
        </TextField>
    );

    const roleControl = (
        <TextField
            select
            size='small'
            id='staff-role-filter-desktop'
            label='Role'
            value={roleFilter}
            onChange={(e) => onRoleFilterChange(e.target.value)}
            slotProps={{
                select: {
                    displayEmpty: true,
                    renderValue: (selected) => renderSelected(selected, roleOptions, 'All Roles'),
                },
                inputLabel: {shrink: true},
            }}
            sx={{...desktopSelectSx, minWidth: 140, flex: {xs: '1 1 0', sm: '0 1 auto'}}}
        >
            <MenuItem value=''>
                <Typography color='text.disabled' variant='body2'>All Roles</Typography>
            </MenuItem>
            {roleOptions.map((role) => (
                <MenuItem key={role.id} value={role.id}>
                    {role.name}
                </MenuItem>
            ))}
        </TextField>
    );

    const sheetVenueControl = (
        <TextField
            select
            size='small'
            id='staff-venue-filter'
            label='Venue'
            value={venueFilter}
            onChange={(e) => onVenueFilterChange(e.target.value)}
            slotProps={{
                select: {native: true, inputProps: {'data-testid': 'staff-venue-filter'}},
                inputLabel: {shrink: true},
            }}
            sx={sheetNativeSelectStyles}
        >
            <option value=''>All Venues</option>
            {venues.map((venue) => (
                <option key={venue.id} value={venue.id}>{venue.name}</option>
            ))}
        </TextField>
    );

    const sheetRoleControl = (
        <TextField
            select
            size='small'
            id='staff-role-filter'
            label='Role'
            value={roleFilter}
            onChange={(e) => onRoleFilterChange(e.target.value)}
            slotProps={{
                select: {native: true, inputProps: {'data-testid': 'staff-role-filter'}},
                inputLabel: {shrink: true},
            }}
            sx={sheetNativeSelectStyles}
        >
            <option value=''>All Roles</option>
            {roleOptions.map((role) => (
                <option key={role.id} value={role.id}>{role.name}</option>
            ))}
        </TextField>
    );

    const refinedControls = (
        <>
            {showVenueFilter && venueControl}
            {/* Role + Add User — side by side on mobile */}
            <Box sx={{display: {xs: 'flex', sm: 'contents'}, gap: 1.5, alignItems: 'center'}}>
                {roleControl}
                {showAddUser && onAddUser && (
                    <Button
                        variant='contained'
                        startIcon={<Add />}
                        onClick={onAddUser}
                        sx={(t) => ({
                            display: {xs: 'inline-flex', md: 'none'},
                            whiteSpace: 'nowrap',
                            fontWeight: 600,
                            borderRadius: 1.5,
                            px: 2,
                            minWidth: 0,
                            background: t.palette.gradientPrimary,
                            boxShadow: t.shadows[4],
                            '&:hover': {
                                background: t.palette.gradientPrimary,
                                boxShadow: t.shadows[8],
                            },
                            textTransform: 'none',
                        })}
                    >
                        Add User
                    </Button>
                )}
            </Box>
        </>
    );

    return (
        <Box data-testid='staff-filters'>
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: {xs: 'column', sm: 'row'},
                    gap: 1.5,
                    alignItems: {xs: 'stretch', sm: 'flex-end'},
                }}
            >
                <TextField
                    placeholder='Search users...'
                    value={searchValue}
                    onChange={(e) => onSearchChange(e.target.value)}
                    size='small'
                    data-testid='search-input'
                    sx={{
                        width: {xs: '100%', md: 300},
                        ...searchFieldSx(theme),
                    }}
                    slotProps={{
                        input: {
                            startAdornment: (
                                <InputAdornment position='start'>
                                    <SearchRounded sx={{fontSize: '18px', color: theme.palette.textMuted, mr: 1.5}} />
                                </InputAdornment>
                            ),
                            endAdornment: renderClearSearchAdornment(searchValue, onSearchChange, theme),
                        },
                    }}
                />

                {sheetMode ? (
                    <Box
                        data-testid='staff-filter-row'
                        sx={{display: 'flex', flexDirection: 'row', gap: 1.5, width: '100%', minWidth: 0}}
                    >
                        {showVenueFilter && sheetVenueControl}
                        {sheetRoleControl}
                    </Box>
                ) : refinedControls}

                <Box sx={{flexGrow: 1}} />

                {showAddUser && onAddUser && (
                    <Button
                        variant='contained'
                        startIcon={<Add />}
                        onClick={onAddUser}
                        sx={{
                            display: {xs: 'none', md: 'inline-flex'},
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
                            textTransform: 'none',
                        }}
                    >
                        Add User
                    </Button>
                )}
            </Box>
        </Box>
    );
}

export default StaffFilters;
