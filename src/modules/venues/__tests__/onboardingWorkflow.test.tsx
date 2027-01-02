/** A new owner from the first login to a venue with a floor, a team and an event. Everything but the database and the service for logins is real. */
import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {beforeEach, expect, test, vi} from 'vitest';

import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import {openApp, seedOrganization, type OpenApp} from '@/testing/openApp';

const world = vi.hoisted(() => ({db: undefined as unknown, signUp: vi.fn(), email: vi.fn()}));
const db = () => world.db as FakeFirestore;
let app: OpenApp;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));
vi.mock('@/services/identityToolkit', async (original) => ({
    ...await original<typeof import('@/services/identityToolkit')>(), signUpWithIdentityToolkit: world.signUp, sendPasswordEmail: world.email,
}));

const ofNora = (collection: string) => db().list(collection).filter(({organizationId}) => organizationId === 'nora');
const type = (name: RegExp, value: string) => fireEvent.change(screen.getByRole('textbox', {name}), {target: {value}});
const dialog = () => within(screen.getByRole('dialog'));
const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

async function press(name: string | RegExp, place = within(document.body)) {
    await act(async () => { fireEvent.click(place.getAllByRole('button', {name})[0]!); });
    await app.settle();
}

beforeEach(async () => {
    world.db = createFakeFirestore();
    world.signUp.mockReset().mockResolvedValue({localId: 'mia', idToken: 'token'});
    world.email.mockReset().mockResolvedValue(undefined);
    seedOrganization(db());
    const {save} = db().colleague;

    save('organizations/nora', {name: 'Roma', status: 'trial', ownerId: 'nora', trialDays: 30, trialStartedAt: new Date().toISOString(), pausedAt: null, plan: null});
    save('users/nora', {uid: 'nora', organizationId: 'nora', firstName: 'Nora', lastName: 'Rossi', email: 'nora@example.com', role: 'venue_owner', venueIds: [], isActive: true});
    save('roles/hostess-of-nora', {organizationId: 'nora', name: 'Hostess', kind: 'hostess', isDefault: true, description: '', permissions: {}, capabilities: {}});
    app = await openApp('/dashboard', {as: 'nora', venue: ''});
});

test('is led to the first steps, and after each of them to the next', async () => {
    await waitFor(() => expect(app.location().pathname).toBe('/onboarding'));
    expect(screen.queryByText('Harbour Bar')).not.toBeInTheDocument();

    await press(/Start step|Create|Add/);
    type(/Venue Name/, 'Trattoria');
    type(/Address/, 'Via 1');
    await press('Create', dialog());
    await noDialog();
    expect(ofNora('venues')).toMatchObject([{name: 'Trattoria', ownerId: 'nora'}]);

    await press(/Start step/);
    type(/Name/, 'Main hall');
    await press('2 floors', dialog());
    await press(/^(Create|Add|Save)/, dialog());
    await noDialog();
    expect(ofNora('floorMaps')).toMatchObject([{name: 'Main hall', activeMap: true, venueId: ofNora('venues')[0]!.id, secondLevel: {}}]);

    await press(/Start step/);
    type(/First Name/, 'Mia');
    type(/Last Name/, 'Moretti');
    type(/Email/, 'mia@gmail.com');
    fireEvent.mouseDown(dialog().getByRole('combobox', {name: /^Role/}));
    fireEvent.click(screen.getByRole('option', {name: /Hostess/}));
    await press(/^Venues/, dialog());
    fireEvent.click(screen.getAllByText('Trattoria').at(-1)!);
    await press('Create', dialog());
    await noDialog();
    expect(db().read('users/mia')).toMatchObject({organizationId: 'nora', role: 'hostess', roleId: 'hostess-of-nora', venueIds: [ofNora('venues')[0]!.id], email: 'mia@gmail.com'});
    expect(world.email).toHaveBeenCalledExactlyOnceWith('mia@gmail.com');
    expect(screen.getByText('Staff member added. A password setup email has been sent to mia@gmail.com.')).toBeInTheDocument();

    await press(/Start step/);
    type(/Event Name/, 'Opening night');
    fireEvent.change(dialog().getAllByLabelText<HTMLInputElement>(/^Starts/).find(({tagName}) => tagName === 'INPUT')!, {target: {value: '19:00'}});
    await press('Create', dialog());
    expect(ofNora('events')).toMatchObject([{name: 'Opening night', venueId: ofNora('venues')[0]!.id}]);
    await waitFor(() => expect(app.location().pathname).toBe('/venues'));
    expect(screen.getByText('Trattoria')).toBeInTheDocument();
    expect(screen.queryByText('Night Club')).not.toBeInTheDocument();
});

test('who already has a venue is not led through the steps again', async () => {
    await app.close();
    db().colleague.save('venues/trattoria', {...db().read('venues/bar'), organizationId: 'nora', ownerId: 'nora', name: 'Trattoria'});
    app = await openApp('/onboarding', {as: 'nora', venue: ''});
    await waitFor(() => expect(app.location().pathname).toBe('/venues'));
    expect(screen.getByText('Trattoria')).toBeInTheDocument();
    expect(ofNora('floorMaps')).toEqual([]);
});

test('the first floor can be changed before going on, and get a second storey', async () => {
    await waitFor(() => expect(app.location().pathname).toBe('/onboarding'));
    await press(/Start step|Create|Add/);
    type(/Venue Name/, 'Trattoria');
    type(/Address/, 'Via 1');
    await press('Create', dialog());
    await noDialog();
    await press(/Start step/);
    type(/Name/, 'Main hall');
    await press(/^(Create|Add|Save)/, dialog());
    await noDialog();

    await press(/View Floor/i);
    type(/Name/, 'Garden');
    await press('2 floors', dialog());
    await press('Save', dialog());
    await noDialog();
    expect(ofNora('floorMaps')).toMatchObject([{name: 'Garden', secondLevel: {}}]);
});
