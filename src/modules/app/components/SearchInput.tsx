import type {Ref} from 'react';
import {InputAdornment, TextField, useTheme} from '@mui/material';
import type {SxProps, Theme} from '@mui/material/styles';
import {SearchRounded} from '@mui/icons-material';

import {renderClearSearchAdornment} from '@utils/mui/clearSearchAdornment';
import {searchFieldStyles} from '@utils/mui/searchFieldStyles';

interface SearchInputProps {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    testId?: string;
    fullWidth?: boolean;
    inputRef?: Ref<HTMLInputElement>;
    sx?: SxProps<Theme>;
}

function SearchInput({value, onChange, placeholder, testId, fullWidth, inputRef, sx}: SearchInputProps) {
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
            sx={[searchFieldStyles(theme), ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
            slotProps={{
                input: {
                    startAdornment: (
                        <InputAdornment position='start'>
                            <SearchRounded sx={{fontSize: '18px', color: theme.palette.textMuted, mr: 1.5}} />
                        </InputAdornment>
                    ),
                    endAdornment: renderClearSearchAdornment(value, onChange, theme),
                },
            }}
        />
    );
}

export default SearchInput;
