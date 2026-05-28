import {Avatar, Box} from '@mui/material';
import {styled} from '@mui/material/styles';

const LayoutRoot = styled(Box)(({theme}) => ({
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: theme.palette.background.default,
    padding: theme.spacing(2),
}));

const Logo = styled(Avatar)(({theme}) => ({
    width: 200,
    height: 200,
    marginBottom: theme.spacing(4),
    [theme.breakpoints.down('sm')]: {
        width: 140,
        height: 140,
    },
}));

const Content = styled(Box)({
    width: '100%',
    maxWidth: 444,
});

export {LayoutRoot, Logo, Content};
