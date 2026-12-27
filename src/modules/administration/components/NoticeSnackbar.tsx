import {Snackbar} from '@mui/material';

import type {Notice} from '@modules/administration/types';
import AppBanner from '@modules/app/components/AppBanner';
import {useLastShown} from '@/hooks/useLastShown';

interface NoticeSnackbarProps {
    notice: Notice | undefined;
    onClose: () => void;
}

/** Says how a change went. It floats above the page, because the details of the customer can still be open. */
function NoticeSnackbar({notice, onClose}: NoticeSnackbarProps) {
    const lastNotice = useLastShown(notice);

    return (
        <Snackbar
            key={lastNotice?.text}
            open={Boolean(notice)}
            // A warning asks for something to be done, so it stays until it is closed.
            autoHideDuration={lastNotice?.severity === 'success' ? 6000 : null}
            onClose={(_event, reason) => { if (reason !== 'clickaway') onClose(); }}
            anchorOrigin={{vertical: 'top', horizontal: 'center'}}
            sx={{maxWidth: 560}}
        >
            <AppBanner severity={lastNotice?.severity ?? 'success'} onClose={onClose} sx={{width: '100%'}}>{lastNotice?.text}</AppBanner>
        </Snackbar>
    );
}

export default NoticeSnackbar;
