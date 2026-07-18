import {InputAdornment, TextField, useTheme} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import type {SxProps, Theme} from '@mui/material';

interface ReservationSearchProps {
    value: string;
    onChange: (value: string) => void;
    sx?: SxProps<Theme>;
}

function ReservationSearch({
    value,
    onChange,
    sx,
}: ReservationSearchProps): React.JSX.Element {
    const theme = useTheme();

    const iconSx = {fontSize: '18px', color: theme.palette.textMuted, mr: 1.5};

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
                    },
                }}
            />
        </>
    );
}

export default ReservationSearch;
