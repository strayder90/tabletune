/** Floor maps from the first click to the database. Everything but the database is real. */
import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import {openApp, savePerson, seedOrganization, type OpenApp} from '@/testing/openApp';

const world = vi.hoisted(() => ({db: undefined as unknown}));
const db = () => world.db as FakeFirestore;
let app: OpenApp;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));

const ALL = 15;
const READ = 1;
const floors = () => db().list('floorMaps');
const named = (name: string) => floors().find((floor) => floor.name === name);
const type = (name: RegExp, value: string) => fireEvent.change(screen.getByRole('textbox', {name}), {target: {value}});
const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

async function press(name: string | RegExp, role = 'button') {
    await act(async () => { fireEvent.click(screen.getByRole(role, {name})); });
    await app.settle();
}

async function choose(floor: string, action: string) {
    await press(`Actions for ${floor}`);
    await press(action, 'menuitem');
}

beforeEach(() => {
    world.db = createFakeFirestore();
    seedOrganization(db());
    db().colleague.save('floorMaps/terrace', {...floors()[0], id: 'terrace', name: 'Terrace', activeMap: false});
});

describe('the floor maps of a venue', () => {
    test('a new one belongs to the venue, is not the main floor yet and is in the list at once', async () => {
        app = await openApp('/floor-maps');
        await press('Add Floor');
        expect(app.location().pathname).toBe('/floor-maps/add');
        type(/Name/, 'Cellar');
        await press('Create');
        await noDialog();

        expect(named('Cellar')).toMatchObject({venueId: 'bar', organizationId: 'org', activeMap: false, createdBy: 'olga'});
        expect(screen.getByText('Cellar')).toBeInTheDocument();
        expect(app.location().pathname).toBe('/floor-maps');
    });

    test('a changed one keeps its tables and its place as the main floor', async () => {
        app = await openApp('/floor-maps');
        await choose('Hall', 'Edit');
        expect(app.location().pathname).toBe('/floor-maps/hall/edit');
        type(/Name/, 'Great Hall');
        await press('Save');
        await noDialog();

        expect(db().read('floorMaps/hall')).toMatchObject({name: 'Great Hall', activeMap: true, canvasWidth: 1000});
        expect(db().list('tables')).toHaveLength(2);
    });

    test('a venue with two storeys gets both at once, and a floor map gets its second one later', async () => {
        app = await openApp('/floor-maps/add');
        type(/Name/, 'Loft');
        await press('2 floors');
        await press('Create');
        await noDialog();
        expect(named('Loft')).toMatchObject({secondLevel: {canvasWidth: expect.any(Number), canvasHeight: expect.any(Number)}});

        await choose('Hall', 'Edit');
        expect(named('Hall')).not.toHaveProperty('secondLevel');
        await press('2 floors');
        await press('Save');
        await noDialog();
        expect(named('Hall')).toMatchObject({canvasWidth: 1000, secondLevel: {canvasWidth: 1000, canvasHeight: 700}});
    });

    test('there is only one main floor: a new one takes the place of the old one', async () => {
        app = await openApp('/floor-maps');
        await choose('Terrace', 'Activate');
        await waitFor(() => expect(db().read('floorMaps/terrace')?.activeMap).toBe(true));
        expect(db().read('floorMaps/hall')?.activeMap).toBe(false);
        expect(screen.getByText('Floor map status updated')).toBeInTheDocument();
    });

    test('a main floor that could not be saved goes back to what it was, with the reason', async () => {
        app = await openApp('/floor-maps');
        db().refuseSaves('unavailable');
        await choose('Terrace', 'Activate');

        expect(await screen.findByRole('alert')).toBeInTheDocument();
        await press('Actions for Terrace');
        expect(screen.getByRole('menuitem', {name: 'Activate'})).toBeInTheDocument();
        expect(db().read('floorMaps/hall')?.activeMap).toBe(true);
    });

    test('a copy has its own tables, which do not move with those of the first', async () => {
        app = await openApp('/floor-maps');
        await choose('Hall', 'Duplicate');
        await waitFor(() => expect(named('Hall copy')).toBeDefined());

        const copied = db().list('tables').filter((table) => table.floorMapId === named('Hall copy')!.id);
        expect(copied.map(({label}) => label).sort()).toEqual(['T1', 'T2']);
        expect(copied.map(({id}) => id)).not.toContain('t1');
        expect(named('Hall copy')!.activeMap).toBe(false);
        expect(await screen.findByText('Created Hall copy. The copy is inactive.')).toBeInTheDocument();
    });

    test('a deleted one takes its tables with it, and leaves the others alone', async () => {
        db().colleague.save('tables/t9', {...db().read('tables/t1'), floorMapId: 'terrace', label: 'T9'});
        app = await openApp('/floor-maps');
        await choose('Terrace', 'Delete');
        const question = within(screen.getByRole('dialog'));

        expect(question.getByText('Terrace')).toBeInTheDocument();
        await act(async () => { fireEvent.click(question.getByRole('button', {name: /^Delete/})); });
        await app.settle();
        await noDialog();
        expect(floors().map(({id}) => id)).toEqual(['hall']);
        expect(db().list('tables').map(({id}) => id)).toEqual(['t1', 't2']);
    });

    test('one that an event uses cannot be deleted, and the event is named', async () => {
        db().colleague.save('events/gala', {organizationId: 'org', venueId: 'bar', name: 'Gala Night', floorMapSnapshotId: 'terrace', status: 'confirmed'});
        app = await openApp('/floor-maps');
        await choose('Terrace', 'Delete');
        await act(async () => { fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {name: /^Delete/})); });
        await app.settle();

        expect(await screen.findByText('Gala Night')).toBeInTheDocument();
        expect(floors()).toHaveLength(2);
    });

    test('a message about what happened can be closed', async () => {
        app = await openApp('/floor-maps');
        await choose('Terrace', 'Activate');
        fireEvent.click(within(await screen.findByRole('alert')).getByRole('button', {name: 'Close'}));
        await waitFor(() => expect(screen.queryByText('Floor map status updated')).not.toBeInTheDocument());

        db().refuseSaves('unavailable');
        await choose('Terrace', 'Deactivate');
        fireEvent.click(within(await screen.findByRole('alert')).getByRole('button', {name: 'Close'}));
        await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    });

    test('an address of a floor map that is gone leads back to the list', async () => {
        app = await openApp('/floor-maps/gone/edit');
        expect(app.location().pathname).toBe('/floor-maps');
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    test('the page leads back to the dashboard', async () => {
        app = await openApp('/floor-maps');
        await press(/back/i);
        expect(app.location().pathname).toBe('/dashboard');
    });

    test('a list that cannot be read is not shown as empty, and leads back or tries again', async () => {
        db().refuseAll('permission-denied', 'floorMaps');
        app = await openApp('/floor-maps');
        expect(await screen.findByText('You don’t have access')).toBeInTheDocument();
        expect(screen.queryByText('No floor maps yet')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Add Floor'})).not.toBeInTheDocument();
        await press('Go Back');
        db().refuseReads(null);
        await press(/Retry|Try again/i);
        expect(await screen.findByText('Terrace')).toBeInTheDocument();
    });
});

describe('who may change floor maps', () => {
    test('a role that may only read sees them without any action', async () => {
        savePerson(db(), 'sam', 'staff', {permissions: {floors: READ, tables: READ}});
        app = await openApp('/floor-maps', {as: 'sam'});
        expect(screen.getByText('Terrace')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Add Floor'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /^Actions for/})).not.toBeInTheDocument();
    });

    test('a role that may not touch tables cannot copy or delete a floor, because its tables go along', async () => {
        savePerson(db(), 'mia', 'manager', {permissions: {floors: ALL, tables: READ}});
        app = await openApp('/floor-maps', {as: 'mia'});
        await press('Actions for Terrace');
        expect(screen.getAllByRole('menuitem').map(({textContent}) => textContent)).toEqual(['Edit', 'Activate']);
    });

    test('floors of another venue or organization are not in the list', async () => {
        db().colleague.save('floorMaps/other', {...db().read('floorMaps/terrace'), name: 'Elsewhere', venueId: 'club'});
        db().colleague.save('floorMaps/foreign', {...db().read('floorMaps/terrace'), name: 'Foreign', organizationId: 'rival'});
        app = await openApp('/floor-maps');
        expect(screen.getByText('Terrace')).toBeInTheDocument();
        expect(screen.queryByText('Elsewhere')).not.toBeInTheDocument();
        expect(screen.queryByText('Foreign')).not.toBeInTheDocument();
    });
});

test('the library of the editor shows what fits the search', async () => {
    app = await openApp('/floor-maps/floors/hall/edit');
    const library = within(await screen.findByTestId('library-sidebar'));

    fireEvent.change(library.getByLabelText('Search elements'), {target: {value: 'window'}});
    expect(library.getByRole('button', {name: /Window/})).toBeInTheDocument();
    expect(library.queryByRole('button', {name: /Door/})).not.toBeInTheDocument();
    fireEvent.change(library.getByLabelText('Search elements'), {target: {value: 'nothing like that'}});
    expect(library.queryByRole('button', {name: /Window/})).not.toBeInTheDocument();
});
