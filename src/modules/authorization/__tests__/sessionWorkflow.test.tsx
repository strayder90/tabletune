/** Who is signed in, from the login form to the database. Everything but Firebase is real. */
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

const open = (path: string, venue?: string) => openApp(path, {withSession: true, venue});
const reads = () => db().takeReads();
/** What the browser still holds of the data that was loaded. */
const remembered = () => app.client.getQueryCache().getAll().filter(({state}) => state.data !== undefined).map(({queryKey}) => queryKey);
const loginForm = () => screen.findByRole('button', {name: 'Log In'});

async function logIn(email: string, password = 'right-one') {
    fireEvent.change(await screen.findByLabelText(/Email Address/), {target: {value: email}});
    fireEvent.change(screen.getByLabelText(/^Password/), {target: {value: password}});
    await act(async () => { fireEvent.click(screen.getByRole('button', {name: 'Log In'})); });
    await app.settle();
}

/** Another customer, with a venue of their own. */
function seedRival() {
    const {save} = db().colleague;

    save('organizations/rival', {name: 'Rival', slug: 'rival', status: 'active', ownerId: 'rita', plan: 'enterprise'});
    save('venues/den', {...db().read('venues/bar'), name: 'Rival Den', organizationId: 'rival', ownerId: 'rita'});
    save('users/rita', {...db().read('users/olga'), uid: 'rita', firstName: 'Rita', email: 'rita@example.com', organizationId: 'rival', venueIds: ['den']});
}

beforeEach(() => {
    localStorage.clear();
    world.db = createFakeFirestore();
    world.logins = createAuthStandIn(auth);
    seedOrganization(db());
    logins().addLogin('olga@example.com', {uid: 'olga', password: 'right-one'});
});

describe('somebody who is not signed in', () => {
    test('sees the login form at every address, and nothing is asked before the login', async () => {
        app = await open('/venues');
        expect(await loginForm()).toBeInTheDocument();
        expect(reads()).toEqual([]);
    });

    test('gets to the page they asked for after the login', async () => {
        app = await open('/venues');
        await logIn('olga@example.com');
        expect(app.location().pathname).toBe('/venues');
        expect(await screen.findByText('Harbour Bar')).toBeInTheDocument();
    });

    test.each([
        ['a wrong password', 'olga@example.com', 'wrong-one', 'Invalid email or password. Please try again.'],
        ['an address without an account', 'nobody@example.com', 'right-one', 'Invalid email or password. Please try again.'],
        ['a login that is turned off', 'off@example.com', 'right-one', 'This account has been disabled. Contact your administrator.'],
        ['no connection', 'offline@example.com', 'right-one', 'Check your internet connection and try again.'],
    ])('with %s stays there with the reason, and no data is asked for', async (_name, email, password, reason) => {
        logins().addLogin('off@example.com', {uid: 'off', password: 'right-one', refusal: 'auth/user-disabled'});
        logins().addLogin('offline@example.com', {uid: 'offline', password: 'right-one', refusal: 'auth/network-request-failed'});
        app = await open('/');
        await logIn(email, password);

        expect(screen.getByRole('alert')).toHaveTextContent(reason);
        expect(reads()).toEqual([]);
        await logIn('olga@example.com');
        expect(screen.queryByRole('button', {name: 'Log In'})).not.toBeInTheDocument();
    });

    test('with a login of a team gets in with the address as people know it', async () => {
        savePerson(db(), 'sam', 'staff', {permissions: {reservations: 1}});
        logins().addLogin('sam@group.org.invalid', {uid: 'sam', password: 'right-one'});
        app = await open('/');
        await logIn('sam@group.org');
        expect(app.location().pathname).toBe('/dashboard');
    });
});

describe('an account that may not work', () => {
    test.each([
        ['was removed by the owner', 'gone@group.org.invalid', undefined, 'Your account was removed'],
        ['never belonged to an organization', 'new@example.com', undefined, 'Your account is not ready yet'],
        ['was turned off', 'sam@group.org.invalid', {isActive: false}, 'Your account is turned off'],
    ])('that %s reads why, sees nothing of the venue and can log out', async (_name, email, profile, title) => {
        if (profile) {
            savePerson(db(), 'x', 'manager', {permissions: {venues: 15, reservations: 15}});
            db().colleague.save('users/x', profile);
        }
        logins().addLogin(email, {uid: 'x', password: 'right-one'});
        logins().remember(email);
        app = await open('/venues');

        expect(await screen.findByText(title)).toBeInTheDocument();
        expect(screen.queryByText('Harbour Bar')).not.toBeInTheDocument();
        expect(reads().filter((read) => /^(reservations|tables|events|guestProfiles)/.test(read))).toEqual([]);
        await act(async () => { fireEvent.click(screen.getByRole('button', {name: 'Log Out'})); });
        expect(await loginForm()).toBeInTheDocument();
    });

    test('whose profile cannot be read is not called removed, and gets in with another try', async () => {
        logins().remember('olga@example.com');
        db().refuseReads('unavailable');
        app = await open('/venues');
        expect(screen.queryByText(/Your account/)).not.toBeInTheDocument();
        db().refuseReads(null);
        await act(async () => { fireEvent.click(screen.getByRole('button', {name: /Retry|Try again/i})); });
        await app.settle();
        expect(await screen.findByText('Harbour Bar')).toBeInTheDocument();
    });
});

describe('a session of an earlier visit', () => {
    test('opens the page without the login form', async () => {
        logins().remember('olga@example.com');
        app = await open('/venues');
        expect(screen.getByText('Harbour Bar')).toBeInTheDocument();
        expect(app.location().pathname).toBe('/venues');
    });

    test('is waited for while Firebase is slow: no form, no data and no lost address', async () => {
        logins().remember('olga@example.com');
        logins().hold();
        const opening = open('/venues');

        await screen.findByRole('progressbar');
        expect(screen.queryByRole('button', {name: 'Log In'})).not.toBeInTheDocument();
        expect(reads()).toEqual([]);
        act(() => logins().answer());
        app = await opening;
        expect(app.location().pathname).toBe('/venues');
        expect(screen.getByText('Harbour Bar')).toBeInTheDocument();
    });

    test('that only this browser remembers lets nobody in', async () => {
        localStorage.setItem('persist:authentication', JSON.stringify({isAuthenticated: 'true', user: JSON.stringify({uid: 'olga'})}));
        app = await open('/venues');
        expect(await loginForm()).toBeInTheDocument();
        expect(reads()).toEqual([]);
        expect(JSON.parse(localStorage.getItem('persist:authentication')!)).toEqual({isAuthenticated: 'false'});
    });

    test('that ends while a page is open leads to the login, and back to that page', async () => {
        logins().remember('olga@example.com');
        app = await open('/venues');
        act(() => logins().remember(null));
        expect(await loginForm()).toBeInTheDocument();
        expect(screen.queryByText('Harbour Bar')).not.toBeInTheDocument();
        expect(remembered()).toEqual([]);

        await logIn('olga@example.com');
        expect(app.location().pathname).toBe('/venues');
        expect(await screen.findByText('Harbour Bar')).toBeInTheDocument();
    });
});

describe('the next person on the same device', () => {
    test('sees nothing of the one before, whose venue was still chosen', async () => {
        seedRival();
        logins().addLogin('rita@example.com', {uid: 'rita', password: 'right-one'});
        logins().remember('olga@example.com');
        app = await open('/venues');
        expect(screen.getByText('Harbour Bar')).toBeInTheDocument();

        act(() => logins().remember(null));
        await logIn('rita@example.com');
        expect(await screen.findByText('Rival Den')).toBeInTheDocument();
        expect(screen.queryByText('Harbour Bar')).not.toBeInTheDocument();
        await app.go('/dashboard');
        await waitFor(() => expect(app.store.getState().venue.selectedVenueId).toBe('den'));
    });

    test('who takes over without a logout in between does not either', async () => {
        seedRival();
        logins().addLogin('rita@example.com', {uid: 'rita', password: 'right-one'});
        logins().remember('olga@example.com');
        app = await open('/venues');
        act(() => logins().remember('rita@example.com'));
        await app.settle();
        expect(await screen.findByText('Rival Den')).toBeInTheDocument();
        expect(screen.queryByText('Harbour Bar')).not.toBeInTheDocument();
    });

    test('with fewer rights cannot open the page that is still in the address', async () => {
        savePerson(db(), 'sam', 'staff', {permissions: {reservations: 1}});
        logins().addLogin('sam@group.org.invalid', {uid: 'sam', password: 'right-one'});
        logins().remember('olga@example.com');
        app = await open('/admin/staff');
        expect(screen.getByText(/Olga Member/)).toBeInTheDocument();
        act(() => logins().remember(null));
        await logIn('sam@group.org');
        expect(await screen.findByText(/No access/i)).toBeInTheDocument();
        expect(screen.queryByText(/Olga Member/)).not.toBeInTheDocument();
    });
});

describe('logging out', () => {
    test('ends the session, every live list and the choice of the venue', async () => {
        logins().remember('olga@example.com');
        app = await open('/operations/reservations');
        await act(async () => { fireEvent.click(screen.getByRole('button', {name: 'Open navigation'})); });
        fireEvent.click(await screen.findByRole('button', {name: 'Log Out'}));

        expect(await loginForm()).toBeInTheDocument();
        expect(remembered()).toEqual([]);
        expect(app.store.getState().venue.selectedVenueId).toBeNull();
        reads();
        db().colleague.save('events/late', {organizationId: 'org', venueId: 'bar', name: 'Late'});
        await app.settle();
        expect(reads()).toEqual([]);
    });
});
