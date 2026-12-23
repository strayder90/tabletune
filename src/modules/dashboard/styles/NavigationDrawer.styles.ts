import {Box, ButtonBase} from '@mui/material';
import {styled} from '@mui/material/styles';

const DrawerHeaderBox = styled(Box)(({theme}) => ({
    flexShrink: 0,
    padding: theme.spacing(2.5, 2.5, 2),
}));

const DrawerSection = styled(Box)(({theme}) => ({
    flexShrink: 0,
    border: `1px solid ${theme.palette.borderPrimary}`,
    borderRadius: theme.spacing(1.75),
    background: `linear-gradient(145deg, ${theme.palette.backgroundSurfaceLight}, ${theme.palette.backgroundSurface})`,
    overflow: 'hidden',
    boxShadow: theme.shadows[2],
}));

const DrawerSectionHeader = styled(ButtonBase)(({theme}) => ({
    display: 'flex',
    width: '100%',
    justifyContent: 'flex-start',
    gap: theme.spacing(1.25),
    padding: theme.spacing(1.25, 1.5),
    color: theme.palette.text.primary,
    background: 'rgba(255,255,255,0.025)',
    fontWeight: 650,
    fontSize: '0.95rem',
    '&:hover': {background: theme.palette.action.hover},
    '&:focus-visible': {outline: `2px solid ${theme.palette.primary.light}`, outlineOffset: -2},
}));

const DrawerFooterBox = styled(Box)(({theme}) => ({
    flexShrink: 0,
    marginTop: 'auto',
    padding: theme.spacing(1.75, 2),
    borderTop: `1px solid ${theme.palette.divider}`,
}));

export {DrawerHeaderBox, DrawerSection, DrawerSectionHeader, DrawerFooterBox};
