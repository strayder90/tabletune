import type {Theme} from '@mui/material/styles';

export function searchFieldStyles(theme: Theme) {
    return {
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
    };
}
