import {Box} from '@mui/material';
import BlockOutlined from '@mui/icons-material/BlockOutlined';

import AppBanner from '@modules/app/components/AppBanner';
import ErrorState from '@modules/app/components/ErrorState';
import {useDashboardActions} from '@modules/dashboard/hooks/useDashboardActions';

/** What somebody sees whose account was switched off. Without it every page would only say "no access". */
function AccountOffScreen() {
    const {handleLogout, logoutError} = useDashboardActions();

    return (
        <Box sx={{display: 'flex', flexDirection: 'column', minHeight: ['100vh', '100dvh']}}>
            {logoutError && <AppBanner severity='error'>{logoutError}</AppBanner>}
            <ErrorState
                icon={<BlockOutlined sx={{fontSize: {xs: 36, md: 44}}} />}
                title='Your account is turned off'
                description='Ask the owner or a manager of your venue to turn it on again.'
                primaryAction={{label: 'Log Out', onClick: () => { void handleLogout(); }}}
            />
        </Box>
    );
}

export default AccountOffScreen;
