import {Box, TextField, Tabs} from '@mui/material';
import {styled} from '@mui/material/styles';

import {MOBILE_NAV_LIFT, MOBILE_NAV_LIFT_FALLBACK} from '@utils/layout/constants';

const DashboardRoot = styled(Box)(({theme}) => ({
    minHeight: '100vh',
    padding: theme.spacing(2),
    // space for mobile bottom nav (56px bar + safe-area inset, min 64px)
    // array value = declaration pair: '64px' fallback for legacy Safari (<11.2,
    // no env()/max()) then the max() clearance — last valid declaration wins
    paddingBottom: [MOBILE_NAV_LIFT_FALLBACK, MOBILE_NAV_LIFT],
    background: theme.palette.gradientDark,
    [theme.breakpoints.up('md')]: {
        padding: theme.spacing(3),
    },
    [theme.breakpoints.up('sm')]: {
        paddingBottom: theme.spacing(3), // reset bottom padding on tablet+
    },
}));

const StyledSearchField = styled(TextField)(({theme}) => ({
    minWidth: 240,
    '& .MuiOutlinedInput-root': {
        borderRadius: theme.shape.borderRadius,
        backgroundColor: theme.palette.backgroundInput,
        color: theme.palette.text.primary,
        '& fieldset': {
            borderColor: theme.palette.borderPrimary,
        },
        '&:hover fieldset': {
            borderColor: theme.palette.borderFocus,
        },
    },
}));

const StyledTabs = styled(Tabs)(({theme}) => ({
    minHeight: 36,
    '& .MuiTab-root': {
        minHeight: 36,
        py: 0.5,
        px: 2,
        textTransform: 'none',
        fontWeight: 600,
        color: theme.palette.text.disabled,
        '&.Mui-selected': {
            color: theme.palette.text.primary,
        },
    },
    '& .MuiTabs-indicator': {
        backgroundColor: theme.palette.primary.main,
    },
}));
export {DashboardRoot, StyledSearchField, StyledTabs};
