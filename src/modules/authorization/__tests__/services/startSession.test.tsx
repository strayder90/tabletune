import {afterEach, beforeEach, expect, test, vi} from 'vitest';
import {render, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {useLiveQuery} from '@/hooks/liveQuery';
import {userKeys, venueKeys} from '@/hooks/queryKeys';
import {startSession} from '@modules/authorization/services/startSession';
import {readSignInHint} from '@redux/authentication/signInHint';
import {createAppStore} from '@redux/store';
import type {User} from '@redux/authentication/types';

const mocks = vi.hoisted(() => ({subscribe: vi.fn(), stop: vi.fn(), read: vi.fn(), owned: vi.fn(), assigned: vi.fn()}));

vi.mock('@/services/users', () => ({getUser: mocks.read}));
vi.mock('@/services/venues', () => ({getVenuesByOwner: mocks.owned, getVenuesByIds: mocks.assigned}));
vi.mock('@modules/authorization/services/authService', () => ({
    subscribeToAuthState: mocks.subscribe,
    mapFirebaseUserToAuthUser: (user: User) => user,
}));

const first = {uid: 'first', name: null, email: null};
const client = new QueryClient({defaultOptions: {queries: {retry: false, staleTime: 300000}}});
let notify: (user: User | null) => void;
let store: ReturnType<typeof createAppStore>;
let stop: () => void;

beforeEach(() => {
    vi.clearAllMocks();
    mocks.read.mockResolvedValue(null);
    mocks.owned.mockResolvedValue([{id: 'own'}]);
    mocks.assigned.mockResolvedValue([{id: 'venue-1'}]);
    mocks.subscribe.mockImplementation(callback => {
        notify = callback;
        return mocks.stop;
    });
    store = createAppStore();
    stop = startSession(store, client);
});

afterEach(() => {
    stop();
    client.clear();
    localStorage.clear();
});

test.each([null, first])('an old login on disk opens nothing, stays until Firebase answers and is then replaced (%j)', user => {
    const old = JSON.stringify({user: JSON.stringify({uid: 'old'}), isAuthenticated: 'true', authInitialized: 'true'});

    localStorage.setItem('persist:authentication', old);
    // Any other change of the state, as when the venue of the last visit comes back.
    store.dispatch({type: 'venue/setHasVenues', payload: true});
    expect(store.getState().authentication).toMatchObject({user: null, isAuthenticated: false, authInitialized: false});
    expect(localStorage.getItem('persist:authentication')).toBe(old);

    notify(user);
    expect(store.getState().authentication.user).toEqual(user);
    expect(mocks.read).not.toHaveBeenCalledWith('old');
    expect(localStorage.getItem('persist:authentication')).not.toContain('old');
    expect(readSignInHint()).toBe(user !== null);
});

test('shares the first profile read and does not repeat it for the same identity', async () => {
    expect(mocks.read).not.toHaveBeenCalled();
    notify(first);
    notify(first);
    await client.fetchQuery({queryKey: userKeys.detail(first.uid), queryFn: mocks.read});
    expect(mocks.read).toHaveBeenCalledExactlyOnceWith(first.uid);
});

test('an owner gets the venues they own as soon as the profile is there', async () => {
    mocks.read.mockResolvedValue({role: 'venue_owner'});
    notify(first);

    await waitFor(() => expect(client.getQueryData(venueKeys.byOwner(first.uid))).toEqual([{id: 'own'}]));
    expect(mocks.assigned).not.toHaveBeenCalled();
});

test('a team member gets only the venues they were given', async () => {
    mocks.read.mockResolvedValue({role: 'hostess', venueIds: ['venue-1']});
    notify(first);

    await waitFor(() => expect(client.getQueryData(venueKeys.byIds(['venue-1']))).toEqual([{id: 'venue-1'}]));
    expect(mocks.assigned).toHaveBeenCalledExactlyOnceWith(['venue-1']);
    expect(mocks.owned).not.toHaveBeenCalled();
});

test('reuses owned venue documents only within the current organization and preserves newer detail', async () => {
    const own = {id: 'main', organizationId: 'org', ownerId: first.uid};

    mocks.read.mockResolvedValue({role: 'venue_owner', organizationId: 'org'});
    mocks.owned.mockResolvedValue([own, {...own, id: 'existing'}, {...own, id: 'other', organizationId: 'foreign'}, {...own, id: 'wrong', ownerId: 'other'}]);
    client.setQueryData(venueKeys.detail('existing'), null);
    notify(first);

    await waitFor(() => expect(client.getQueryData(venueKeys.detail('main'))).toEqual(own));
    expect(client.getQueryState(venueKeys.detail('main'))?.dataUpdatedAt).toBe(client.getQueryState(venueKeys.byOwner(first.uid))?.dataUpdatedAt);
    expect(client.getQueryData(venueKeys.detail('existing'))).toBeNull();
    expect(client.getQueryData(venueKeys.detail('other'))).toBeUndefined();
    expect(client.getQueryData(venueKeys.detail('wrong'))).toBeUndefined();
});

test('a late venue response cannot populate the next session', async () => {
    const deferred = Promise.withResolvers<{id: string; organizationId: string}[]>();

    mocks.read.mockResolvedValueOnce({role: 'hostess', organizationId: 'org', venueIds: ['main']});
    mocks.assigned.mockReturnValueOnce(deferred.promise);
    notify(first);
    await waitFor(() => expect(mocks.assigned).toHaveBeenCalled());
    notify(null);
    deferred.resolve([{id: 'main', organizationId: 'org'}]);
    await new Promise(resolve => { setTimeout(resolve, 0); });
    expect(client.getQueryData(venueKeys.detail('main'))).toBeUndefined();
});

test('somebody who signs out before the profile arrives starts no venue read', async () => {
    let finish!: (profile: {role: string}) => void;

    mocks.read.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    notify(first);
    notify(null);
    finish({role: 'venue_owner'});
    await new Promise(resolve => { setTimeout(resolve, 0); });

    expect(mocks.owned).not.toHaveBeenCalled();
});

test.each([null, {...first, uid: 'second'}])('drops loaded data and outstanding reads on identity change to %j', async next => {
    let finish!: () => void;
    const pending = new Promise<void>(resolve => { finish = resolve; });

    mocks.read.mockReturnValueOnce(pending.then(() => first));
    notify(first);
    client.setQueryData(['guests'], ['Ana']);
    notify(first);
    expect(client.getQueryData(['guests'])).toEqual(['Ana']);
    notify(next);
    expect(client.getQueryData(['guests'])).toBeUndefined();
    finish();
    await pending;
    expect(client.getQueryState(userKeys.detail(first.uid))).toBeUndefined();
});

test('closes a live listener at logout even after its last page unmounted', () => {
    const leave = vi.fn();

    function Bookings() {
        useLiveQuery({queryKey: ['bookings'], read: async () => [], watch: () => leave, enabled: true});
        return null;
    }

    notify(first);
    const page = render(<QueryClientProvider client={client}><Bookings /></QueryClientProvider>);

    page.unmount();
    expect(leave).not.toHaveBeenCalled();
    notify(null);
    expect(leave).toHaveBeenCalledOnce();
});

test('stops the Firebase listener when the entry module is disposed', () => {
    expect(mocks.subscribe).toHaveBeenCalledOnce();
    stop();
    expect(mocks.stop).toHaveBeenCalledOnce();
});
