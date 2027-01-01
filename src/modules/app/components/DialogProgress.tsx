import {LinearProgress} from '@mui/material';

/** Progress along the top edge of an `AppDialog`. */
function DialogProgress() {
    return <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />;
}

export default DialogProgress;
