import type {QueryClient} from '@tanstack/react-query';

import {closeLiveQueries, openLiveQuery} from '@/hooks/liveQuery';
import {activeFloorMapSource, currentEventsSource, floorMapTablesSource} from '@/hooks/liveSources';
import {roleKeys, userKeys, venueKeys} from '@/hooks/queryKeys';
import {getRole} from '@/services/roles';
import {getUser} from '@/services/users';
import {getVenuesByIds, getVenuesByOwner} from '@/services/venues';
import {initializeAuthState, teardownAuthStateListener} from '@redux/authentication/authenticationActions';
import {saveSignInHint} from '@redux/authentication/signInHint';
import {selectSelectedVenueId} from '@redux/venue/venueSelectors';
import type {store} from '@redux/store';
import type {AuthenticationState} from '@redux/authentication/types';
import type {AppUser, Venue} from '@/types/firestore';
import {isAccountOff, isStaffRole} from '@utils/roleUtils';

/** The pages that begin with tonight's floor. */
const SHOWS_FLOOR = /^\/(dashboard|operations\/(schedule|reservations\/floor))(\/|$)/;

/**
 * Side by side with the organization. The same reads as `useVenuesQuery`, which finds them here instead of starting its own.
 * Answers with the venues that this person may work in.
 */
async function loadVenues(client: QueryClient, uid: string): Promise<Venue[]> {
    // Nothing is left of it when somebody else took over meanwhile.
    const profile = client.getQueryData<AppUser | null>(userKeys.detail(uid));

    if (!profile || isAccountOff(profile)) return [];

    const {role, venueIds, organizationId} = profile;
    const source = role === 'venue_owner'
        ? {queryKey: venueKeys.byOwner(uid), queryFn: () => getVenuesByOwner(uid)}
        : isStaffRole(role) && venueIds?.length
            ? {queryKey: venueKeys.byIds(venueIds), queryFn: () => getVenuesByIds(venueIds)}
            : null;

    if (!source) return [];

    await client.prefetchQuery<Venue[]>(source);

    // Reuse only full documents from the current profile's successful list. Never revive a cleared or invalidated result.
    const list = client.getQueryState<Venue[]>(source.queryKey);

    if (!organizationId || client.getQueryData(userKeys.detail(uid)) !== profile || list?.status !== 'success' || list.isInvalidated) return [];

    const allowed = (list.data ?? []).filter((venue) => venue.id && venue.organizationId === organizationId
        && (role === 'venue_owner' ? venue.ownerId === uid : venueIds?.includes(venue.id)));

    for (const venue of allowed) {
        const key = venueKeys.detail(venue.id);

        if (!client.getQueryState(key)) client.setQueryData(key, venue, {updatedAt: list.dataUpdatedAt});
    }

    return allowed;
}

/**
 * Asks for the small things the opened page needs, while React is still on its way through the guards to it. Asked together
 * with the bookings of the day they would come after those, and the tables only after that.
 *
 * The venue of the last visit counts only if it is among the ones this person may work in. Otherwise the page finds out itself.
 */
async function openOperations(client: QueryClient, venue: Venue | undefined, isStillAt: (venue: Venue) => boolean): Promise<void> {
    if (!venue) return;

    void openLiveQuery(client, currentEventsSource(venue.organizationId));

    if (!venue.dayToDayBusiness || !SHOWS_FLOOR.test(window.location.pathname)) return;

    const floorMap = await openLiveQuery(client, activeFloorMapSource(venue.id, venue.organizationId));

    if (floorMap && isStillAt(venue)) void openLiveQuery(client, floorMapTablesSource(venue.id, floorMap.id));
}

/** The role decides which pages somebody may open. Owners have none: they may open all of them. */
function loadRole(client: QueryClient, uid: string): void {
    const profile = client.getQueryData<AppUser | null>(userKeys.detail(uid));
    const roleId = isStaffRole(profile?.role) && !isAccountOff(profile) ? profile?.roleId : null;

    if (roleId) void client.prefetchQuery({queryKey: roleKeys.detail(roleId), queryFn: () => getRole(roleId)});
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
            const isStillSignedIn = () => appStore.getState().authentication.user?.uid === uid;
            const isStillAt = ({id}: Venue) => isStillSignedIn() && selectSelectedVenueId(appStore.getState()) === id;

            void client.prefetchQuery({queryKey: userKeys.detail(uid), queryFn: () => getUser(uid)})
                .then(() => {
                    loadRole(client, uid);

                    return loadVenues(client, uid);
                })
                .then((venues) => {
                    const selectedId = selectSelectedVenueId(appStore.getState());

                    if (isStillSignedIn()) return openOperations(client, venues.find(({id}) => id === selectedId), isStillAt);
                });
        }
    });

    void appStore.dispatch(initializeAuthState());

    return () => {
        unsubscribe();
        teardownAuthStateListener();
    };
}
