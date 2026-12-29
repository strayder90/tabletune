import type {QueryClient} from '@tanstack/react-query';

import {closeLiveQueries} from '@/hooks/liveQuery';
import {userKeys, venueKeys} from '@/hooks/queryKeys';
import {getUser} from '@/services/users';
import {getVenuesByIds, getVenuesByOwner} from '@/services/venues';
import {initializeAuthState, teardownAuthStateListener} from '@redux/authentication/authenticationActions';
import {saveSignInHint} from '@redux/authentication/signInHint';
import type {store} from '@redux/store';
import type {AuthenticationState} from '@redux/authentication/types';
import type {AppUser} from '@/types/firestore';
import {isStaffRole} from '@utils/roleUtils';

/** Side by side with the organization. The same reads as `useVenuesQuery`, which finds them here instead of starting its own. */
function loadVenues(client: QueryClient, uid: string): void {
    // Nothing is left of it when somebody else took over meanwhile.
    const profile = client.getQueryData<AppUser | null>(userKeys.detail(uid));

    if (profile?.role === 'venue_owner') {
        void client.prefetchQuery({queryKey: venueKeys.byOwner(uid), queryFn: () => getVenuesByOwner(uid)});
    } else if (isStaffRole(profile?.role) && profile?.venueIds?.length) {
        const {venueIds} = profile;

        void client.prefetchQuery({queryKey: venueKeys.byIds(venueIds), queryFn: () => getVenuesByIds(venueIds)});
    }
}

/** Register before React subscribes so the previous user's data is gone before a new page renders. */
export function startSession(appStore: typeof store, client: QueryClient): () => void {
    let previousUid: string | undefined;
    let savedHint: boolean | undefined;

    const unsubscribe = appStore.subscribe(() => {
        const {user, isAuthenticated, authInitialized}: AuthenticationState = appStore.getState().authentication;
        const uid = user?.uid;

        // Until Firebase has answered, the hint of the last visit stays: the app may be closed before that.
        if (authInitialized && isAuthenticated !== savedHint) {
            savedHint = isAuthenticated;
            saveSignInHint(isAuthenticated);
        }

        if (uid === previousUid) return;

        if (previousUid) {
            closeLiveQueries(client);
            client.clear();
        }

        previousUid = uid;

        // The guards share this request through useUser and decide which pages may open.
        if (uid) {
            void client.prefetchQuery({queryKey: userKeys.detail(uid), queryFn: () => getUser(uid)}).then(() => { loadVenues(client, uid); });
        }
    });

    void appStore.dispatch(initializeAuthState());

    return () => {
        unsubscribe();
        teardownAuthStateListener();
    };
}
