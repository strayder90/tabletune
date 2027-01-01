/** Venues from the first click to the database. Everything but the database is real. */
import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import {openApp, savePerson, seedOrganization, type OpenApp} from '@/testing/openApp';
import {savedBookings} from '@/testing/savedBookings';

const world = vi.hoisted(() => ({db: undefined as unknown}));
const db = () => world.db as FakeFirestore;
let app: OpenApp;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));

const ALL = 15;
const ids = (collection: string) => db().list(collection).map(({id}) => id);
const dialog = () => within(screen.getByRole('dialog'));
const field = (name: RegExp) => screen.getByRole('textbox', {name});
const type = (name: RegExp, value: string) => fireEvent.change(field(name), {target: {value}});
const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

async function press(name: string | RegExp) {
    await act(async () => { fireEvent.click(screen.getByRole('button', {name})); });
    await app.settle();
}

beforeEach(() => {
    world.db = createFakeFirestore();
    seedOrganization(db());
});

describe('a new venue', () => {
    test('belongs to the organization of its owner and is in the list without a reload', async () => {
        app = await openApp('/venues');
        await press('Add Venue');
        type(/Venue Name/, 'Rooftop');
        type(/Address/, 'Hill 2');
        await press('Create');
        await noDialog();

        expect(app.location().pathname).toBe('/venues');
        expect(screen.getByText('Rooftop')).toBeInTheDocument();
        expect(db().list('venues').find(({name}) => name === 'Rooftop')).toMatchObject({ownerId: 'olga', address: 'Hill 2', type: 'nightclub', active: true});
    });

    test('made by a manager belongs to the owner, and the manager may work in it', async () => {
        savePerson(db(), 'mia', 'manager', {permissions: {venues: ALL, staff: ALL}});
        app = await openApp('/venues/add', {as: 'mia'});
        type(/Venue Name/, 'Rooftop');
        type(/Address/, 'Hill 2');
        await press('Create');
        await noDialog();

        const rooftop = db().list('venues').find(({name}) => name === 'Rooftop');
        expect(rooftop).toMatchObject({ownerId: 'olga', organizationId: 'org'});
        expect(db().read('users/mia')?.venueIds).toEqual(['bar', 'club', rooftop!.id]);
    });

    test.each([[/Venue Name/, 'Bar & Grill'], [/Venue Name/, ' '], [/Address/, ' ']])('is not saved with %s as “%s”', async (name, value) => {
        app = await openApp('/venues/add');
        type(/Venue Name/, 'Rooftop');
        type(/Address/, 'Hill 2');
        type(name, value);
        const create = screen.getByRole('button', {name: 'Create'});

        if (!(create as HTMLButtonElement).disabled) await press('Create');

        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(ids('venues')).toEqual(['bar', 'club']);
    });
});

describe('a changed venue', () => {
    test('is saved with its type, hours and floors as they were', async () => {
        const before = {...db().read('venues/bar')};
        app = await openApp('/venues/bar/edit');
        expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
        type(/Venue Name/, 'Harbour Grill');
        await press('Save');
        await noDialog();

        expect(db().read('venues/bar')).toMatchObject({name: 'Harbour Grill', type: before.type, serviceHours: before.serviceHours, timeZone: 'UTC', organizationId: 'org', ownerId: 'olga'});
        expect(screen.getByText('Harbour Grill')).toBeInTheDocument();
    });

    test('that the database refuses keeps the form open with the reason and what was typed', async () => {
        app = await openApp('/venues/bar/edit');
        type(/Venue Name/, 'Harbour Grill');
        db().refuseSaves('unavailable');
        await press('Save');

        expect(dialog().getByRole('alert')).toBeInTheDocument();
        expect(field(/Venue Name/)).toHaveValue('Harbour Grill');
        expect(db().read('venues/bar')?.name).toBe('Harbour Bar');
    });

    test('of somebody else, or one that is gone, leads back to the list', async () => {
        db().colleague.save('venues/foreign', {...db().read('venues/bar'), organizationId: 'rival', ownerId: 'rita', name: 'Foreign Bar'});
        app = await openApp('/venues/foreign/edit');
        await waitFor(() => expect(app.location().pathname).toBe('/venues'));
        expect(screen.queryByText('Foreign Bar')).not.toBeInTheDocument();

        await app.go('/venues/gone/edit');
        await waitFor(() => expect(app.location().pathname).toBe('/venues'));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
});

describe('a deleted venue', () => {
    beforeEach(() => {
        const saved = savedBookings(db());

        saved.gala();
        saved.dinner('Ada');
        saved.party('Bo');
        saved.dinner('Cy', {venueId: 'club', tableId: null});
    });

    test('takes its events, floors, tables and bookings along after a question, and nothing of another venue', async () => {
        app = await openApp('/venues/bar/edit');
        await press('Delete');
        await press('Cancel');
        expect(ids('venues')).toEqual(['bar', 'club']);

        await waitFor(() => expect(screen.queryByText('Delete Venue?')).not.toBeInTheDocument());
        await press('Delete');
        await act(async () => { fireEvent.click(within(screen.getByText('Delete Venue?').closest<HTMLElement>('[role="dialog"]')!).getByRole('button', {name: 'Delete'})); });
        await app.settle();
        await noDialog();

        expect(ids('venues')).toEqual(['club']);
        expect(ids('events')).toEqual([]);
        expect(ids('floorMaps')).toEqual([]);
        expect(ids('tables')).toEqual([]);
        expect(ids('reservations')).toEqual(['Cy']);
        // Guests and the team belong to the organization and stay.
        expect(ids('guestProfiles')).toEqual(expect.arrayContaining(['Ada', 'Bo', 'Cy']));
        expect(ids('users')).toEqual(['olga']);
        expect(screen.queryByText('Harbour Bar')).not.toBeInTheDocument();
    });

    test('is still there when the database refuses, and the person is told', async () => {
        app = await openApp('/venues/bar/edit');
        await press('Delete');
        db().refuseSaves('permission-denied');
        await act(async () => { fireEvent.click(within(screen.getByText('Delete Venue?').closest<HTMLElement>('[role="dialog"]')!).getByRole('button', {name: 'Delete'})); });
        await app.settle();

        // The question closes, and the form behind it says what went wrong.
        expect(await screen.findByRole('alert')).toBeInTheDocument();
        expect(screen.getByRole('dialog', {name: /Edit Venue/})).toBeInTheDocument();
        expect(ids('venues')).toEqual(['bar', 'club']);
    });
});

describe('choosing a venue', () => {
    test('opens the app for that venue: nothing of the one before is left on the page', async () => {
        const saved = savedBookings(db());

        saved.dinner('Ada');
        saved.dinner('Cy', {venueId: 'club', tableId: null});
        app = await openApp('/operations/reservations?mode=restaurant');
        expect(await screen.findByText('Ada Kos')).toBeInTheDocument();

        await app.go('/venues');
        await act(async () => { fireEvent.click(screen.getByText('Night Club')); });
        await app.settle();
        await app.go('/operations/reservations?mode=restaurant');
        await waitFor(() => expect(screen.queryByText('Ada Kos')).not.toBeInTheDocument());
        expect(app.store.getState().venue.selectedVenueId).toBe('club');
    });

    test('offers a team member only the venues they work in', async () => {
        savePerson(db(), 'mia', 'hostess', {permissions: {venues: 1}});
        db().colleague.save('users/mia', {venueIds: ['club']});
        app = await openApp('/venues', {as: 'mia', venue: 'club'});

        expect(await screen.findByText('Night Club')).toBeInTheDocument();
        expect(screen.queryByText('Harbour Bar')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Add Venue'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Edit venue'})).not.toBeInTheDocument();
    });

    test('a saved choice of a venue that was deleted falls back to one that exists', async () => {
        db().colleague.remove('venues/club');
        app = await openApp('/operations/events', {venue: 'club'});

        await waitFor(() => expect(app.store.getState().venue.selectedVenueId).not.toBe('club'));
    });
});
