import React from 'react';
import {InputAdornment, TextField, useTheme} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';

import type {RolesSearchProps} from '@/modules/permissions/types';
import {searchFieldSx} from '@/modules/permissions/styles/PermissionsPage.styles';
import {renderClearSearchAdornment} from '@utils/mui/clearSearchAdornment';

function RolesSearch({value, onChange}: RolesSearchProps): React.JSX.Element {
    const theme = useTheme();

    const iconSx = {fontSize: '18px', color: theme.palette.textMuted, mr: 1.5};

    return (
        <TextField
            size='small'
            placeholder='Search roles...'
            value={value}
            onChange={(e) => onChange(e.target.value)}
            data-testid='search-input'
            aria-label='Search roles'
            sx={{
                flex: {xs: '1 1 0', sm: 'none'},
                minWidth: {xs: 0, md: 300},
                ...searchFieldSx(theme),
            }}
            slotProps={{
                input: {
                    startAdornment: (
                        <InputAdornment position='start'>
                            <SearchRoundedIcon sx={iconSx} />
                        </InputAdornment>
                    ),
                    endAdornment: renderClearSearchAdornment(value, onChange, theme),
                },
            }}
        />
    );
}

export default RolesSearch;
