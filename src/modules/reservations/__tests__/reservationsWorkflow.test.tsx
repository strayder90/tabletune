/** Reservations from the first click to the database. Everything but the database and the drawing of the floor is real. */
import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {noonToday} from '@/testing/eventTimes';
import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import {openApp, savePerson, seedOrganization, type OpenApp} from '@/testing/openApp';
import {dayFromToday, hoursFromNow, savedBookings} from '@/testing/savedBookings';

const world = vi.hoisted(() => ({db: undefined as unknown}));
const db = () => world.db as FakeFirestore;
let app: OpenApp;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));
vi.mock('@modules/floorEditor/components/FloorCanvas', () => import('@/testing/FloorCanvasStandIn'));

const saved = () => savedBookings(db());
const stored = (id: string) => saved().stored(id);
const RESTAURANT = '/operations/reservations?mode=restaurant';
const ALL = 15;

const field = (name: RegExp | string) => within(screen.getByRole('dialog')).getByRole('textbox', {name});
const type = (name: RegExp, value: string) => fireEvent.change(field(name), {target: {value}});
const button = (name: string | RegExp) => screen.getByRole('button', {name});
const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

async function press(name: string | RegExp) {
    await act(async () => { fireEvent.click(button(name)); });
    await app.settle();
}

async function fromMenu(name: string, item: string) {
    fireEvent.click(await screen.findByRole('button', {name: `Actions for ${name} Kos`}));
    await act(async () => { fireEvent.click(screen.getByRole('menuitem', {name: item})); });
    await app.settle();
}

beforeEach(() => {
    vi.useFakeTimers({toFake: ['Date'], now: noonToday()});
    world.db = createFakeFirestore();
    seedOrganization(db());
    saved().gala();
});

afterEach(() => vi.useRealTimers());

describe('a restaurant booking', () => {
    test('made from the list waits for a table, with its guest, and shows without a reload', async () => {
        app = await openApp(RESTAURANT);
        await press('Add Reservation');
        type(/First Name/, 'Ivo');
        type(/Last Name/, 'Lang');
        fireEvent.change(screen.getByRole('spinbutton', {name: /Guests/}), {target: {value: '3'}});
        await press('Create');
        await noDialog();
        await press(/1\s*Waiting/);

        expect(await screen.findByText('Ivo Lang')).toBeInTheDocument();
        const [booking] = db().list('reservations') as {guestId: string}[];
        expect(booking).toMatchObject({
            organizationId: 'org', venueId: 'bar', bookingType: 'service', bookingSource: 'list', status: 'waiting', tableId: null, guestsCount: 3, createdBy: 'olga', serviceDate: dayFromToday(),
        });
        expect(db().read(`guestProfiles/${booking!.guestId}`)).toMatchObject({firstName: 'Ivo', lastName: 'Lang', organizationId: 'org'});
    });

    test('that is changed keeps its table and everything nobody touched', async () => {
        saved().dinner('Ada', {tag: 'VIP'});
        app = await openApp(RESTAURANT);
        await fromMenu('Ada', 'Edit');
        expect(button('Save')).toBeDisabled();
        type(/Notes/, 'By the window');
        await press('Save');
        await noDialog();

        expect(stored('Ada')).toMatchObject({notes: 'By the window', tableId: 't1', tag: 'VIP', status: 'confirmed', guestsCount: 2, startsAt: expect.anything()});
    });

    test('whose guests come is checked in after one question', async () => {
        saved().dinner('Ada');
        app = await openApp(RESTAURANT);
        await act(async () => { fireEvent.click(await screen.findByText('Ada Kos')); });
        await press('Check');
        expect(stored('Ada')?.status).toBe('confirmed');
        await press(/^(Check in|Check|Confirm)$/i);
        await noDialog();

        expect(stored('Ada')?.status).toBe('checked_in');
    });

    test('is not checked in when the question is cancelled', async () => {
        saved().dinner('Ada');
        app = await openApp('/operations/reservations/Ada/details?mode=restaurant');
        await press('Check');
        await press('Cancel');

        expect(stored('Ada')?.status).toBe('confirmed');
    });

    test('stays in the list, with the reason, when the check-in is refused', async () => {
        saved().dinner('Ada');
        app = await openApp('/operations/reservations/Ada/details?mode=restaurant');
        await press('Check');
        db().refuseSaves('unavailable');
        await press(/^(Check in|Check|Confirm)$/i);

        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(stored('Ada')?.status).toBe('confirmed');
    });

    test('is found on the floor from its details', async () => {
        saved().dinner('Ada');
        app = await openApp('/operations/reservations/Ada/details?mode=restaurant');
        await press('View table on floor');

        expect(app.location().pathname).toBe('/operations/reservations/floor/hall');
        expect(app.location().search).toContain('highlight=t1');
        expect(button('t1 reserved')).toBeInTheDocument();
    });

    test('of another day is out of the list, and a link to it still opens the form', async () => {
        saved().dinner('Ada', {serviceDate: dayFromToday(1), startsAt: hoursFromNow(25), endsAt: hoursFromNow(27)});
        app = await openApp(RESTAURANT);
        expect(screen.getByText('No restaurant reservations yet.')).toBeInTheDocument();

        await app.go('/operations/reservations/Ada/edit?mode=restaurant');
        expect(field(/First Name/)).toHaveValue('Ada');

        await app.go(RESTAURANT);
        await press('Next work day');
        expect(screen.getByText('Ada Kos')).toBeInTheDocument();
    });

    test('a link to a booking that is gone leads back to the list', async () => {
        app = await openApp('/operations/reservations/gone/edit?mode=restaurant');

        await waitFor(() => expect(app.location().pathname).toBe('/operations/reservations'));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
});

describe('a booking for an event', () => {
    test('made from the list waits for a table and belongs to the event', async () => {
        app = await openApp('/operations/reservations/add?eventId=gala');
        type(/First Name/, 'Ivo');
        type(/Last Name/, 'Lang');
        fireEvent.change(screen.getByRole('spinbutton', {name: /Guests/}), {target: {value: '4'}});
        await press('Create');
        await noDialog();

        expect(db().list('reservations')).toMatchObject([{eventId: 'gala', organizationId: 'org', venueId: 'bar', status: 'waiting', guestsCount: 4, date: dayFromToday()}]);
        expect(db().list('reservations')[0]?.tableId ?? null).toBeNull();
        await press(/1\s*Waiting/);
        expect(await screen.findByText('Ivo Lang')).toBeInTheDocument();
    });

    test('is checked in from its details, and its table is shown on the floor of the event', async () => {
        saved().party('Bo');
        app = await openApp('/operations/reservations/Bo/details?eventId=gala');
        await press('View table on a floor');
        expect(app.location().pathname).toBe('/operations/reservations/gala/floors/hall/tables/t2/edit');
        expect(button('t2 reserved')).toBeInTheDocument();

        await app.go('/operations/reservations/Bo/details?eventId=gala');
        await press('Check');
        expect(stored('Bo')?.status).toBe('checked_in');
    });

    test('that cannot be checked in says why and keeps its details open', async () => {
        saved().party('Bo');
        app = await openApp('/operations/reservations/Bo/details?eventId=gala');
        db().refuseSaves('unavailable');
        await press('Check');

        const error = screen.getByRole('alert');
        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
        expect(stored('Bo')?.status).toBe('confirmed');

        await act(async () => { fireEvent.click(within(error).getByRole('button', {name: 'Close'})); });
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});

describe('deleting', () => {
    test('asks first, removes only that booking, and frees its table for others', async () => {
        saved().dinner('Ada');
        saved().dinner('Bo', {tableId: 't2'});
        app = await openApp(RESTAURANT);
        await fromMenu('Ada', 'Delete');
        await press('Cancel');
        expect(stored('Ada')).toBeDefined();

        await waitFor(() => expect(screen.queryByText('Delete Reservation?')).not.toBeInTheDocument());
        await fromMenu('Ada', 'Delete');
        await press('Delete');
        await waitFor(() => expect(screen.queryByText('Ada Kos')).not.toBeInTheDocument());
        expect(stored('Ada')).toBeUndefined();
        expect(stored('Bo')).toMatchObject({tableId: 't2'});
        expect(screen.getByText('Bo Kos')).toBeInTheDocument();
    });

    test('that is refused tells the person that the booking is still there', async () => {
        saved().dinner('Ada');
        app = await openApp(RESTAURANT);
        await fromMenu('Ada', 'Delete');
        db().refuseSaves('permission-denied');
        await press('Delete');

        expect(screen.getByText('Ada Kos')).toBeInTheDocument();
        expect(stored('Ada')).toBeDefined();
        expect(await screen.findByRole('alert')).toHaveTextContent('You don’t have access');
        expect(screen.getByRole('button', {name: 'Delete'})).toBeEnabled();
    });
});

describe('what somebody may do', () => {
    const openAs = async (permissions: object, path = RESTAURANT) => {
        savePerson(db(), 'mia', 'hostess', {permissions: {tables: 1, floors: 1, events: 1, ...permissions}});
        app = await openApp(path, {as: 'mia'});
    };

    test('only looking: no way to add, change, check in or delete', async () => {
        saved().dinner('Ada');
        await openAs({reservations: 1});
        expect(await screen.findByText('Ada Kos')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Add Reservation'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /^Actions for/})).not.toBeInTheDocument();

        await app.go('/operations/reservations/Ada/details?mode=restaurant');
        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Check'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'View table on floor'})).not.toBeInTheDocument();
    });

    test('changing without deleting', async () => {
        saved().dinner('Ada');
        await openAs({reservations: 1 | 4});
        fireEvent.click(await screen.findByRole('button', {name: 'Actions for Ada Kos'}));
        expect(screen.getByRole('menuitem', {name: 'Edit'})).toBeInTheDocument();
        expect(screen.queryByRole('menuitem', {name: 'Delete'})).not.toBeInTheDocument();
    });

    test.each([['add', 1], ['Ada/edit', 1], ['Ada/edit', 1 | 2], ['add', 1 | 4]])('the address of /%s stays closed with the rights %i', async (path, reservations) => {
        saved().dinner('Ada');
        await openAs({reservations}, `/operations/reservations/${path}?mode=restaurant`);

        expect(await screen.findByText(/No access/i)).toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
});

test('bookings of another venue and of another organization are never shown', async () => {
    saved().dinner('Ada');
    saved().dinner('Nora', {venueId: 'club'});
    saved().dinner('Foe', {organizationId: 'rival'});
    saved().guest('Foe', {organizationId: 'rival'});
    savePerson(db(), 'mia', 'manager', {permissions: {reservations: ALL, tables: ALL, floors: ALL, events: ALL, schedule: ALL}});
    app = await openApp(RESTAURANT, {as: 'mia'});

    expect(await screen.findByText('Ada Kos')).toBeInTheDocument();
    expect(screen.queryByText(/Nora|Foe/)).not.toBeInTheDocument();
});

test('a booking that a colleague makes, changes and deletes is followed while the list is open', async () => {
    app = await openApp(RESTAURANT);
    expect(screen.queryByText('Ada Kos')).not.toBeInTheDocument();

    await act(async () => { saved().dinner('Ada'); });
    expect(await screen.findByText('Ada Kos')).toBeInTheDocument();
    await act(async () => { db().colleague.save('reservations/Ada', {status: 'checked_in'}); });
    await waitFor(() => expect(button(/1\s*CHECKED/i)).toBeInTheDocument());
    await act(async () => { db().colleague.remove('reservations/Ada'); });
    await waitFor(() => expect(screen.queryByText('Ada Kos')).not.toBeInTheDocument());
});

describe('a floor with two storeys', () => {
    beforeEach(() => {
        db().colleague.save('floorMaps/hall', {secondLevel: {canvasWidth: 1000, canvasHeight: 700, gridStep: 20, backgroundColor: '#333333'}});
        db().colleague.save('tables/t2', {level: 2});
    });

    test('opens where the table of the booking is, and the other storey is one press away', async () => {
        saved().party('Bo');
        app = await openApp('/operations/reservations/gala/floors/hall/tables/t2/edit');
        expect(button('Floor 2')).toHaveAttribute('aria-pressed', 'true');
        await press('Floor 1');
        expect(button('Floor 1')).toHaveAttribute('aria-pressed', 'true');
    });

    test('a waiting guest can be given a table on either of them', async () => {
        saved().party('Bo', {status: 'waiting', tableId: null});
        app = await openApp('/operations/reservations/assign/Bo');
        expect(button('Floor 1')).toHaveAttribute('aria-pressed', 'true');
        await press('Floor 2');
        expect(button('Floor 2')).toHaveAttribute('aria-pressed', 'true');
    });
});

test('a booking taken by an owner who never entered a name says so with the email', async () => {
    saved().dinner('Ada');
    db().colleague.save('users/olga', {firstName: '', lastName: '', email: 'olga@example.com'});
    app = await openApp('/operations/reservations/Ada/details?mode=restaurant');

    expect(within(screen.getByRole('dialog')).getByText('olga@example.com')).toBeInTheDocument();
});
