import {Box, Button, FormControl, IconButton, InputAdornment, MenuItem, Select, TextField, Tooltip, Typography} from '@mui/material';
import {Add, RestartAlt, SearchOutlined} from '@mui/icons-material';

import type {StaffFiltersProps, StaffRole} from '../types';
import {STAFF_ROLE_LABELS} from '../types';

const ROLE_OPTIONS = (Object.keys(STAFF_ROLE_LABELS) as StaffRole[]).filter((r) => r !== 'venue_owner');

function StaffFilters({
    searchValue,
    onSearchChange,
    roleFilter,
    onRoleFilterChange,
    venueFilter,
    onVenueFilterChange,
    venues,
    onSearch,
    onReset,
    onAddUser,
}: StaffFiltersProps): React.JSX.Element {
    const showVenueFilter = venues.length > 1;

    return (
        <Box sx={{mb: 3}}>
            {/* Row 1: Search + mobile Add button */}
            <Box
                sx={{
                    display: 'flex',
                    gap: 1.5,
                    alignItems: 'center',
                    mb: 1.5,
                }}
            >
                <TextField
                    placeholder='Search users...'
                    value={searchValue}
                    onChange={(e) => onSearchChange(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') onSearch(); }}
                    size='small'
                    slotProps={{
                        input: {
                            startAdornment: (
                                <InputAdornment position='start'>
                                    <SearchOutlined sx={{color: 'text.disabled', fontSize: 20}} />
                                </InputAdornment>
                            ),
                        },
                    }}
                    sx={{
                        flex: 1,
                        maxWidth: {md: 260},
                        '& .MuiOutlinedInput-root': {
                            borderRadius: 2,
                            bgcolor: 'background.paper',
                        },
                    }}
                />
                {/* Mobile-only Add User button */}
                {onAddUser && (
                    <Button
                        variant='contained'
                        onClick={onAddUser}
                        sx={(theme) => ({
                            display: {xs: 'inline-flex', md: 'none'},
                            minWidth: 44,
                            height: 44,
                            width: 44,
                            borderRadius: 1.5,
                            p: 0,
                            background: theme.palette.gradientPrimary,
                            boxShadow: theme.shadows[4],
                            '&:hover': {
                                background: theme.palette.gradientPrimary,
                                boxShadow: theme.shadows[8],
                            },
                        })}
                    >
                        <Add sx={{fontSize: '20px'}} />
                    </Button>
                )}
            </Box>

            {/* Row 2: Role + Venue + Reset + Search */}
            <Box
                sx={{
                    display: 'flex',
                    gap: 1.5,
                    alignItems: 'center',
                    flexWrap: 'wrap',
                }}
            >
                {/* Role filter */}
                <FormControl size='small' sx={{minWidth: 140, flex: {xs: '1 1 calc(50% - 8px)', sm: '0 1 auto'}}}>
                    <Select
                        displayEmpty
                        value={roleFilter}
                        onChange={(e) => onRoleFilterChange(e.target.value as StaffRole | '')}
                        renderValue={(selected) => {
                            if (!selected) {
                                return (
                                    <Typography
                                        sx={{color: 'text.disabled', fontWeight: 400, fontSize: '0.8125rem', lineHeight: 1.5}}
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
                        sx={{borderRadius: 2, bgcolor: 'background.paper'}}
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

                {/* Venue filter — hidden when only 1 venue */}
                {showVenueFilter && (
                    <FormControl size='small' sx={{minWidth: 160, flex: {xs: '1 1 calc(50% - 8px)', sm: '0 1 auto'}}}>
                        <Select
                            displayEmpty
                            value={venueFilter}
                            onChange={(e) => onVenueFilterChange(e.target.value)}
                            renderValue={(selected) => {
                                if (!selected) {
                                    return (
                                        <Typography
                                            sx={{color: 'text.disabled', fontWeight: 400, fontSize: '0.8125rem', lineHeight: 1.5}}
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
                            sx={{borderRadius: 2, bgcolor: 'background.paper'}}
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

                {/* Spacer */}
                <Box sx={{flexGrow: 1}} />

                {/* Reset button */}
                <Tooltip title='Reset filters'>
                    <span>
                        <IconButton
                            size='small'
                            onClick={onReset}
                            disabled={!searchValue && !roleFilter && !venueFilter}
                            sx={{color: 'text.secondary'}}
                        >
                            <RestartAlt fontSize='small' />
                        </IconButton>
                    </span>
                </Tooltip>

                {/* Search button */}
                <Button
                    variant='contained'
                    size='small'
                    startIcon={<SearchOutlined />}
                    onClick={onSearch}
                    sx={{
                        textTransform: 'none',
                        fontWeight: 600,
                        borderRadius: 1.5,
                        px: 2,
                        bgcolor: 'rgba(255, 255, 255, 0.08)',
                        color: 'text.primary',
                        boxShadow: 'none',
                        '&:hover': {
                            bgcolor: 'rgba(255, 255, 255, 0.14)',
                            boxShadow: 'none',
                        },
                        whiteSpace: 'nowrap',
                    }}
                >
                    Search
                </Button>
            </Box>
        </Box>
    );
}

export default StaffFilters;
