import type {Theme} from '@mui/material/styles';

export function sheetNativeSelectStyles(theme: Theme) {
    return {
        flex: '1 1 0',
        minWidth: 0,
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
        '& .MuiInputBase-input': {color: theme.palette.text.primary, fontSize: '14px'},
        '& .MuiInputLabel-root': {color: theme.palette.textMuted},
        '& .MuiInputLabel-root.Mui-focused': {color: theme.palette.text.primary},
    };
}
