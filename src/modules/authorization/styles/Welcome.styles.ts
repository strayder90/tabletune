import {Box, Paper} from '@mui/material';
import {styled} from '@mui/material/styles';

import {curvedBackgroundSx} from '@modules/app/constants/curvedBackgroundSx';

export const WelcomeRoot = styled('main')(({theme}) => ({
    minHeight: '100svh', display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: theme.spacing(2), ...curvedBackgroundSx(theme),
    [theme.breakpoints.down('sm')]: {padding: 0},
}));

export const WelcomeCard = styled(Paper)(({theme}) => ({
    width: '100%', maxWidth: 380, minWidth: 0, minHeight: 'min(700px, calc(100svh - 32px))',
    display: 'flex', flexDirection: 'column', gap: theme.spacing(2.5), padding: theme.spacing(2.5),
    borderRadius: theme.spacing(4), background: theme.palette.background.default,
    border: '1px solid ' + theme.palette.divider, boxShadow: theme.shadows[8],
    '& .MuiButton-root': {minHeight: 46, borderRadius: theme.spacing(1.5), textTransform: 'none', fontWeight: 600},
    // On a phone the card is the whole screen.
    [theme.breakpoints.down('sm')]: {
        maxWidth: 'none', minHeight: '100svh', borderRadius: 0, border: 0, boxShadow: 'none', background: 'none',
        paddingBottom: 'max(20px, env(safe-area-inset-bottom))',
    },
}));

export const WelcomePanel = styled(Box)(({theme}) => ({
    display: 'flex', alignItems: 'center', gap: theme.spacing(1.5), minWidth: 0,
    padding: theme.spacing(1.5), background: theme.palette.background.paper,
    border: '1px solid ' + theme.palette.divider, borderRadius: theme.spacing(2),
}));
