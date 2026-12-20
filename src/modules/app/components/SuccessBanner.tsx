import {Alert, AlertTitle} from '@mui/material';

interface SuccessBannerProps {
    message: string;
    onClose: () => void;
}

function SuccessBanner({message, onClose}: SuccessBannerProps) {
    return (
        <Alert severity='success' onClose={onClose} sx={(theme) => ({
            borderRadius: 2,
            backgroundColor: theme.palette.backgroundInput,
            border: `1px solid ${theme.palette.borderPrimary}`,
            borderLeft: `4px solid ${theme.palette.success.main}`,
            '& .MuiAlert-message': {color: theme.palette.text.primary},
            '& .MuiAlert-icon': {color: theme.palette.success.main},
        })}>
            <AlertTitle sx={{fontWeight: 600, mb: 0}}>{message}</AlertTitle>
        </Alert>
    );
}

export default SuccessBanner;
