import {Box} from '@mui/material';
import BlockOutlined from '@mui/icons-material/BlockOutlined';

import AppBanner from '@modules/app/components/AppBanner';
import ErrorState from '@modules/app/components/ErrorState';
import {useDashboardActions} from '@modules/dashboard/hooks/useDashboardActions';

interface AccountOffScreenProps {
    /** The account was deleted, so nobody can turn it on again. */
    isRemoved?: boolean;
}

/** What somebody sees whose account was switched off or deleted. Without it every page would only say "no access". */
function AccountOffScreen({isRemoved = false}: AccountOffScreenProps) {
    const {handleLogout, logoutError} = useDashboardActions();

    return (
        <Box sx={{display: 'flex', flexDirection: 'column', minHeight: ['100vh', '100dvh']}}>
            {logoutError && <AppBanner severity='error'>{logoutError}</AppBanner>}
            <ErrorState
                icon={<BlockOutlined sx={{fontSize: {xs: 36, md: 44}}} />}
                title={isRemoved ? 'Your account was removed' : 'Your account is turned off'}
                description={isRemoved
                    ? 'You no longer have access to this venue. If this is a mistake, its owner can add you again with a new email address.'
                    : 'Ask the owner or a manager of your venue to turn it on again.'}
                primaryAction={{label: 'Log Out', onClick: () => { void handleLogout(); }}}
            />
        </Box>
    );
}

export default AccountOffScreen;
