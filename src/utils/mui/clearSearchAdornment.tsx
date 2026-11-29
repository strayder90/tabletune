import {IconButton, InputAdornment} from '@mui/material';
import type {Theme} from '@mui/material/styles';
import ClearRounded from '@mui/icons-material/ClearRounded';

export function renderClearSearchAdornment(
    value: string,
    onChange: (nextValue: string) => void,
    theme: Theme
): React.JSX.Element | undefined {
    return value !== '' ? (
        <InputAdornment position='end'>
            <IconButton
                aria-label='Clear search'
                onClick={() => onChange('')}
                sx={{
                    minWidth: {xs: 44, sm: 24},
                    minHeight: {xs: 44, sm: 24},
                    p: 0.5,
                    color: theme.palette.textMuted,
                }}
            >
                <ClearRounded sx={{fontSize: '16px'}} />
            </IconButton>
        </InputAdornment>
    ) : undefined;
}
