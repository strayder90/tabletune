import {Box, CircularProgress, Typography} from '@mui/material';
import MapOutlined from '@mui/icons-material/MapOutlined';

interface FloorLoaderProps {
    label?: string;
}

/** Shown in the middle of the screen while a floor map and its tables load. */
function FloorLoader({label = 'Loading floor plan'}: FloorLoaderProps): React.JSX.Element {
    return (
        <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, position: 'fixed', inset: 0, pointerEvents: 'none'}}>
            <Box sx={{position: 'relative', display: 'grid', placeItems: 'center'}}>
                <CircularProgress size={72} thickness={2.5} aria-label={label}/>
                <MapOutlined aria-hidden sx={{position: 'absolute', fontSize: 30, color: 'primary.main'}}/>
            </Box>
            <Typography variant='body1' color='text.secondary' aria-hidden>{label}…</Typography>
        </Box>
    );
}

export default FloorLoader;
