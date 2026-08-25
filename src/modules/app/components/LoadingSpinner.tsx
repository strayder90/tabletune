import {Box, CircularProgress} from '@mui/material';

function LoadingSpinner(): React.JSX.Element {
    return (
        <Box sx={{display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1, width: '100%', minHeight: {xs: 280, md: 360}}}>
            <CircularProgress size={40} sx={{color: 'primary.main'}} aria-label='Loading' />
        </Box>
    );
}

export default LoadingSpinner;
