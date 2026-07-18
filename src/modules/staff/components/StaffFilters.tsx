import {Box, Button, FormControl, InputAdornment, MenuItem, Select, TextField, Typography} from '@mui/material';
import {Add, SearchOutlined} from '@mui/icons-material';

import type {StaffFiltersProps, StaffRole} from '@modules/staff/types';
import {STAFF_ROLE_LABELS} from '@modules/staff/types';

const ROLE_OPTIONS = (Object.keys(STAFF_ROLE_LABELS) as StaffRole[]).filter((r) => r !== 'venue_owner');

function StaffFilters({
    searchValue,
    onSearchChange,
    roleFilter,
    onRoleFilterChange,
    venueFilter,
    onVenueFilterChange,
    venues,
    onAddUser,
    onSearchApply,
}: StaffFiltersProps): React.JSX.Element {
    const showVenueFilter = venues.length > 1;

    return (
        <Box sx={{mb: 3}}>
            {/* Row 1: Search + mobile Add button */}
            <Box
                sx={{
                    display: {xs: 'flex', md: 'none'},
                    gap: 1.5,
                    alignItems: 'center',
                    mb: 1.5,
                }}
            >
                <TextField
                    placeholder='Search users...'
                    value={searchValue}
                    onChange={(e) => onSearchChange(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') onSearchApply(); }}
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

            {/* Row 2: Role + Venue filters */}
            <Box
                sx={{
                    display: 'flex',
                    gap: 1.5,
                    alignItems: 'center',
                    flexWrap: 'wrap',
                }}
            >
                {/* Desktop search — hidden on mobile */}
                <TextField
                    placeholder='Search users...'
                    value={searchValue}
                    onChange={(e) => onSearchChange(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') onSearchApply(); }}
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
                        display: {xs: 'none', md: 'inline-flex'},
                        minWidth: 200,
                        maxWidth: 260,
                        '& .MuiOutlinedInput-root': {
                            borderRadius: 2,
                            bgcolor: 'background.paper',
                        },
                    }}
                />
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

                <Box sx={{flexGrow: 1}} />

                {/* Desktop Add User button */}
                {onAddUser && (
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
