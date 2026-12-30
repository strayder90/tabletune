import type {QueryClient} from '@tanstack/react-query';

import {closeLiveQueries} from '@/hooks/liveQuery';
import {userKeys, venueKeys} from '@/hooks/queryKeys';
import {getUser} from '@/services/users';
import {getVenuesByIds, getVenuesByOwner} from '@/services/venues';
import {initializeAuthState, teardownAuthStateListener} from '@redux/authentication/authenticationActions';
import {saveSignInHint} from '@redux/authentication/signInHint';
import type {store} from '@redux/store';
import type {AuthenticationState} from '@redux/authentication/types';
import type {AppUser, Venue} from '@/types/firestore';
import {isStaffRole} from '@utils/roleUtils';

/** Side by side with the organization. The same reads as `useVenuesQuery`, which finds them here instead of starting its own. */
async function loadVenues(client: QueryClient, uid: string): Promise<void> {
    // Nothing is left of it when somebody else took over meanwhile.
    const profile = client.getQueryData<AppUser | null>(userKeys.detail(uid));

    if (!profile) return;

    const {role, venueIds, organizationId} = profile;
    const source = role === 'venue_owner'
        ? {queryKey: venueKeys.byOwner(uid), queryFn: () => getVenuesByOwner(uid)}
        : isStaffRole(role) && venueIds?.length
            ? {queryKey: venueKeys.byIds(venueIds), queryFn: () => getVenuesByIds(venueIds)}
            : null;

    if (!source) return;

    await client.prefetchQuery<Venue[]>(source);

    // Reuse only full documents from the current profile's successful list. Never revive a cleared or invalidated result.
    const list = client.getQueryState<Venue[]>(source.queryKey);

    if (!organizationId || client.getQueryData(userKeys.detail(uid)) !== profile || list?.status !== 'success' || list.isInvalidated) return;

    for (const venue of list.data ?? []) {
        if (!venue.id || venue.organizationId !== organizationId) continue;

        if (role === 'venue_owner' ? venue.ownerId !== uid : !venueIds?.includes(venue.id)) continue;
        const key = venueKeys.detail(venue.id);

        if (!client.getQueryState(key)) client.setQueryData(key, venue, {updatedAt: list.dataUpdatedAt});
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
            void client.prefetchQuery({queryKey: userKeys.detail(uid), queryFn: () => getUser(uid)}).then(() => loadVenues(client, uid));
        }
    });

    void appStore.dispatch(initializeAuthState());

    return () => {
        unsubscribe();
        teardownAuthStateListener();
    };
}
