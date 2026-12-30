import {Snackbar} from '@mui/material';

import AppBanner from '@modules/app/components/AppBanner';
import {SNACKBAR_ABOVE_NAV_SX} from '@utils/layout/constants';

function FloorPlanNotice({message, onClose}: {message: string | null; onClose: () => void}) {
    return (
        <Snackbar
            open={!!message}
            autoHideDuration={3000}
            onClose={onClose}
            anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
            sx={SNACKBAR_ABOVE_NAV_SX}
        >
            <AppBanner severity='info' onClose={onClose}>{message}</AppBanner>
        </Snackbar>
    );
}

export default FloorPlanNotice;
