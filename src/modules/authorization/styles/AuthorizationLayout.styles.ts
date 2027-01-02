import {Box} from '@mui/material';
import {styled} from '@mui/material/styles';

import AppLogo from '@modules/app/components/AppLogo';
import {curvedBackgroundSx} from '@modules/app/constants/curvedBackgroundSx';

const LayoutRoot = styled(Box)(({theme}) => ({
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    ...curvedBackgroundSx(theme),
    padding: theme.spacing(2),
}));

const Logo = styled(AppLogo)(({theme}) => ({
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
