import {Button} from '@mui/material';
import {styled} from '@mui/material/styles';

const Form = styled('form')(({theme}) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(2),
    width: '100%',
}));

const SubmitButton = styled(Button)(({theme}) => ({
    width: '50%',
    alignSelf: 'center',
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

export {Form, SubmitButton};
