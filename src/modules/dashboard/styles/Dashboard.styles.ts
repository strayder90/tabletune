import {Box} from '@mui/material';
import {styled} from '@mui/material/styles';

import {MOBILE_NAV_LIFT, MOBILE_NAV_LIFT_FALLBACK} from '@utils/layout/constants';

export const DashboardRoot = styled(Box)(({theme}) => ({
    minHeight: '100vh',
    padding: theme.spacing(2),
    // space for mobile bottom nav (76px strip + safe-area inset, min 92px):
    // array value = declaration pair: '80px' fallback for legacy Safari (<11.2,
    // no env()/max()) then the max() clearance — last valid declaration wins
    paddingBottom: [MOBILE_NAV_LIFT_FALLBACK, MOBILE_NAV_LIFT],
    // iOS status bar / notch clearance with viewport-fit=cover (index.html):
    // pair = plain 16px fallback first, then the safe-area-aware calc
    paddingTop: [theme.spacing(2), 'calc(16px + env(safe-area-inset-top))'],
    background: theme.palette.gradientDark,
    [theme.breakpoints.up('md')]: {
        padding: theme.spacing(3),
    },
    [theme.breakpoints.up('sm')]: {
        paddingBottom: theme.spacing(3), // reset bottom padding on tablet+
    },
}));
