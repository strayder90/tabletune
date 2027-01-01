/** The admin of TableTune and an owner, from the click to the database. Everything but the database and the service for logins is real. */
import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import {openApp, savePerson, seedOrganization, type OpenApp} from '@/testing/openApp';
import {daysAgo, makeOrganization, makeOwner, makeRequest, makeSupportMessage} from '@modules/administration/__tests__/fixtures';

const world = vi.hoisted(() => ({db: undefined as unknown, signUp: vi.fn(), removeLogin: vi.fn(), email: vi.fn()}));
const db = () => world.db as FakeFirestore;
let app: OpenApp;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));
vi.mock('@/services/identityToolkit', async (original) => ({
    ...await original<typeof import('@/services/identityToolkit')>(),
    signUpWithIdentityToolkit: world.signUp, deleteAuthAccount: world.removeLogin, sendPasswordEmail: world.email,
}));

const save = (path: string, {id: _id, ...data}: {id: string}) => db().colleague.save(path, data);
const openAs = async (path: string, as: string = 'sam') => { app = await openApp(path, {as}); };
const type = (name: RegExp, value: string) => fireEvent.change(screen.getByRole('textbox', {name}), {target: {value}});
const topDialog = () => within(screen.getAllByRole('dialog').at(-1)!);
const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

async function press(name: string | RegExp, place = within(document.body)) {
    await act(async () => { fireEvent.click(place.getByRole('button', {name})); });
    await app.settle();
}

beforeEach(() => {
    world.db = createFakeFirestore();
    world.signUp.mockReset().mockResolvedValue({localId: 'elena', idToken: 'token'});
    world.removeLogin.mockReset().mockResolvedValue(undefined);
    world.email.mockReset().mockResolvedValue(undefined);
    seedOrganization(db());
    savePerson(db(), 'sam', 'super_admin');
    db().colleague.save('users/sam', {organizationId: null, venueIds: []});
    db().colleague.save('organizations/org', {trialDays: 30, trialStartedAt: daysAgo(5), welcomeSentAt: daysAgo(4), createdAt: daysAgo(8), requestedPlan: null, pausedAt: null});
    save('registrationRequests/roma', makeRequest('roma', 'Cafe Roma'));
});

describe('a request from the website', () => {
    test('becomes an organization with its owner and a free trial, and leaves the list', async () => {
        await openAs('/administration/requests/roma/approve');
        await press('Approve', topDialog());

        expect(await screen.findByText(/Cafe Roma is approved\. The password email is on its way\./)).toBeInTheDocument();
        expect(db().read('organizations/elena')).toMatchObject({name: 'Cafe Roma', slug: 'cafe-roma', status: 'trial', trialDays: 30, trialStartedAt: null, ownerId: 'elena', createdBy: 'sam'});
        expect(db().read('users/elena')).toMatchObject({organizationId: 'elena', role: 'venue_owner', email: 'elena@example.com', isActive: true});
        expect(db().read('registrationRequests/roma')?.status).toBe('approved');
        expect(world.email).toHaveBeenCalledWith('elena@example.com');

        await press('Mark as sent');
        await noDialog();
        expect(db().read('organizations/elena')?.welcomeSentAt).toBeTruthy();
        expect(screen.queryByRole('button', {name: 'Approve Cafe Roma'})).not.toBeInTheDocument();
    });

    test('that another admin answers first makes no customer, and its new login is taken back', async () => {
        await openAs('/administration/requests/roma/approve');
        world.signUp.mockImplementation(async () => {
            db().colleague.save('registrationRequests/roma', {status: 'declined'});

            return {localId: 'elena', idToken: 'token'};
        });
        await press('Approve', topDialog());

        expect(await screen.findByText('This request was already answered.')).toBeInTheDocument();
        expect(world.removeLogin).toHaveBeenCalledWith('token');
        expect(db().read('organizations/elena')).toBeUndefined();
        expect(db().read('users/elena')).toBeUndefined();
        expect(world.email).not.toHaveBeenCalled();
    });

    test('with an ending that an organization already has is refused before a login is made', async () => {
        await openAs('/administration/requests/roma/approve');
        type(/Ending of team logins/, 'group');
        await press('Approve', topDialog());

        expect(await screen.findByText('Another organization already uses this ending')).toBeInTheDocument();
        expect(world.signUp).not.toHaveBeenCalled();
    });

    test('with an ending that another admin gave away a moment ago is refused too', async () => {
        await openAs('/administration/requests/roma/approve');
        db().hold();
        save('organizations/other', makeOrganization('Roma', {slug: 'cafe-roma'}));
        await press('Approve', topDialog());

        expect(await screen.findByText('Roma already uses this ending. Please choose another one.')).toBeInTheDocument();
        expect(world.signUp).not.toHaveBeenCalled();
    });

    test('says nothing about the logins while there is no ending to show', async () => {
        await openAs('/administration/requests/roma/approve');
        expect(screen.getByText('Team members log in like maria@cafe-roma.org')).toBeInTheDocument();
        type(/Ending of team logins/, '');
        expect(screen.queryByText(/Team members log in like/)).not.toBeInTheDocument();
    });

    test('is declined after a question', async () => {
        await openAs('/administration/requests');
        await press('Decline Cafe Roma');
        expect(db().read('registrationRequests/roma')?.status).toBe('pending');
        await press('Decline', topDialog());
        await noDialog();

        expect(db().read('registrationRequests/roma')?.status).toBe('declined');
        expect(db().list('organizations').map(({id}) => id)).toEqual(['org']);
    });
});

describe('a customer', () => {
    const paid = () => db().read('payments/org')?.entries;

    beforeEach(() => {
        save('organizations/retro', makeOrganization('Retro', {ownerId: 'rita', welcomeSentAt: daysAgo(3)}));
        save('users/rita', {...makeOwner('retro', 'Rita')});
    });

    test('is paused and turned on again, and the owner meanwhile sees that the organization is paused', async () => {
        await openAs('/administration/customers/org/details');
        await press('Pause', topDialog());
        await press('Pause', topDialog());
        await waitFor(() => expect(db().read('organizations/org')?.pausedAt).toBeTruthy());
        await app.close();

        await openAs('/operations/reservations', 'olga');
        expect(await screen.findByText(/paused/i)).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Add Reservation'})).not.toBeInTheDocument();
        await app.close();

        await openAs('/administration/customers/org/details');
        await press('Turn on', topDialog());
        await press('Turn on', topDialog());
        await waitFor(() => expect(db().read('organizations/org')?.pausedAt).toBeNull());
    });

    test('pays, and a payment that was written down by mistake is removed', async () => {
        await openAs('/administration/customers/org/details');
        await press('Mark as paid', topDialog());
        type(/Amount/, '120');
        type(/Note/, 'Invoice 12');
        await press('Mark as paid', topDialog());
        await waitFor(() => expect(paid()).toMatchObject([{amount: 120, months: 1, note: 'Invoice 12', plan: 'enterprise'}]));

        await waitFor(() => expect(screen.queryByText('Payment from Group')).not.toBeInTheDocument());
        await press(/^Remove the payment of/, topDialog());
        await press('Remove', topDialog());
        await waitFor(() => expect(paid()).toEqual([]));
    });

    test('whose change is refused keeps its plan, and the window says so', async () => {
        await openAs('/administration/customers/retro/details');
        await press('Activate plan', topDialog());
        db().refuseSaves('permission-denied');
        await press('Activate plan', topDialog());

        expect(topDialog().getByRole('alert')).toBeInTheDocument();
        expect(db().read('organizations/retro')).toMatchObject({status: 'trial', plan: null});
    });
});

describe('the plan that an owner asks for', () => {
    beforeEach(() => {
        // The app uses one id for an organization and its main owner.
        save('organizations/rita', makeOrganization('Retro', {ownerId: 'rita', welcomeSentAt: daysAgo(3)}));
        save('users/rita', makeOwner('rita', 'Rita'));
        db().colleague.save('venues/bistro', {...db().read('venues/bar'), organizationId: 'rita', ownerId: 'rita', name: 'Bistro'});
    });

    test('waits for the admin, who turns it on', async () => {
        app = await openApp('/pricing', {as: 'rita', venue: 'bistro'});
        await press('Choose Pro');
        await press('Request Pro');
        type(/Where|contact|reach/i, 'rita@example.com');
        await press(/^Send|^Request/, topDialog());
        await noDialog();
        expect(db().read('organizations/rita')).toMatchObject({requestedPlan: 'pro', planContact: 'rita@example.com', status: 'trial', plan: null});
        await app.close();

        await openAs('/administration/requests/rita/plan');
        await press('Activate', topDialog());
        await press('Activate plan', topDialog());
        await waitFor(() => expect(db().read('organizations/rita')).toMatchObject({plan: 'pro', status: 'active', requestedPlan: null}));
    });
});

describe('a message to support', () => {
    beforeEach(() => save('supportMessages/m1', makeSupportMessage('m1', {text: 'The floor is gone'})));

    test('is marked as done and deleted after a question', async () => {
        await openAs('/administration/support/m1/details');
        await press('Mark as done', topDialog());
        await waitFor(() => expect(db().read('supportMessages/m1')?.status).toBe('done'));
        await app.go('/administration/support/m1/details');
        await press('Delete', topDialog());
        expect(db().read('supportMessages/m1')).toBeDefined();
        await press('Delete', topDialog());
        await waitFor(() => expect(db().read('supportMessages/m1')).toBeUndefined());
    });
});

test('an owner does not get into the administration by its address', async () => {
    await openAs('/administration/customers', 'olga');

    expect(screen.queryByText('Cafe Roma')).not.toBeInTheDocument();
    expect(db().takeReads().filter((read) => read.startsWith('registrationRequests'))).toEqual([]);
});
