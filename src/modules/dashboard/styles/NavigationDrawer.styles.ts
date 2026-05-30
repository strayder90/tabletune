import {Box, Typography} from '@mui/material';
import {styled} from '@mui/material/styles';

const DrawerHeaderBox = styled(Box)(({theme}) => ({
    padding: theme.spacing(2.5),
    borderBottom: `1px solid ${theme.palette.divider}`,
}));

const NavSectionTitle = styled(Typography)(({theme}) => ({
    paddingLeft: theme.spacing(2),
    paddingRight: theme.spacing(2),
    paddingTop: theme.spacing(2),
    paddingBottom: theme.spacing(0.5),
    color: theme.palette.text.secondary,
    fontWeight: 600,
    textTransform: 'uppercase',
    fontSize: '0.7rem',
    letterSpacing: '1px',
}));

const DrawerFooterBox = styled(Box)(({theme}) => ({
    marginTop: 'auto',
    padding: theme.spacing(2),
    borderTop: `1px solid ${theme.palette.divider}`,
}));

export {DrawerHeaderBox, NavSectionTitle, DrawerFooterBox};
