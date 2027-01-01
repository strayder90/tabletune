/** The team and its roles from the first click to the database. Everything but the database and the service that makes logins is real. */
import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import {openApp, savePerson, seedOrganization, type OpenApp} from '@/testing/openApp';

const world = vi.hoisted(() => ({db: undefined as unknown, signUp: vi.fn(), removeLogin: vi.fn()}));
const db = () => world.db as FakeFirestore;
let app: OpenApp;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));
vi.mock('@/services/identityToolkit', async (original) => ({
    ...await original<typeof import('@/services/identityToolkit')>(), signUpWithIdentityToolkit: world.signUp, deleteAuthAccount: world.removeLogin,
}));

const [READ, UPDATE, ALL] = [1, 4, 15];
const type = (name: RegExp, value: string) => fireEvent.change(screen.getByRole('textbox', {name}), {target: {value}});
const topDialog = () => within(screen.getAllByRole('dialog').at(-1)!);
const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

async function press(name: string | RegExp, within_ = within(document.body)) {
    await act(async () => { fireEvent.click(within_.getByRole('button', {name})); });
    await app.settle();
}

async function fillIn() {
    type(/First Name/, 'Nina');
    type(/Last Name/, 'Novak');
    type(/Email/, 'nina');
    fireEvent.change(screen.getByLabelText(/^Password/, {selector: 'input'}), {target: {value: 'Sunny-Harbour-42'}});
    fireEvent.mouseDown(screen.getByRole('combobox', {name: /^Role \*|^Role$/}));
    fireEvent.click(screen.getByRole('option', {name: /Hostess/}));
    await press(/^Venues/);
    fireEvent.click(screen.getAllByText('Night Club').at(-1)!);
}

beforeEach(() => {
    world.db = createFakeFirestore();
    world.signUp.mockReset().mockResolvedValue({localId: 'nina', idToken: 'token'});
    world.removeLogin.mockReset().mockResolvedValue(undefined);
    seedOrganization(db());
});

describe('a new team member', () => {
    test('gets a login and an entry of this organization with the chosen role and venue', async () => {
        app = await openApp('/admin/staff/add');
        await fillIn();
        await press('Create');
        await noDialog();

        expect(world.signUp).toHaveBeenCalledWith(expect.stringMatching(/^nina@/), 'Sunny-Harbour-42');
        expect(db().read('users/nina')).toMatchObject({organizationId: 'org', firstName: 'Nina', role: 'hostess', venueIds: ['club'], isActive: true, createdBy: 'olga'});
        // The password goes to the login service alone.
        expect(JSON.stringify(db().read('users/nina'))).not.toContain('Sunny-Harbour-42');
    });

    test('can be given venues with the keyboard', async () => {
        app = await openApp('/admin/staff/add');
        await fillIn();
        fireEvent.keyDown(screen.getByRole('checkbox', {name: 'Harbour Bar'}), {key: 'Enter'});
        fireEvent.keyDown(screen.getByRole('checkbox', {name: 'Night Club'}), {key: 'Tab'});
        await press('Create');
        await noDialog();

        expect(db().read('users/nina')?.venueIds).toEqual(expect.arrayContaining(['bar', 'club']));
    });

    test('whose entry cannot be saved does not keep a login that leads nowhere', async () => {
        app = await openApp('/admin/staff/add');
        await fillIn();
        db().refuseSaves('permission-denied');
        await press('Create');

        expect(world.removeLogin).toHaveBeenCalledWith('token');
        expect(db().read('users/nina')).toBeUndefined();
        expect(screen.getAllByRole('dialog').length).toBeGreaterThan(0);
    });
});

describe('somebody of the team', () => {
    beforeEach(() => savePerson(db(), 'mia', 'hostess', {permissions: {reservations: READ}}));

    test('is changed without losing their role or venues', async () => {
        app = await openApp('/admin/staff/mia/edit');
        type(/Last Name/, 'Miller');
        await press('Save');
        await noDialog();

        expect(db().read('users/mia')).toMatchObject({lastName: 'Miller', role: 'hostess', roleId: 'of-mia', venueIds: ['bar', 'club'], updatedBy: 'olga'});
    });

    test('who owns the organization stays its owner', async () => {
        app = await openApp('/admin/staff/olga/edit');
        type(/Last Name/, 'Miller');
        await press('Save');
        await noDialog();

        expect(db().read('users/olga')).toMatchObject({lastName: 'Miller', role: 'venue_owner'});
    });

    test('from before there were role documents keeps the role when something else changes', async () => {
        db().colleague.save('users/mia', {roleId: null});
        app = await openApp('/admin/staff/mia/edit');
        type(/Last Name/, 'Miller');
        await press('Save');
        await noDialog();

        expect(db().read('users/mia')).toMatchObject({lastName: 'Miller', role: 'hostess'});
    });

    test('a link to somebody who is not in the team shows the list alone', async () => {
        db().colleague.save('users/mia', {createdBy: 'gone', updatedBy: 'gone'});
        app = await openApp('/admin/staff/nobody/details');

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(screen.getAllByText('Mia Member').length).toBeGreaterThan(0);
    });

    test('is removed after a question', async () => {
        app = await openApp('/admin/staff/mia/edit');
        await press('Delete');
        await press('Cancel', topDialog());
        expect(db().read('users/mia')).toBeDefined();
        await waitFor(() => expect(screen.queryByText('Delete User?')).not.toBeInTheDocument());
        await press('Delete');
        await press('Delete', topDialog());
        await noDialog();

        expect(db().read('users/mia')).toBeUndefined();
        expect(screen.queryByText('Mia Member')).not.toBeInTheDocument();
    });

    test('stays in the list when the removal is refused, and the person is told', async () => {
        app = await openApp('/admin/staff/mia/edit');
        await press('Delete');
        db().refuseSaves('permission-denied');
        await press('Delete', topDialog());

        expect(db().read('users/mia')).toBeDefined();
        expect(screen.getByText('You don’t have access')).toBeInTheDocument();
    });

    test('of another organization is not listed and cannot be opened', async () => {
        db().colleague.save('users/foe', {...db().read('users/mia'), uid: 'foe', organizationId: 'rival', firstName: 'Foe'});
        app = await openApp('/admin/staff/foe/edit');

        await waitFor(() => expect(app.location().pathname).toBe('/admin/staff'));
        expect(screen.queryByText(/Foe/)).not.toBeInTheDocument();
    });

    test('who may only look at the team cannot add, change or remove anybody', async () => {
        db().colleague.save('roles/of-mia', {permissions: {staff: READ}});
        app = await openApp('/admin/staff', {as: 'mia'});
        expect(await screen.findByText('Olga Member')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Add User'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Edit user'})).not.toBeInTheDocument();

        await app.go('/admin/staff/olga/edit');
        await waitFor(() => expect(app.location().pathname).toBe('/admin/staff'));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
});

describe('a role', () => {
    test('is made with exactly the rights that are ticked, and given to somebody opens just those pages', async () => {
        app = await openApp('/admin/roles/add');
        type(/Role Name/, 'Night shift');
        await press(/^Events permissions/);
        fireEvent.click(screen.getByRole('checkbox', {name: 'Toggle Can view on Events'}));
        await press('Create');
        await noDialog();
        const role = db().list('roles').find(({name}) => name === 'Night shift')!;
        expect(role).toMatchObject({organizationId: 'org', createdBy: 'olga', permissions: {events: READ}});
        expect(Object.values(role.permissions as Record<string, number>).filter(Boolean)).toEqual([READ]);

        await app.close();
        savePerson(db(), 'mia', 'staff');
        db().colleague.save('users/mia', {roleId: role.id});
        app = await openApp('/operations/events', {as: 'mia'});
        expect(screen.queryByText(/No access/i)).not.toBeInTheDocument();
        await app.go('/operations/events/add');
        expect(await screen.findByText(/No access/i)).toBeInTheDocument();
    });

    test('with a name that is taken is refused', async () => {
        db().colleague.save('roles/night', {organizationId: 'org', name: 'Night shift', description: '', permissions: {}, capabilities: {}});
        app = await openApp('/admin/roles/add');
        type(/Role Name/, 'night SHIFT');
        await press(/^Events permissions/);
        fireEvent.click(screen.getByRole('checkbox', {name: 'Toggle Can view on Events'}));
        await press('Create');

        expect(screen.getByText('A role with this name already exists.')).toBeInTheDocument();
        expect(db().list('roles').filter(({name}) => /night shift/i.test(name as string))).toHaveLength(1);
    });

    test('that loses a right takes it from everybody who has the role', async () => {
        savePerson(db(), 'mia', 'staff', {permissions: {events: READ | UPDATE, reservations: READ}});
        app = await openApp('/admin/roles/of-mia/edit');
        fireEvent.click(screen.getByRole('checkbox', {name: 'Toggle Can update on Events'}));
        await press('Save');
        await noDialog();
        expect(db().read('roles/of-mia')?.permissions).toMatchObject({events: READ, reservations: READ});
    });

    test('that somebody still has cannot be deleted, and the form says why', async () => {
        savePerson(db(), 'mia', 'staff', {permissions: {events: ALL}});
        app = await openApp('/admin/roles/of-mia/edit');
        await press('Delete');

        expect(screen.getByRole('alert')).toHaveTextContent('1 person has this role.');
        expect(screen.queryByText('Delete Role?')).not.toBeInTheDocument();
        expect(db().read('roles/of-mia')).toBeDefined();
    });

    test('that cannot be saved stays open with what was entered and the reason', async () => {
        savePerson(db(), 'mia', 'hostess', {permissions: {reservations: READ}});
        db().colleague.save('roles/of-mia', {name: 'Door'});
        app = await openApp('/admin/roles/of-mia/edit');
        type(/Role Name/, 'Front door');
        db().refuseSaves('unavailable');
        await press('Save');

        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.getByRole('textbox', {name: /Role Name/})).toHaveValue('Front door');
        expect(db().read('roles/of-mia')?.name).toBe('Door');
    });

    test('that is new and refused is kept in the form, and is not in the list', async () => {
        app = await openApp('/admin/roles/add');
        type(/Role Name/, 'Night shift');
        fireEvent.click(screen.getAllByRole('checkbox')[0]!);
        db().refuseSaves('unavailable');
        await press('Create');

        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.getByRole('textbox', {name: /Role Name/})).toHaveValue('Night shift');
        expect(db().list('roles').filter(({name}) => name === 'Night shift')).toEqual([]);
    });
});
