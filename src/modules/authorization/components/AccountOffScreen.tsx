import {Box} from '@mui/material';
import BlockOutlined from '@mui/icons-material/BlockOutlined';

import AppBanner from '@modules/app/components/AppBanner';
import ErrorState from '@modules/app/components/ErrorState';
import {useDashboardActions} from '@modules/dashboard/hooks/useDashboardActions';

interface AccountOffScreenProps {
    /** `removed` was deleted, so nobody can turn it on again. `notApproved` never belonged to an organization. */
    reason?: keyof typeof TEXTS;
}

const TEXTS = {
    turnedOff: {
        title: 'Your account is turned off',
        description: 'Ask the owner or a manager of your venue to turn it on again.',
    },
    removed: {
        title: 'Your account was removed',
        description: 'You no longer have access to this venue. If this is a mistake, its owner can add you again with a new email address.',
    },
    notApproved: {
        title: 'Your account is not ready yet',
        description: 'No organization belongs to this login. Send us your request on our website, and we will email you when you can start.',
    },
};

/** What somebody sees whose account was switched off, deleted or never approved. Without it every page would only say "no access". */
function AccountOffScreen({reason = 'turnedOff'}: AccountOffScreenProps) {
    const {handleLogout, logoutError} = useDashboardActions();

    return (
        <Box sx={{display: 'flex', flexDirection: 'column', minHeight: ['100vh', '100dvh']}}>
            {logoutError && <AppBanner severity='error'>{logoutError}</AppBanner>}
            <ErrorState
                icon={<BlockOutlined sx={{fontSize: {xs: 36, md: 44}}} />}
                {...TEXTS[reason]}
                primaryAction={{label: 'Log Out', onClick: () => { void handleLogout(); }}}
            />
        </Box>
    );
}

export default AccountOffScreen;
