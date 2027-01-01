/** The dashboard over saved bookings. Everything but the database and the drawing of the floor is real. */
import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {noonToday} from '@/testing/eventTimes';
import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import {openApp, savePerson, seedOrganization, type OpenApp} from '@/testing/openApp';
import {savedBookings} from '@/testing/savedBookings';

const world = vi.hoisted(() => ({db: undefined as unknown}));
const db = () => world.db as FakeFirestore;
const saved = () => savedBookings(db());
let app: OpenApp;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));

const page = () => document.body.textContent ?? '';
const count = (status: 'Free' | 'Reserved' | 'Occupied') => page().match(new RegExp(`${status}(\\d+|—)`))?.[1];
const counts = () => ({free: count('Free'), reserved: count('Reserved'), occupied: count('Occupied')});

async function press(name: string | RegExp) {
    await act(async () => { fireEvent.click(screen.getByRole('button', {name})); });
    await app.settle();
}

beforeEach(() => {
    vi.useFakeTimers({toFake: ['Date'], now: noonToday()});
    world.db = createFakeFirestore();
    seedOrganization(db());
});

afterEach(() => vi.useRealTimers());

describe('on the day of an event', () => {
    beforeEach(() => saved().gala());

    test('counts its tables, and follows what colleagues do without a reload', async () => {
        app = await openApp('/dashboard');
        await press(/^Event/);
        expect(counts()).toEqual({free: '2', reserved: '0', occupied: '0'});

        await act(async () => { saved().party('Bo'); });
        await waitFor(() => expect(counts()).toEqual({free: '1', reserved: '1', occupied: '0'}));
        await act(async () => { db().colleague.save('reservations/Bo', {status: 'checked_in'}); });
        await waitFor(() => expect(counts()).toEqual({free: '1', reserved: '0', occupied: '1'}));
        expect(page()).toMatch(/Arrived Reservations1 \/ 1/);
        await act(async () => { db().colleague.remove('reservations/Bo'); });
        await waitFor(() => expect(counts()).toEqual({free: '2', reserved: '0', occupied: '0'}));
    });

    test('says that it does not know, and never that a table is free, when the bookings can no longer be read', async () => {
        saved().party('Bo');
        app = await openApp('/dashboard');
        await press(/^Event/);
        expect(count('Free')).toBe('1');

        await act(async () => { db().refuseAll('unavailable'); });
        await app.settle();
        expect(screen.getByText('Unable to load the overview')).toBeInTheDocument();
        expect(page()).toMatch(/Tables Occupied—/);
        expect(count('Free')).toBeUndefined();
    });

    test('opens the floor of the event, and the page to search it', async () => {
        saved().party('Bo');
        app = await openApp('/dashboard');
        await press(/^Event/);
        await press('Open Floor Map');
        expect(app.location().pathname).toBe('/operations/events/gala/floors/hall');
        expect(app.location().search).toBe('');
    });

    test('a guest upstairs is found by name, and the floor opens upstairs', async () => {
        db().colleague.save('floorMaps/hall', {secondLevel: {canvasWidth: 1000, canvasHeight: 700, gridStep: 20, backgroundColor: '#333333'}});
        db().colleague.save('tables/t2', {level: 2});
        saved().party('Bo');
        app = await openApp('/dashboard');
        await press(/^Event/);
        fireEvent.change(screen.getByPlaceholderText('Search for guests or tables'), {target: {value: 'bo kos'}});
        expect(screen.getByRole('button', {name: 'Floor 2'})).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getAllByRole('status').map(({textContent}) => textContent).join()).toMatch(/T2/);

        await press('Open Floor Map');
        expect(app.location()).toMatchObject({pathname: '/operations/events/gala/floors/hall', search: '?level=2'});
    });
});

test('who may see the floor but no reservations reads no names of the guests of an event', async () => {
    saved().gala();
    saved().party('Bo');
    savePerson(db(), 'mia', 'staff', {permissions: {floors: 1, tables: 1, events: 1}, capabilities: {'dashboard.view': true, 'floorPreview.view': true}});
    app = await openApp('/dashboard', {as: 'mia'});
    await press(/^Event/);

    expect(screen.getByRole('button', {name: 'Open Floor Map'})).toBeInTheDocument();
    expect(page()).not.toMatch(/Bo Kos/);
});

describe('on a day without an event', () => {
    test('counts the tables of the restaurant', async () => {
        saved().dinner('Ada');
        saved().dinner('Cy', {tableId: 't2', status: 'checked_in', startsAt: new Date(Date.now() - 600_000).toISOString()});
        app = await openApp('/dashboard');
        await waitFor(() => expect(counts()).toEqual({free: '0', reserved: '1', occupied: '1'}));
        await press('Open Floor Map');
        expect(app.location().pathname).toBe('/operations/reservations/floor/hall');
    });

    test('shows nobody the guests who may not see reservations', async () => {
        saved().dinner('Ada');
        savePerson(db(), 'mia', 'staff', {permissions: {floors: 1, tables: 1}, capabilities: {'dashboard.view': true}});
        app = await openApp('/dashboard', {as: 'mia'});

        expect(page()).not.toMatch(/Ada/);
        expect(db().takeReads().filter((read) => read.startsWith('guestProfiles'))).toEqual([]);
        expect(within(document.body).queryByText(/Something went wrong|Unable to load/)).not.toBeInTheDocument();
    });

    test('the floor upstairs opens upstairs', async () => {
        db().colleague.save('floorMaps/hall', {secondLevel: {canvasWidth: 1000, canvasHeight: 700, gridStep: 20, backgroundColor: '#333333'}});
        app = await openApp('/dashboard');
        await press('Floor 2');
        await press('Open Floor Map');
        expect(app.location()).toMatchObject({pathname: '/operations/reservations/floor/hall', search: '?level=2'});
    });
});
