import {Snackbar} from '@mui/material';

import AppBanner from '@modules/app/components/AppBanner';

function FloorPlanNotice({message, onClose}: {message: string | null; onClose: () => void}) {
    return (
        <Snackbar
            open={!!message}
            autoHideDuration={3000}
            onClose={onClose}
            anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
        >
            <AppBanner severity='info' onClose={onClose}>{message}</AppBanner>
        </Snackbar>
    );
}

export default FloorPlanNotice;
