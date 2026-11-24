import {Box, Button, FormControl, InputAdornment, MenuItem, Select, TextField, Typography, useTheme} from '@mui/material';
import type {Theme} from '@mui/material';
import {Add, SearchRounded} from '@mui/icons-material';

import type {StaffFiltersProps, StaffRole} from '@modules/staff/types';
import {STAFF_ROLE_LABELS} from '@modules/staff/types';
import {searchFieldSx} from '@modules/permissions/styles/PermissionsPage.styles';

const ROLE_OPTIONS = (Object.keys(STAFF_ROLE_LABELS) as StaffRole[]).filter((r) => r !== 'venue_owner');

/** Compact select surface used only by the mobile sheet, matching the analytics filter fields. */
function sheetSelectSx(theme: Theme) {
    return {
        height: '44px',
        borderRadius: '14px',
        backgroundColor: theme.palette.backgroundApp,
        '& .MuiOutlinedInput-root': {
            height: '44px',
            minHeight: '44px',
            borderRadius: '14px',
            backgroundColor: theme.palette.backgroundInput,
            boxSizing: 'border-box',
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
        '& .MuiSelect-select': {
            color: theme.palette.text.primary,
            fontSize: '14px',
        },
        '& .MuiSelect-icon': {
            color: theme.palette.text.secondary,
        },
    };
}

/** Glass menu surface for the sheet's non-native selects (MUI portals it out of the Drawer). */
function sheetMenuProps(theme: Theme) {
    return {
        slotProps: {
            paper: {
                sx: {
                    backgroundColor: theme.palette.backgroundSurface,
                    border: `1px solid ${theme.palette.glassBorder}`,
                    borderRadius: 2,
                    backdropFilter: 'blur(8px)',
                    boxShadow: theme.shadows[24],
                    '& .MuiMenuItem-root': {
                        color: theme.palette.text.primary,
                        fontSize: '14px',
                    },
                },
            },
        },
    };
}

function StaffFilters({
    searchValue,
    onSearchChange,
    roleFilter,
    onRoleFilterChange,
    venueFilter,
    onVenueFilterChange,
    venues,
    onAddUser,
    showAddUser = true,
    sheetMode = false,
    onSearchApply,
}: StaffFiltersProps): React.JSX.Element {
    const showVenueFilter = venues.length > 1;

    const theme = useTheme();
    const selectSx = sheetMode ? sheetSelectSx(theme) : {borderRadius: '14px', bgcolor: theme.palette.backgroundInput};
    const menuProps = sheetMode ? sheetMenuProps(theme) : undefined;

    const refinedControls = (
        <>
            {showVenueFilter && (
                <FormControl size='small' sx={{minWidth: 160}}>
                    <Select
                        displayEmpty
                        value={venueFilter}
                        onChange={(e) => onVenueFilterChange(e.target.value)}
                        renderValue={(selected) => {
                            if (!selected) {
                                return (
                                    <Typography
                                        sx={{color: theme.palette.textMuted, fontWeight: 400, fontSize: '14px', lineHeight: 1.5}}
                                    >
                                        Venue
                                    </Typography>
                                );
                            }
                            const venue = venues.find((v) => v.id === selected);

                            return (
                                <Typography variant='body2' sx={{fontWeight: 500}}>
                                    {venue?.name ?? selected}
                                </Typography>
                            );
                        }}
                        sx={selectSx}
                        MenuProps={menuProps}
                    >
                        <MenuItem value=''>
                            <Typography color='text.disabled' variant='body2'>All Venues</Typography>
                        </MenuItem>
                        {venues.map((venue) => (
                            <MenuItem key={venue.id} value={venue.id}>
                                {venue.name}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>
            )}

            {/* Role + Add User — side by side on mobile */}
            <Box sx={{display: {xs: 'flex', sm: 'contents'}, gap: 1.5, alignItems: 'center'}}>
                <FormControl size='small' sx={{minWidth: 140, flex: {xs: '1 1 0', sm: '0 1 auto'}}}>
                    <Select
                        displayEmpty
                        value={roleFilter}
                        onChange={(e) => onRoleFilterChange(e.target.value as StaffRole | '')}
                        renderValue={(selected) => {
                            if (!selected) {
                                return (
                                    <Typography
                                        sx={{color: theme.palette.textMuted, fontWeight: 400, fontSize: '14px', lineHeight: 1.5}}
                                    >
                                        Role
                                    </Typography>
                                );
                            }

                            return (
                                <Typography variant='body2' sx={{fontWeight: 500}}>
                                    {STAFF_ROLE_LABELS[selected]}
                                </Typography>
                            );
                        }}
                        sx={selectSx}
                        MenuProps={menuProps}
                    >
                        <MenuItem value=''>
                            <Typography color='text.disabled' variant='body2'>All Roles</Typography>
                        </MenuItem>
                        {ROLE_OPTIONS.map((role) => (
                            <MenuItem key={role} value={role}>
                                {STAFF_ROLE_LABELS[role]}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>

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
                    alignItems: {xs: 'stretch', sm: 'center'},
                }}
            >
                <TextField
                    placeholder='Search users...'
                    value={searchValue}
                    onChange={(e) => onSearchChange(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') onSearchApply(); }}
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
                        },
                    }}
                />

                {sheetMode ? (
                    <Box
                        data-testid='staff-filter-group'
                        sx={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 1.5,
                            p: 1.5,
                            border: '1px solid',
                            borderColor: theme.palette.borderPrimary,
                            borderRadius: 2,
                            bgcolor: theme.palette.glassBackground,
                        }}
                    >
                        <Typography variant='caption' sx={{color: theme.palette.text.secondary, fontWeight: 600}}>
                            Refine by
                        </Typography>
                        {refinedControls}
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
