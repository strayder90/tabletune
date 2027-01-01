/** The own account, from the form to the database and the login. Everything but Firebase is real. */
import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {auth} from '@/firebase/firebase';
import {createAuthStandIn, type AuthStandIn} from '@/testing/authStandIn';
import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import {openApp, savePerson, seedOrganization, type OpenApp} from '@/testing/openApp';

const world = vi.hoisted(() => ({db: undefined as unknown, logins: undefined as unknown}));
const db = () => world.db as FakeFirestore;
const logins = () => world.logins as AuthStandIn;
let app: OpenApp;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));
vi.mock('firebase/auth', async () => (await import('@/testing/authStandIn')).standInForAuth(world));

const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), {target: {value}});

async function press(name: string) {
    await act(async () => { fireEvent.click(screen.getByRole('button', {name})); });
    await app.settle();
}

beforeEach(() => {
    world.db = createFakeFirestore();
    world.logins = createAuthStandIn(auth);
    seedOrganization(db());
    logins().addLogin('olga@example.com', {uid: 'olga', password: 'old-password'});
    logins().remember('olga@example.com');
});

describe('the own profile', () => {
    test('is saved without touching the role, the venues or the organization', async () => {
        const before = {...db().read('users/olga')};

        app = await openApp('/admin/settings/account', {withSession: true});
        type(/First name/, ' Olja ');
        type(/Phone number/, '+386 40 111 222');
        await press('Save');
        await waitFor(() => expect(db().read('users/olga')?.firstName).toBe('Olja'));
        expect(db().read('users/olga')).toMatchObject({lastName: before.lastName, role: 'venue_owner', venueIds: before.venueIds, organizationId: 'org',
            phoneNumber: '+386 40 111 222', updatedBy: 'olga'});
    });

    test('that is refused keeps what was typed and says so, without naming the account', async () => {
        app = await openApp('/admin/settings/account', {withSession: true});
        db().refuseSaves('unavailable');
        type(/First name/, 'Olja');
        await press('Save');
        expect(screen.getByRole('alert')).not.toHaveTextContent('olga');
        expect(screen.getByLabelText(/First name/)).toHaveValue('Olja');
        expect(db().read('users/olga')?.firstName).toBe('Olga');
    });

    test('can be changed by a team member without any other right', async () => {
        savePerson(db(), 'sam', 'staff');
        logins().addLogin('sam@group.org.invalid', {uid: 'sam', password: 'old-password'});
        logins().remember('sam@group.org.invalid');
        app = await openApp('/admin/settings/account', {withSession: true});
        type(/Last name/, 'Kos');
        await press('Save');
        await waitFor(() => expect(db().read('users/sam')).toMatchObject({lastName: 'Kos', role: 'staff', roleId: 'of-sam'}));
    });
});

describe('a new password', () => {
    async function change(current: string, next: string, again = next) {
        type(/^Current password/, current);
        type(/^New password/, next);
        type(/^Confirm new password/, again);
        await press('Update password');
    }

    test('works for the next login, and the old one no longer does', async () => {
        app = await openApp('/admin/settings/security', {withSession: true});
        await change('old-password', 'new-Password-1');
        await waitFor(() => expect(screen.getByLabelText(/^New password/)).toHaveValue(''));

        expect(logins().opensWith('olga@example.com', 'old-password')).toBe(false);
        expect(logins().opensWith('olga@example.com', 'new-Password-1')).toBe(true);
    });

    test.each([
        ['the current one is wrong', 'not-mine', 'new-Password-1', 'new-Password-1', /^Current password/],
        ['the two new ones differ', 'old-password', 'new-Password-1', 'new-Password-2', /^Confirm new password/],
    ])('is not saved when %s, which is said at that field', async (_name, current, next, again, field) => {
        app = await openApp('/admin/settings/security', {withSession: true});
        await change(current, next, again);
        await waitFor(() => expect(screen.getByLabelText(field)).toBeInvalid());
        expect(logins().opensWith('olga@example.com', 'old-password')).toBe(true);
    });
});

test('the preferences are saved with the profile and are there on the next visit', async () => {
    app = await openApp('/admin/settings/general', {withSession: true});
    const currency = screen.getByRole('combobox', {name: /Currency/});

    fireEvent.mouseDown(currency);
    fireEvent.mouseUp(currency);
    const other = (await screen.findAllByRole('option', {hidden: true})).find((option) => option.getAttribute('aria-selected') !== 'true')!;
    const {value} = other.dataset;

    fireEvent.click(other);
    await press('Save preferences');
    await waitFor(() => expect(db().read('users/olga')?.preferences).toMatchObject({currency: value}));
    await app.close();

    app = await openApp('/admin/settings/general', {withSession: true});
    expect(document.querySelector('[name="currency"]')).toHaveValue(value);
});
