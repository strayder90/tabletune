import {Box, CircularProgress} from '@mui/material';

import {useLoaderEntrance} from '@modules/app/hooks/useLoaderEntrance';

interface LoadingSpinnerProps {
    /** Stands in the flow of the page, for a part of it that lies below something else. */
    inline?: boolean;
    label?: string;
}

/** Stands in the middle of the screen, so it keeps its place while first the page and then its data arrive. */
function LoadingSpinner({inline = false, label = 'Loading'}: LoadingSpinnerProps): React.JSX.Element {
    const entranceSx = useLoaderEntrance();

    return (
        <Box sx={{display: 'grid', placeItems: 'center', ...(inline ? {py: 6} : {position: 'fixed', inset: 0, pointerEvents: 'none'}), ...entranceSx}}>
            <CircularProgress size={40} sx={{color: 'primary.main'}} aria-label={label} />
        </Box>
    );
}

export default LoadingSpinner;
