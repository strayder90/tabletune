import {Alert} from '@mui/material';

interface ErrorBannerProps {
    message: string;
    onClose?: () => void;
}

function ErrorBanner({message, onClose}: ErrorBannerProps) {
    return (
        <Alert severity='error' onClose={onClose} sx={(theme) => ({
            borderRadius: 2,
            backgroundColor: theme.palette.backgroundInput,
            border: `1px solid ${theme.palette.borderPrimary}`,
            borderLeft: `4px solid ${theme.palette.error.main}`,
            '& .MuiAlert-message': {color: theme.palette.text.primary},
            '& .MuiAlert-icon': {color: theme.palette.error.main},
        })}>
            {message}
        </Alert>
    );
}

export default ErrorBanner;
