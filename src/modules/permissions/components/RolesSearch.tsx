import React from 'react';
import {Box, InputAdornment, TextField, useTheme} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';

import type {RolesSearchProps} from '@/modules/permissions/types';
import {searchFieldSx} from '@/modules/permissions/styles/PermissionsPage.styles';

/**
 * Dual-field search input: full width on mobile, fixed 300px from sm up.
 * Mirrors the ReservationSearch pattern (44/42px height, 14px radius,
 * backgroundInput surface, autofill fix).
 */
function RolesSearch({value, onChange}: RolesSearchProps): React.JSX.Element {
    const theme = useTheme();

    const iconSx = {fontSize: '18px', color: theme.palette.textMuted, mr: 2};

    return (
        <Box sx={{ml: 0}}>
            {/* Mobile search — full width */}
            <TextField
                size='small'
                placeholder='Search roles...'
                value={value}
                onChange={(e) => onChange(e.target.value)}
                fullWidth
                data-testid='search-mobile'
                aria-label='Search roles'
                sx={{
                    display: {xs: 'flex', sm: 'none'},
                    ...searchFieldSx(theme),
                }}
                slotProps={{
                    input: {
                        startAdornment: (
                            <InputAdornment position='start'>
                                <SearchRoundedIcon sx={iconSx} />
                            </InputAdornment>
                        ),
                    },
                }}
            />

            {/* Desktop search — fixed width */}
            <TextField
                size='small'
                placeholder='Search roles...'
                value={value}
                onChange={(e) => onChange(e.target.value)}
                data-testid='search-desktop'
                aria-label='Search roles'
                sx={{
                    display: {xs: 'none', sm: 'flex'},
                    width: 300,
                    ...searchFieldSx(theme),
                }}
                slotProps={{
                    input: {
                        startAdornment: (
                            <InputAdornment position='start'>
                                <SearchRoundedIcon sx={iconSx} />
                            </InputAdornment>
                        ),
                    },
                }}
            />
        </Box>
    );
}

export default RolesSearch;
