import {useState} from 'react';
import {Box, Button, IconButton} from '@mui/material';
import Close from '@mui/icons-material/Close';

import AppBanner from '@modules/app/components/AppBanner';
import {useConnection} from '@/hooks/useConnection';
import {staleReads} from '@/utils/react-query/staleReads';
import {SNACKBAR_ABOVE_NAV_SX} from '@utils/layout/constants';

const TEXTS = {
    offline: 'You are offline. What you see may be out of date, and changes may not be saved.',
    stale: 'The latest data could not be loaded. What you see may be out of date.',
};

/** Says that a page can show something old. It stays until the connection is back or somebody closes it, and never covers a dialog. */
function ConnectionNotice() {
    const connection = useConnection();
    const [closed, setClosed] = useState<typeof connection>('ok');

    // Once the connection is back, the next loss is news again.
    if (connection === 'ok' && closed !== 'ok') setClosed('ok');

    if (connection === 'ok' || closed === connection) return null;

    return (
        <Box sx={{
            position: 'fixed', ...SNACKBAR_ABOVE_NAV_SX, left: {xs: 8, sm: 24}, right: {xs: 8, sm: 24}, zIndex: 'appBar',
            display: 'flex', justifyContent: 'center', pointerEvents: 'none', '& > *': {pointerEvents: 'auto'},
        }}>
            <AppBanner
                severity='warning'
                role='status'
                action={(
                    <>
                        {connection === 'stale' && <Button color='inherit' onClick={staleReads.refetch}>Retry</Button>}
                        <IconButton aria-label='Close' color='inherit' onClick={() => setClosed(connection)} sx={{width: 44, height: 44}}><Close /></IconButton>
                    </>
                )}
            >
                {TEXTS[connection]}
            </AppBanner>
        </Box>
    );
}

export default ConnectionNotice;
