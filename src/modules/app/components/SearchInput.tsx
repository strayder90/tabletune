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
    /** Less space around the icons, so that a long name fits on a phone. */
    snug?: boolean;
    inputRef?: Ref<HTMLInputElement>;
    sx?: SxProps<Theme>;
}

const denseStyles = {
    '& .MuiOutlinedInput-root': {height: 36, pl: 1.25, borderRadius: '12px'},
    '& .MuiInputBase-input': {fontSize: '13px', pr: 0.75, textOverflow: 'ellipsis'},
};

const snugStyles = {
    '& .MuiOutlinedInput-root': {pl: 1.5, pr: 0.5},
    '& .MuiInputBase-input': {pr: 0.5, textOverflow: 'ellipsis'},
    '& .MuiInputAdornment-positionEnd': {ml: 0},
};

function SearchInput({value, onChange, placeholder, testId, fullWidth, dense, snug, inputRef, sx}: SearchInputProps) {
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
            sx={[searchFieldStyles(theme), dense && denseStyles, snug && snugStyles, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
            slotProps={{
                input: {
                    startAdornment: (
                        <InputAdornment position='start'>
                            <SearchRounded sx={{fontSize: '18px', color: theme.palette.textMuted, mr: dense || snug ? 0 : 1.5}} />
                        </InputAdornment>
                    ),
                    endAdornment: renderClearSearchAdornment(value, onChange, theme),
                },
            }}
        />
    );
}

export default SearchInput;
