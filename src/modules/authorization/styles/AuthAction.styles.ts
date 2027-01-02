import {Button, Stack} from '@mui/material';
import {styled} from '@mui/material/styles';

import {curvedBackgroundSx} from '@modules/app/constants/curvedBackgroundSx';

export const ActionRoot = styled('main')(({theme}) => ({
    minHeight: '100svh', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center',
    ...curvedBackgroundSx(theme),
    padding: 'max(16px, env(safe-area-inset-top)) 20px max(16px, env(safe-area-inset-bottom))',
}));

export const ActionCard = styled(Stack)(({theme}) => ({
    width: '100%', maxWidth: 520, gap: theme.spacing(2), alignItems: 'center', minWidth: 0,
    [theme.breakpoints.up('sm')]: {
        padding: theme.spacing(3.5, 5), borderRadius: 24, border: '1px solid ' + theme.palette.divider,
        boxShadow: theme.shadows[8], background: theme.palette.mode === 'dark' ? '#161d2a' : theme.palette.background.paper,
    },
}));

export const ActionButton = styled(Button)(({theme}) => ({
    minHeight: 50, borderRadius: 14, fontSize: '1rem', textTransform: 'none', fontWeight: 700,
    '&:not(:disabled)': {color: '#fff', background: theme.palette.gradientPrimary, boxShadow: theme.shadows[4]},
}));
