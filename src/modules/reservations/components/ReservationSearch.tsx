import {IconButton, InputAdornment, TextField, useTheme} from '@mui/material';
import type {Theme} from '@mui/material/styles';
import ClearRounded from '@mui/icons-material/ClearRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';

import type {ReservationSearchProps} from '@modules/reservations/types';

function renderClearSearchAdornment(
    value: ReservationSearchProps['value'],
    onChange: ReservationSearchProps['onChange'],
    theme: Theme,
    hasTouchTarget: boolean
): React.JSX.Element | undefined {
    return value !== '' ? (
        <InputAdornment position='end'>
            <IconButton
                size='small'
                aria-label='Clear search'
                onClick={() => onChange('')}
                sx={{
                    ...(hasTouchTarget ? {minWidth: 44, minHeight: 44} : {}),
                    p: 0.5,
                    color: theme.palette.textMuted,
                }}
            >
                <ClearRounded sx={{fontSize: '16px'}} />
            </IconButton>
        </InputAdornment>
    ) : undefined;
}

function ReservationSearch({
    value,
    onChange,
    sx,
    fullWidth = false,
    sheetMode = false,
}: ReservationSearchProps): React.JSX.Element {
    const theme = useTheme();

    const iconSx = {fontSize: '18px', color: theme.palette.textMuted, mr: 1.5};

    if (sheetMode) {
        return (
            <TextField
                size='small'
                placeholder='Search reservations...'
                value={value}
                onChange={(e) => onChange(e.target.value)}
                fullWidth={fullWidth}
                data-testid='reservations-sheet-search'
                sx={{
                    width: '100%',
                    '& .MuiOutlinedInput-root': {
                        height: '44px',
                        minHeight: '44px',
                        boxSizing: 'border-box',
                        borderRadius: '14px',
                        backgroundColor: theme.palette.backgroundInput,
                    },
                    '& .MuiOutlinedInput-notchedOutline': {
                        borderColor: theme.palette.borderPrimary,
                        borderRadius: '14px',
                    },
                    '&:hover .MuiOutlinedInput-notchedOutline': {borderColor: theme.palette.borderLight},
                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {borderColor: theme.palette.borderFocus},
                    '& .MuiInputBase-input': {
                        color: theme.palette.text.primary,
                        fontSize: '14px',
                        '&::placeholder': {color: theme.palette.textMuted, opacity: 1},
                    },
                }}
                slotProps={{
                    input: {
                        startAdornment: (
                            <InputAdornment position='start'>
                                <SearchRoundedIcon sx={iconSx} />
                            </InputAdornment>
                        ),
                        endAdornment: renderClearSearchAdornment(value, onChange, theme, true),
                    },
                }}
            />
        );
    }

    return (
        <>
            {/* Mobile search — full width */}
            <TextField
                size='small'
                placeholder='Search reservations...'
                value={value}
                onChange={(e) => onChange(e.target.value)}
                fullWidth
                data-testid='search-mobile'
                sx={{
                    display: {xs: 'flex', sm: 'none'},
                    '& .MuiOutlinedInput-root': {
                        height: {xs: '44px', md: '42px'},
                        borderRadius: '14px',
                        backgroundColor: theme.palette.backgroundInput,
                        '& fieldset': {borderColor: theme.palette.borderPrimary},
                        '&:hover fieldset': {borderColor: theme.palette.borderLight},
                        '&.Mui-focused fieldset': {borderColor: theme.palette.borderFocus},
                    },
                    '& .MuiInputBase-input': {
                        color: theme.palette.text.primary,
                        fontSize: '14px',
                        '&::placeholder': {color: theme.palette.textMuted, opacity: 1},
                    },
                    '& input:-webkit-autofill': {
                        WebkitBoxShadow: `0 0 0 30px ${theme.palette.backgroundInput} inset !important`,
                        WebkitTextFillColor: `${theme.palette.text.primary} !important`,
                    },
                    ...(sx as Record<string, unknown>),
                }}
                slotProps={{
                    input: {
                        startAdornment: (
                            <InputAdornment position='start'>
                                <SearchRoundedIcon sx={iconSx} />
                            </InputAdornment>
                        ),
                        endAdornment: renderClearSearchAdornment(value, onChange, theme, true),
                    },
                }}
            />

            {/* Desktop search — left-aligned */}
            <TextField
                size='small'
                placeholder='Search reservations...'
                value={value}
                onChange={(e) => onChange(e.target.value)}
                data-testid='search-desktop'
                sx={{
                    display: {xs: 'none', sm: 'flex'},
                    '& .MuiOutlinedInput-root': {
                        height: {xs: '44px', md: '42px'},
                        borderRadius: '14px',
                        backgroundColor: theme.palette.backgroundInput,
                        '& fieldset': {borderColor: theme.palette.borderPrimary},
                        '&:hover fieldset': {borderColor: theme.palette.borderLight},
                        '&.Mui-focused fieldset': {borderColor: theme.palette.borderFocus},
                    },
                    '& .MuiInputBase-input': {
                        color: theme.palette.text.primary,
                        fontSize: '14px',
                        '&::placeholder': {color: theme.palette.textMuted, opacity: 1},
                    },
                    '& input:-webkit-autofill': {
                        WebkitBoxShadow: `0 0 0 30px ${theme.palette.backgroundInput} inset !important`,
                        WebkitTextFillColor: `${theme.palette.text.primary} !important`,
                    },
                    ...(sx as Record<string, unknown>),
                }}
                slotProps={{
                    input: {
                        startAdornment: (
                            <InputAdornment position='start'>
                                <SearchRoundedIcon sx={iconSx} />
                            </InputAdornment>
                        ),
                        endAdornment: renderClearSearchAdornment(value, onChange, theme, false),
                    },
                }}
            />
        </>
    );
}

export default ReservationSearch;
