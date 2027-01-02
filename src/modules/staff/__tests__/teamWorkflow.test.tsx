/** The team and its roles from the first click to the database. Everything but the database and the service that makes logins is real. */
import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {FirestoreServiceError} from '@/services/errors';
import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import {openApp, savePerson, seedOrganization, type OpenApp} from '@/testing/openApp';

const world = vi.hoisted(() => ({db: undefined as unknown, signUp: vi.fn(), removeLogin: vi.fn(), email: vi.fn()}));
const db = () => world.db as FakeFirestore;
let app: OpenApp;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));
vi.mock('@/services/identityToolkit', async (original) => ({
    ...await original<typeof import('@/services/identityToolkit')>(), signUpWithIdentityToolkit: world.signUp, deleteAuthAccount: world.removeLogin,
    sendPasswordEmail: world.email,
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
    type(/Email/, 'nina@gmail.com');
    fireEvent.mouseDown(screen.getByRole('combobox', {name: /^Role \*|^Role$/}));
    fireEvent.click(screen.getByRole('option', {name: /Hostess/}));
    await press(/^Venues/);
    fireEvent.click(screen.getAllByText('Night Club').at(-1)!);
}

beforeEach(() => {
    world.db = createFakeFirestore();
    world.signUp.mockReset().mockResolvedValue({localId: 'nina', idToken: 'token'});
    world.removeLogin.mockReset().mockResolvedValue(undefined);
    world.email.mockReset().mockResolvedValue(undefined);
    seedOrganization(db());
});

describe('a new team member', () => {
    test('gets a login and an entry of this organization with the chosen role and venue', async () => {
        app = await openApp('/admin/staff/add');
        await fillIn();
        await press('Create');
        await noDialog();

        expect(world.signUp).toHaveBeenCalledExactlyOnceWith('nina@gmail.com');
        expect(db().read('users/nina')).toMatchObject({organizationId: 'org', firstName: 'Nina', email: 'nina@gmail.com', role: 'hostess', venueIds: ['club'], isActive: true, createdBy: 'olga'});
        expect(world.email).toHaveBeenCalledExactlyOnceWith('nina@gmail.com');
        expect(screen.getByText('Staff member added. A password setup email has been sent to nina@gmail.com.')).toBeInTheDocument();
    });

    test('is there although the email failed, and gets it with another try that makes nothing twice', async () => {
        world.email.mockRejectedValue(new FirestoreServiceError('auth/too-many-requests', 'private'));
        app = await openApp('/admin/staff/add');
        await fillIn();
        await press('Create');
        await noDialog();

        expect(screen.getByText(/^The staff account was created, but we couldn.t send the password setup email/)).toBeInTheDocument();
        expect(db().read('users/nina')).toMatchObject({role: 'hostess'});
        expect(world.removeLogin).not.toHaveBeenCalled();

        await press('Send again');
        expect(screen.getByText(/^The password setup email wasn.t sent/)).toBeInTheDocument();
        expect(screen.queryByText(/private/)).not.toBeInTheDocument();

        world.email.mockResolvedValue(undefined);
        await press('Send again');
        expect(screen.getByText('A password setup email has been sent to nina@gmail.com.')).toBeInTheDocument();
        expect(world.signUp).toHaveBeenCalledOnce();
        expect(db().list('users').filter(({email}) => email === 'nina@gmail.com')).toHaveLength(1);
    });

    test('with an address that has an account already is refused, and that account is left alone', async () => {
        world.signUp.mockRejectedValue(new FirestoreServiceError('auth/email-already-in-use', 'EMAIL_EXISTS'));
        db().colleague.save('users/rita', {organizationId: 'rival', email: 'nina@gmail.com', role: 'venue_owner', firstName: 'Rita'});
        app = await openApp('/admin/staff/add');
        await fillIn();
        await press('Create');

        expect(screen.getByRole('alert')).toHaveTextContent(/already/);
        expect(screen.queryByText(/rival|Rita/)).not.toBeInTheDocument();
        expect(screen.getByRole('textbox', {name: /Email/})).toHaveValue('nina@gmail.com');
        expect(db().read('users/rita')).toEqual(expect.objectContaining({organizationId: 'rival', role: 'venue_owner', firstName: 'Rita'}));
        expect(db().read('users/nina')).toBeUndefined();
        expect(world.email).not.toHaveBeenCalled();
        expect(world.removeLogin).not.toHaveBeenCalled();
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
        expect(world.email).not.toHaveBeenCalled();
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

describe('sending the password email once more', () => {
    const RESEND = 'Resend password setup email';

    beforeEach(() => {
        savePerson(db(), 'mia', 'hostess', {permissions: {reservations: READ}});
        db().colleague.save('users/mia', {email: 'mia@gmail.com'});
    });

    test('works from the details of a colleague, but not twice within a minute', async () => {
        app = await openApp('/admin/staff/mia/details');
        const before = db().read('users/mia');

        await press(RESEND);
        expect(screen.getByText('A password setup email has been sent to mia@gmail.com.')).toBeInTheDocument();
        await press(RESEND);
        expect(screen.getByText(/An email was sent less than a minute ago/)).toBeInTheDocument();
        expect(world.email).toHaveBeenCalledExactlyOnceWith('mia@gmail.com');
        expect(db().read('users/mia')).toEqual(before);

        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000);
        await press(RESEND);
        clock.mockRestore();
        expect(world.email).toHaveBeenCalledTimes(2);
    });

    test.each([
        ['the owner', 'olga', {}],
        ['somebody who is turned off', 'mia', {isActive: false}],
        ['a login from before everybody had a real email', 'mia', {email: 'mia@luminus.org'}],
    ])('is not offered for %s', async (_who, id, changes) => {
        db().colleague.save(`users/${id}`, changes);
        app = await openApp(`/admin/staff/${id}/details`);

        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: RESEND})).not.toBeInTheDocument();
    });

    test('is offered only with the right to change the team, and never for the own account', async () => {
        savePerson(db(), 'sam', 'staff', {permissions: {staff: READ}});
        app = await openApp('/admin/staff/mia/details', {as: 'sam'});
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: RESEND})).not.toBeInTheDocument();
        await app.close();

        db().colleague.save('roles/of-sam', {permissions: {staff: READ | UPDATE}});
        app = await openApp('/admin/staff/sam/details', {as: 'sam'});
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: RESEND})).not.toBeInTheDocument();
        await app.go('/admin/staff/mia/details');
        expect(await screen.findByRole('button', {name: RESEND})).toBeInTheDocument();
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
