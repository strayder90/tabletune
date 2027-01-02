import {Box} from '@mui/material';
import BlockOutlined from '@mui/icons-material/BlockOutlined';

import ErrorState from '@modules/app/components/ErrorState';
import {useDashboardActions} from '@modules/dashboard/hooks/useDashboardActions';
import ErrorBanner from '@modules/app/components/ErrorBanner';

interface AccountOffScreenProps {
    /**
     * `noProfile` was deleted, so nobody can turn it on again, or never belonged to an organization. `ended` and `paused` stop
     * the whole team, and are for everybody but the main owner.
     */
    reason?: keyof typeof TEXTS;
}

const TEXTS = {
    turnedOff: {
        title: 'Your account is turned off',
        description: 'Ask the owner or a manager of your venue to turn it on again.',
    },
    noProfile: {
        title: 'Your account has no access',
        description: 'This login belongs to no venue. If you work in one, your account was removed: ask its owner. If you are new, send us your request on our website, and we will email you when you can start.',
    },
    ended: {
        title: 'The free trial has ended',
        description: 'Ask the owner of your venue to choose a plan. This page opens by itself as soon as the plan is on, and nothing you saved is lost.',
    },
    paused: {
        title: 'TableTune is paused',
        description: 'Ask the owner of your venue to contact us. This page opens by itself as soon as TableTune is on again, and nothing you saved is lost.',
    },
};

/** What somebody sees who cannot use the app at all, and why. Without it every page would only say "no access". */
function AccountOffScreen({reason = 'turnedOff'}: AccountOffScreenProps) {
    const {handleLogout, logoutError} = useDashboardActions();

    return (
        <Box sx={{display: 'flex', flexDirection: 'column', minHeight: ['100vh', '100dvh']}}>
            {logoutError && <ErrorBanner error={logoutError} />}
            <ErrorState
                icon={<BlockOutlined sx={{fontSize: {xs: 36, md: 44}}} />}
                {...TEXTS[reason]}
                primaryAction={{label: 'Log Out', onClick: () => { void handleLogout(); }}}
            />
        </Box>
    );
}

export default AccountOffScreen;
