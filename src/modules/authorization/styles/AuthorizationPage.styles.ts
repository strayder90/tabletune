import {TextField, Button} from '@mui/material';
import {styled} from '@mui/material/styles';

const Form = styled('form')(({theme}) => ({
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: theme.spacing(2),
    width: '100%',
}));

const StyledTextField = styled(TextField)(({theme}) => ({
    '& .MuiOutlinedInput-root': {
        backgroundColor: theme.palette.backgroundInput,
        '& input': {
            color: theme.palette.text.primary,
            caretColor: theme.palette.text.primary,
        },
        '& input:-webkit-autofill': {
            WebkitBoxShadow: `0 0 0 100px ${theme.palette.backgroundInput} inset`,
            WebkitTextFillColor: theme.palette.text.primary,
        },
    },
    '& .MuiInputLabel-root': {
        color: theme.palette.text.secondary,
        '&.Mui-focused': {
            color: theme.palette.text.primary,
        },
    },
}));

const SubmitButton = styled(Button)(({theme}) => ({
    width: '50%',
    marginTop: theme.spacing(2),
    borderBottomLeftRadius: 50,
    borderTopRightRadius: 50,
    fontWeight: 700,
    background: theme.palette.gradientPrimary,
    boxShadow: theme.shadows[4],
    '&:hover': {
        background: theme.palette.gradientPrimary,
        boxShadow: theme.shadows[8],
    },
}));

export {Form, StyledTextField, SubmitButton};
