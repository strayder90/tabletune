import {Box, Paper} from '@mui/material';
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

export {StatCardTile, SectionCard};
