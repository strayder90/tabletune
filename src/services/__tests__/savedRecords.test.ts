/** What services read and save, seen in the database itself. Only the database is a double, and it applies the real filters. */
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {getEventFloorMapsByVenue} from '@/services/eventFloorMaps';
import {findOrCreateGuest, getGuestsByIds, updateGuest} from '@/services/guests';
import {createFloorMap, deleteFloorMap, getFloorMapsByOwner, updateFloorMap} from '@/services/floors';
import {getOrganizations} from '@/services/organizations';
import {ensurePermissions, getPermissions} from '@/services/permissions';
import {createRole, deleteRole, getRolesByOrganization} from '@/services/roles';
import {getOwners} from '@/services/users';
import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';

const world = vi.hoisted(() => ({db: undefined as unknown}));
const db = () => world.db as FakeFirestore;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));

const REFUSED = {code: 'permission-denied'};

beforeEach(() => { world.db = createFakeFirestore(); });

describe('the floor maps an owner makes during the setup', () => {
    const hall = {name: 'Hall', ownerId: 'ada', venueId: 'bar', createdBy: 'ada', updatedBy: 'ada'};

    test('are only their own, and only those of one venue when that is asked', async () => {
        await createFloorMap(hall);
        await createFloorMap({...hall, name: 'Roof', venueId: 'club'});
        await createFloorMap({...hall, name: 'Theirs', ownerId: 'ben'});

        expect((await getFloorMapsByOwner('ada')).map(({name}) => name)).toEqual(['Hall', 'Roof']);
        expect((await getFloorMapsByOwner('ada', 'club')).map(({name}) => name)).toEqual(['Roof']);
    });

    test('count as edited only after a change, and a change leaves the rest of the map alone', async () => {
        const id = await createFloorMap(hall);

        expect(await getFloorMapsByOwner('ada')).toMatchObject([{id, hasBeenUpdated: false}]);
        await updateFloorMap(id, {name: 'Great hall'});
        expect(await getFloorMapsByOwner('ada')).toMatchObject([{id, name: 'Great hall', venueId: 'bar', hasBeenUpdated: true}]);
    });

    test('one from before the dates were kept still shows, and does not count as edited', async () => {
        db().colleague.save('floorMaps/old', {ownerId: 'ada', name: 'Old', createdAt: null});
        expect(await getFloorMapsByOwner('ada')).toMatchObject([{name: 'Old', hasBeenUpdated: false}]);
    });

    test('a deleted one is gone, and only that one', async () => {
        const id = await createFloorMap(hall);

        await createFloorMap({...hall, name: 'Roof'});
        await deleteFloorMap(id);
        expect((await getFloorMapsByOwner('ada')).map(({name}) => name)).toEqual(['Roof']);
    });

    test('a refused change or deletion says so, and the map stays', async () => {
        const id = await createFloorMap(hall);

        db().refuseSaves('permission-denied');
        await expect(updateFloorMap(id, {name: 'Mine'})).rejects.toMatchObject(REFUSED);
        await expect(deleteFloorMap(id)).rejects.toMatchObject(REFUSED);
        expect(db().read(`floorMaps/${id}`)).toMatchObject({name: 'Hall'});
    });
});

describe('the roles of an organization', () => {
    const custom = (name: string, organizationId = 'org') => ({name, description: '', permissions: {reservations: 1}, capabilities: {}, organizationId, createdBy: 'ada'});

    test('the default ones come first and then the custom ones by name, without those of other organizations', async () => {
        for (const name of ['Waiter', 'Barkeeper']) await createRole(custom(name));
        await createRole(custom('Theirs', 'rival'));
        for (const kind of ['staff', 'manager']) db().colleague.save(`roles/org:${kind}`, {...custom(kind), kind});

        expect((await getRolesByOrganization('org')).map(({name}) => name)).toEqual(['manager', 'staff', 'Barkeeper', 'Waiter']);
    });

    test('a role is deleted only once nobody of the organization has it', async () => {
        const id = await createRole(custom('Waiter'));

        db().colleague.save('users/mia', {organizationId: 'org', roleId: id});
        db().colleague.save('users/foreign', {organizationId: 'rival', roleId: id});
        await expect(deleteRole(id, 'org')).rejects.toMatchObject({code: 'role-in-use'});
        expect(db().read(`roles/${id}`)).toBeDefined();

        db().colleague.save('users/mia', {roleId: null});
        await deleteRole(id, 'org');
        expect(db().read(`roles/${id}`)).toBeUndefined();
    });

    test('a refused creation or deletion says so and changes nothing', async () => {
        const id = await createRole(custom('Waiter'));

        db().refuseSaves('permission-denied');
        await expect(createRole(custom('Cook'))).rejects.toMatchObject(REFUSED);
        await expect(deleteRole(id, 'org')).rejects.toMatchObject(REFUSED);
        expect(db().list('roles').map(({name}) => name)).toEqual(['Waiter']);
    });
});

describe('the catalog of permissions', () => {
    const catalog = [
        {id: 'events', name: 'Events', description: '', groupId: 'operations', groupLabel: 'Operations', type: 'crud', resource: 'events', actions: 15},
        {id: 'reports', name: 'Reports', description: '', groupId: 'insight', groupLabel: 'Insight', type: 'capability', capability: 'analytics.view'},
    ] as unknown as Parameters<typeof ensurePermissions>[0];

    test('gets only what is missing, with what each entry allows', async () => {
        db().colleague.save('permissions/events', {id: 'events', name: 'Renamed by hand'});

        await expect(ensurePermissions(catalog)).resolves.toEqual({created: 1});
        await expect(ensurePermissions(catalog)).resolves.toEqual({created: 0});
        expect(await getPermissions()).toMatchObject([{id: 'events', name: 'Renamed by hand'}, {id: 'reports', capability: 'analytics.view'}]);
        expect(db().read('permissions/reports')).not.toHaveProperty('resource');
    });

    test('keeps the resource and its actions', async () => {
        await ensurePermissions(catalog);
        expect(db().read('permissions/events')).toMatchObject({resource: 'events', actions: 15});
        expect(db().read('permissions/events')).not.toHaveProperty('capability');
    });

    test('reads nothing when there is nothing to add', async () => {
        await expect(ensurePermissions([])).resolves.toEqual({created: 0});
        expect(db().takeReads()).toEqual([]);
    });
});

test('the copies of floor maps are those of this venue and this organization', async () => {
    db().colleague.save('eventFloorMaps/mine', {organizationId: 'org', venueId: 'bar'});
    db().colleague.save('eventFloorMaps/other-venue', {organizationId: 'org', venueId: 'club'});
    db().colleague.save('eventFloorMaps/other-organization', {organizationId: 'rival', venueId: 'bar'});

    expect((await getEventFloorMapsByVenue('bar', 'org')).map(({id}) => id)).toEqual(['mine']);
});

test('the list of owners leaves out their teams', async () => {
    db().colleague.save('users/ada', {role: 'venue_owner'});
    db().colleague.save('users/mia', {role: 'manager'});

    expect((await getOwners()).map(({id}) => id)).toEqual(['ada']);
});

describe('guests', () => {
    const ada = {organizationId: 'org', firstName: 'Ada', lastName: 'Kos', phoneNumber: '+381601234567', email: 'ada@example.com', createdBy: 'mia'} as
        Parameters<typeof findOrCreateGuest>[0];

    test('who come again are found by their phone, take the new name and keep their email when none is given', async () => {
        const id = await findOrCreateGuest(ada);

        await expect(findOrCreateGuest({...ada, lastName: 'Kovač', email: ' '})).resolves.toBe(id);
        expect(db().list('guestProfiles')).toMatchObject([{id, lastName: 'Kovač', email: 'ada@example.com'}]);
    });

    test('whose data is the same are not saved again', async () => {
        const {email: _email, ...withoutEmail} = ada;
        const id = await findOrCreateGuest(withoutEmail);
        const before = db().read(`guestProfiles/${id}`);

        await findOrCreateGuest(withoutEmail);
        expect(db().read(`guestProfiles/${id}`)).toBe(before);
    });

    test('without a phone number are never taken for somebody else', async () => {
        await findOrCreateGuest({...ada, phoneNumber: ''});
        await findOrCreateGuest({...ada, phoneNumber: ''});
        expect(db().list('guestProfiles')).toHaveLength(2);
    });

    test('of another organization with the same phone are somebody else', async () => {
        const [ours, theirs] = [await findOrCreateGuest(ada), await findOrCreateGuest({...ada, organizationId: 'rival'})];

        expect(ours).not.toBe(theirs);
        expect((await getGuestsByIds('org', [ours, theirs])).map(({id}) => id)).toEqual([ours]);
    });

    test('a lost connection is reported once, and not answered by asking for every guest on their own', async () => {
        const id = await findOrCreateGuest(ada);

        db().takeReads();
        db().refuseReads('unavailable');
        await expect(getGuestsByIds('org', [id])).rejects.toMatchObject({code: 'unavailable'});
        expect(db().takeReads()).toEqual([]);
    });

    test('a profile that is deleted while its name is copied leaves the bookings as they are', async () => {
        const id = await findOrCreateGuest(ada);
        const later = new Date(Date.now() + 7 * 86_400_000).toISOString();

        db().colleague.save('reservations/r1', {organizationId: 'org', venueId: 'bar', guestId: id, date: later, guestName: {firstName: 'Ada', lastName: 'Kos'}});
        const renaming = updateGuest(id, {lastName: 'Lee'});

        db().colleague.remove(`guestProfiles/${id}`);
        await renaming;
        await vi.waitFor(() => expect(db().takeReads()).toContain(`guestProfiles/${id}`));
        expect(db().read('reservations/r1')).toMatchObject({guestName: {lastName: 'Kos'}});
    });
});

test('the admin sees every customer with readable dates, or an error instead of an empty list', async () => {
    db().colleague.save('organizations/retro', {name: 'Retro', ownerId: 'retro', status: 'trial'});
    db().colleague.save('organizations/skyline', {name: 'Skyline', ownerId: 'skyline', status: 'active'});

    expect(await getOrganizations()).toMatchObject([
        {id: 'retro', name: 'Retro', createdAt: expect.stringMatching(/^\d{4}-.*Z$/) as string}, {id: 'skyline', status: 'active'},
    ]);
    db().refuseReads('permission-denied');
    await expect(getOrganizations()).rejects.toMatchObject(REFUSED);
});
