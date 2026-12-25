import type {Ref} from 'react';
import {InputAdornment, TextField, useTheme} from '@mui/material';
import type {SxProps, Theme} from '@mui/material/styles';
import SearchRounded from '@mui/icons-material/SearchRounded';

import {renderClearSearchAdornment} from '@utils/mui/clearSearchAdornment';
import {searchFieldStyles} from '@utils/mui/searchFieldStyles';

interface SearchInputProps {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    testId?: string;
    fullWidth?: boolean;
    /** A smaller field, for a row it shares with other controls. */
    dense?: boolean;
    inputRef?: Ref<HTMLInputElement>;
    sx?: SxProps<Theme>;
}

const denseStyles = {
    '& .MuiOutlinedInput-root': {height: 36, pl: 1.25, borderRadius: '12px'},
    '& .MuiInputBase-input': {fontSize: '13px', pr: 0.75, textOverflow: 'ellipsis'},
};

function SearchInput({value, onChange, placeholder, testId, fullWidth, dense, inputRef, sx}: SearchInputProps) {
    const theme = useTheme();

    return (
        <TextField
            size='small'
            placeholder={placeholder}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            fullWidth={fullWidth}
            inputRef={inputRef}
            data-testid={testId}
            sx={[searchFieldStyles(theme), dense && denseStyles, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
            slotProps={{
                input: {
                    startAdornment: (
                        <InputAdornment position='start'>
                            <SearchRounded sx={{fontSize: '18px', color: theme.palette.textMuted, mr: dense ? 0 : 1.5}} />
                        </InputAdornment>
                    ),
                    endAdornment: renderClearSearchAdornment(value, onChange, theme),
                },
            }}
        />
    );
}

export default SearchInput;
