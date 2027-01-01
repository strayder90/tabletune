/** The tables of an event, as a list and as a floor plan. Everything but the database and the drawing of the floor is real. */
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
vi.mock('@modules/floorEditor/components/FloorCanvas', () => import('@/testing/FloorCanvasStandIn'));

const TABLES = '/operations/tables/events/gala/manage';
const page = () => document.body.textContent ?? '';
const counts = () => page().match(/(\d+)Reserved.*?(\d+)Available.*?(\d+)Occupied.*?(\d+)Total/)?.slice(1).map(Number);
const dialog = () => within(screen.getByRole('dialog'));

async function press(name: string | RegExp, role = 'button') {
    await act(async () => { fireEvent.click(screen.getByRole(role, {name})); });
    await app.settle();
}

beforeEach(() => {
    vi.useFakeTimers({toFake: ['Date'], now: noonToday()});
    world.db = createFakeFirestore();
    seedOrganization(db());
    saved().gala();
});

afterEach(() => vi.useRealTimers());

describe('the list', () => {
    test('counts the tables by what the bookings say, live, and filters by it', async () => {
        saved().party('Bo');
        app = await openApp(TABLES);
        expect(counts()).toEqual([1, 1, 0, 2]);

        await act(async () => { db().colleague.save('reservations/Bo', {status: 'checked_in'}); });
        await waitFor(() => expect(counts()).toEqual([0, 1, 1, 2]));
        fireEvent.click(screen.getByText('Occupied', {selector: 'p, span, h6'}));
        await waitFor(() => expect(screen.queryByText('Table 1')).not.toBeInTheDocument());
        expect(screen.getByText('Table 2')).toBeInTheDocument();
        expect(page()).toMatch(/Bo Kos/);
    });

    test('finds a table by its guest and says when nobody fits', async () => {
        saved().party('Bo');
        app = await openApp(TABLES);
        fireEvent.change(screen.getByPlaceholderText('Search guests...'), {target: {value: 'bo'}});
        await waitFor(() => expect(screen.queryByText('Table 1')).not.toBeInTheDocument());
        expect(screen.getByText('Table 2')).toBeInTheDocument();

        fireEvent.change(screen.getByPlaceholderText('Search guests...'), {target: {value: 'nobody'}});
        expect(await screen.findByText('No tables match the filter')).toBeInTheDocument();
    });

    test('shows no table as free while nobody can say who has booked', async () => {
        saved().party('Bo');
        app = await openApp(TABLES);
        await act(async () => { db().refuseAll('unavailable', 'reservations'); });
        await app.settle();

        expect(screen.getByText('Unable to say which tables are free')).toBeInTheDocument();
        expect(page()).not.toMatch(/Available/);
    });
});

describe('the floor plan', () => {
    test('opens the booking of a table, which can be checked in and changed', async () => {
        saved().party('Bo');
        app = await openApp(TABLES);
        await press('Floor Plan', 'tab');
        await press('t2 reserved');
        expect(dialog().getByText(/Bo/)).toBeInTheDocument();
        await press(/^Check/);

        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(saved().stored('Bo')?.status).toBe('checked_in');
        expect(screen.getByRole('button', {name: 't2 occupied'})).toBeInTheDocument();

        await press('t2 occupied');
        await press(/^Edit/);
        await waitFor(() => expect(dialog().getByDisplayValue('Bo')).toBeInTheDocument());
        fireEvent.change(dialog().getByRole('spinbutton', {name: /Guests/}), {target: {value: '3'}});
        // Save waits for the names of the team.
        await waitFor(() => expect(screen.getByRole('button', {name: 'Save'})).toBeEnabled());
        await press('Save');
        await waitFor(() => expect(saved().stored('Bo')?.guestsCount).toBe(3));
    });

    test('keeps the details open with the reason when the check-in is refused', async () => {
        saved().party('Bo');
        app = await openApp(TABLES);
        await press('Floor Plan', 'tab');
        await press('t2 reserved');
        db().refuseSaves('permission-denied');
        await press(/^Check/);

        expect(saved().stored('Bo')?.status).toBe('confirmed');
        expect(dialog().getAllByText(/Bo/)).not.toHaveLength(0);
        expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    test('a guest from day to day opens with the form of the restaurant', async () => {
        saved().dinner('Ada', {startsAt: new Date(Date.now() + 6 * 3_600_000).toISOString(), endsAt: new Date(Date.now() + 8 * 3_600_000).toISOString()});
        app = await openApp(TABLES);
        await press('Floor Plan', 'tab');
        await press('t1 reserved');
        expect(dialog().getByText('Day to day')).toBeInTheDocument();
        await press(/^Edit/);

        expect(await screen.findByDisplayValue('Ada')).toBeInTheDocument();
        expect(screen.getByRole('dialog')).toHaveTextContent(/Work date/i);
    });

    test('the booking can still be changed when a colleague takes its table away while it is read', async () => {
        saved().party('Bo');
        app = await openApp(TABLES);
        await press('Floor Plan', 'tab');
        await press('t2 reserved');
        await act(async () => { db().colleague.save('reservations/Bo', {status: 'waiting', tableId: null}); });
        await press(/^Edit/);

        await waitFor(() => expect(dialog().getByDisplayValue('Bo')).toBeInTheDocument());
        expect(screen.getByRole('dialog')).toHaveTextContent(/T2/);
    });

    test('a free table takes a booking for the event', async () => {
        app = await openApp(TABLES);
        await press('Floor Plan', 'tab');
        await press('t1 free');
        expect(screen.getByRole('dialog')).toHaveTextContent(/T1/);
    });

    test('offers nothing to change to somebody who may only look', async () => {
        saved().party('Bo');
        savePerson(db(), 'mia', 'staff', {permissions: {tables: 1, events: 1, reservations: 1, floors: 1}});
        app = await openApp(TABLES, {as: 'mia'});
        await press('Floor Plan', 'tab');
        await press('t2 reserved');

        expect(dialog().queryByRole('button', {name: /^(Edit|Check|Free)/})).not.toBeInTheDocument();
    });

    test('on two floors each floor lists only its own tables', async () => {
        db().colleague.save('floorMaps/hall', {secondLevel: {canvasWidth: 1000, canvasHeight: 700, gridStep: 20, backgroundColor: '#333333'}});
        db().colleague.save('tables/t2', {level: 2});
        app = await openApp(TABLES);
        expect(screen.queryByText('Table 2')).not.toBeInTheDocument();
        fireEvent.click(screen.getByText('Total'));
        expect(screen.getByText('Table 1')).toBeInTheDocument();
        await press('Floor 2');
        expect(screen.getByText('Table 2')).toBeInTheDocument();
        expect(screen.queryByText('Table 1')).not.toBeInTheDocument();
    });
});

test('the list of events leads to the tables of the chosen one, and back', async () => {
    app = await openApp('/operations/tables');
    fireEvent.click(await screen.findByText('Gala'));
    await app.settle();
    expect(app.location().pathname).toBe(TABLES);
    await press('Back');
    expect(app.location().pathname).toBe('/operations/tables');
    await press('Go back');
    expect(app.location().pathname).toBe('/dashboard');
});

test('a booking without a name of its guest, taken by somebody without one, still says who to ask', async () => {
    saved().party('Bo', {guestName: null});
    db().colleague.save('guestProfiles/Bo', {firstName: '', lastName: ''});
    db().colleague.save('users/olga', {firstName: '', lastName: '', email: 'olga@example.com'});
    app = await openApp(TABLES);
    expect(page()).toMatch(/Unknown/);

    await press('Floor Plan', 'tab');
    await press('t2 reserved');
    expect(dialog().getByText('olga@example.com')).toBeInTheDocument();
});
