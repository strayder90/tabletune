import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {render, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {closeLiveQueries, useLiveQuery} from '@/hooks/liveQuery';
import {eventKeys, floorMapKeys, roleKeys, tableKeys, userKeys, venueKeys} from '@/hooks/queryKeys';
import {startSession} from '@modules/authorization/services/startSession';
import {readSignInHint} from '@redux/authentication/signInHint';
import {createAppStore} from '@redux/store';
import type {User} from '@redux/authentication/types';

const mocks = vi.hoisted(() => ({
    subscribe: vi.fn(), stop: vi.fn(), read: vi.fn(), owned: vi.fn(), assigned: vi.fn(), role: vi.fn(),
    events: vi.fn(), floorMap: vi.fn(), tables: vi.fn(),
}));

vi.mock('@/services/users', () => ({getUser: mocks.read}));
vi.mock('@/services/venues', () => ({getVenuesByOwner: mocks.owned, getVenuesByIds: mocks.assigned}));
vi.mock('@/services/roles', () => ({getRole: mocks.role}));
vi.mock('@/services/events', () => ({getCurrentEvents: vi.fn(), watchCurrentEvents: mocks.events}));
vi.mock('@/services/floorMaps', () => ({getActiveFloorMap: vi.fn(), watchActiveFloorMap: mocks.floorMap}));
vi.mock('@/services/tables', () => ({getTablesByFloorMap: vi.fn(), watchTablesByFloorMap: mocks.tables}));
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
    closeLiveQueries(client);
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

test('keeps the details of the venues a team member may work in, and of no other', async () => {
    mocks.read.mockResolvedValue({role: 'hostess', organizationId: 'org', venueIds: ['venue-1']});
    mocks.assigned.mockResolvedValue([{id: 'venue-1', organizationId: 'org'}, {id: 'venue-2', organizationId: 'org'}]);
    notify(first);

    await waitFor(() => expect(client.getQueryData(venueKeys.detail('venue-1'))).toEqual({id: 'venue-1', organizationId: 'org'}));
    expect(client.getQueryData(venueKeys.detail('venue-2'))).toBeUndefined();
});

test('a team member without a venue asks for none, and for no events either', async () => {
    mocks.read.mockResolvedValue({role: 'hostess', organizationId: 'org', venueIds: []});
    notify(first);

    await waitFor(() => expect(client.getQueryData(userKeys.detail(first.uid))).toBeDefined());
    await new Promise(resolve => { setTimeout(resolve, 0); });
    expect(mocks.assigned).not.toHaveBeenCalled();
    expect(mocks.owned).not.toHaveBeenCalled();
    expect(mocks.events).not.toHaveBeenCalled();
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

describe('the data of the first page', () => {
    const main = {id: 'main', organizationId: 'org', ownerId: first.uid, dayToDayBusiness: true};
    const owner = {id: first.uid, role: 'venue_owner', organizationId: 'org'};
    const leave = vi.fn();
    const answers = (value: unknown) => () => (report: (value: unknown) => void) => {
        report(value);

        return leave;
    };
    const settle = () => new Promise((resolve) => { setTimeout(resolve, 0); });
    const openAt = async (path: string, venueId = 'main') => {
        window.history.replaceState(null, '', path);
        store.dispatch({type: 'venue/selectVenue', payload: venueId});
        notify(first);
        await settle();
    };

    beforeEach(() => {
        mocks.read.mockResolvedValue(owner);
        mocks.owned.mockResolvedValue([main]);
        mocks.events.mockImplementation(answers([{id: 'party'}]));
        mocks.floorMap.mockImplementation(answers({id: 'floor'}));
        mocks.tables.mockImplementation(answers([{id: 't1'}]));
    });

    afterEach(() => window.history.replaceState(null, '', '/'));

    test.each(['/dashboard', '/operations/schedule', '/operations/reservations/floor/floor'])('is asked for before %s is on the screen', async (path) => {
        await openAt(path);

        expect(client.getQueryData(eventKeys.current('org'))).toEqual([{id: 'party'}]);
        expect(client.getQueryData(floorMapKeys.active('main', 'org'))).toEqual({id: 'floor'});
        expect(client.getQueryData(tableKeys.byFloorMap('main', 'floor'))).toEqual([{id: 't1'}]);
    });

    test('leaves out the floor where no page shows it, and for a venue that only has events', async () => {
        await openAt('/operations/reservations');
        expect(mocks.events).toHaveBeenCalledExactlyOnceWith('org');

        notify(null);
        mocks.owned.mockResolvedValue([{...main, dayToDayBusiness: false}]);
        await openAt('/dashboard');
        expect(mocks.events).toHaveBeenCalledTimes(2);
        expect(mocks.floorMap).not.toHaveBeenCalled();
    });

    // The venue of the last visit is on the disk of the device, where anybody can change it, or somebody else used it before.
    test.each([
        ['is not theirs', owner, [main], 'foreign'],
        ['belongs to another organization by now', owner, [{...main, organizationId: 'other'}], 'main'],
        ['was taken from them', {...owner, role: 'hostess', venueIds: ['second']}, [], 'main'],
        ['they lost with their account', {...owner, id: 'maria', role: 'hostess', venueIds: ['main'], isActive: false}, [main], 'main'],
    ])('is not asked for at a venue that %s', async (_case, profile, venues, selected) => {
        mocks.read.mockResolvedValue(profile);
        mocks.owned.mockResolvedValue(venues);
        mocks.assigned.mockResolvedValue(venues);
        await openAt('/dashboard', selected);

        for (const watch of [mocks.events, mocks.floorMap, mocks.tables]) expect(watch).not.toHaveBeenCalled();
    });

    test('stops with a logout in between, and nothing of it stays for the next person', async () => {
        let findFloor!: (floorMap: {id: string}) => void;

        mocks.floorMap.mockImplementation(() => (report: typeof findFloor) => {
            findFloor = report;

            return leave;
        });
        await openAt('/dashboard');
        findFloor({id: 'floor'});
        notify(null);
        await settle();

        expect(mocks.tables).not.toHaveBeenCalled();
        expect(leave).toHaveBeenCalledTimes(2);
        expect(client.getQueryData(eventKeys.current('org'))).toBeUndefined();
    });

    test('leaves out the tables of a venue that somebody left while its floor was loading', async () => {
        let findFloor!: (floorMap: {id: string}) => void;

        mocks.floorMap.mockImplementation(() => (report: typeof findFloor) => {
            findFloor = report;

            return leave;
        });
        await openAt('/dashboard');
        store.dispatch({type: 'venue/selectVenue', payload: 'second'});
        findFloor({id: 'floor'});
        await settle();

        expect(mocks.tables).not.toHaveBeenCalled();
    });

    test('is not asked for when somebody signs out while their venues load', async () => {
        const venues = Promise.withResolvers<typeof main[]>();

        mocks.owned.mockReturnValue(venues.promise);
        await openAt('/dashboard');
        notify(null);
        venues.resolve([main]);
        await settle();

        expect(mocks.events).not.toHaveBeenCalled();
    });
});

test('reads the role of a team member side by side with the venues, and none for an owner', async () => {
    mocks.assigned.mockReturnValue(new Promise(() => undefined));
    mocks.role.mockResolvedValue({id: 'org:hostess'});
    mocks.read.mockResolvedValue({role: 'hostess', roleId: 'org:hostess', venueIds: ['venue-1']});
    notify(first);
    await waitFor(() => expect(client.getQueryData(roleKeys.detail('org:hostess'))).toEqual({id: 'org:hostess'}));

    mocks.role.mockClear();
    mocks.read.mockResolvedValue({role: 'venue_owner', roleId: 'org:hostess'});
    notify({...first, uid: 'owner'});
    await waitFor(() => expect(mocks.owned).toHaveBeenCalled());
    expect(mocks.role).not.toHaveBeenCalled();
});

test('stops the Firebase listener when the entry module is disposed', () => {
    expect(mocks.subscribe).toHaveBeenCalledOnce();
    stop();
    expect(mocks.stop).toHaveBeenCalledOnce();
});
