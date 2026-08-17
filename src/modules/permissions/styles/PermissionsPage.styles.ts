import {Box, Paper} from '@mui/material';
import type {Theme} from '@mui/material';
import {styled} from '@mui/material/styles';

/**
 * Stat card tile — mirrors the dashboard stat card surface (dark surface,
 * bordered, relative so the accent bar can be absolutely positioned).
 */
const StatCardTile = styled(Paper)(({theme}) => ({
    elevation: 0,
    padding: theme.spacing(1.5),
    height: '100%',
    minWidth: 0,
    borderRadius: Number(theme.shape.borderRadius) * 2.5,
    border: `1px solid ${theme.palette.borderPrimary}`,
    backgroundColor: theme.palette.backgroundSurface,
    position: 'relative',
    overflow: 'hidden',
}));

/**
 * Group container used by the permission group cards and the read-only
 * permission catalog.
 */
const SectionCard = styled(Box)(({theme}) => ({
    borderRadius: Number(theme.shape.borderRadius) * 2,
    border: `1px solid ${theme.palette.borderPrimary}`,
    backgroundColor: theme.palette.backgroundSurface,
    overflow: 'hidden',
}));

/**
 * Shared search-field styling used by the roles and permissions searches —
 * mirrors the ReservationSearch pattern (44/42px height, 14px radius,
 * backgroundInput surface, autofill fix).
 */
export function searchFieldSx(theme: Theme) {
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

export {StatCardTile, SectionCard};
