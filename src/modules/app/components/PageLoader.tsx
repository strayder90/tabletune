import {Box} from '@mui/material';
import {useLocation} from 'react-router-dom';

import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import OverviewHeading from '@modules/app/components/OverviewHeading';
import PageHeader from '@modules/app/components/PageHeader';
import {wasSignedIn} from '@redux/authentication/signInHint';

interface PageLoaderProps {
    /** True once Firebase has confirmed it. Before that, the last visit is the best guess, so that a guest sees no heading. */
    isSignedIn?: boolean;
}

/**
 * Shown while the guards still check who may open a page. The two pages the app starts on already have their heading then. It is
 * plain text that says nothing about the account: everything else waits for the guards.
 */
function PageLoader({isSignedIn = wasSignedIn}: PageLoaderProps): React.JSX.Element {
    const {pathname} = useLocation();

    return (
        <>
            {isSignedIn && pathname.startsWith('/venues') && (
                // As long as the text that follows, which only puts the number of venues in place of "Loading".
                <PageHeader title='Venues' helper='Loading venues — select one to manage' />
            )}
            {isSignedIn && pathname === '/dashboard' && (
                // Where it stands on the page itself. Larger screens have a bar above it, which needs the name of the user.
                <Box sx={{display: {xs: 'block', sm: 'none'}, px: 2, pt: 'calc(40px + env(safe-area-inset-top))'}}>
                    <OverviewHeading />
                </Box>
            )}
            <LoadingSpinner />
        </>
    );
}

export default PageLoader;
