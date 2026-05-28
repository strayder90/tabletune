import {Box, TextField, Tabs} from '@mui/material';
import {styled} from '@mui/material/styles';

const DashboardRoot = styled(Box)(({theme}) => ({
    minHeight: '100vh',
    padding: theme.spacing(2),
    background: theme.palette.gradientDark,
    [theme.breakpoints.up('md')]: {
        padding: theme.spacing(3),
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
