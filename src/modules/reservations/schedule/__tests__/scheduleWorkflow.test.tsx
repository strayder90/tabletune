/** The schedule and the restaurant floor from the first click to the database. Everything but the database and the drawing of the floor is real. */
import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {noonToday, openEveryDay} from '@/testing/eventTimes';
import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import {openApp, savePerson, seedOrganization, type OpenApp} from '@/testing/openApp';
import {dayFromToday, hoursFromNow, savedBookings} from '@/testing/savedBookings';

const world = vi.hoisted(() => ({db: undefined as unknown}));
const db = () => world.db as FakeFirestore;
let app: OpenApp;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));
vi.mock('@modules/floorEditor/components/FloorCanvas', () => import('@/testing/FloorCanvasStandIn'));

const SCHEDULE = '/operations/schedule';
const FLOOR = '/operations/reservations/floor/hall';
const saved = () => savedBookings(db());
const stored = (id: string) => saved().stored(id);
const millis = (value: unknown) => (value as {toMillis: () => number}).toMillis();
const button = (name: string | RegExp) => screen.getByRole('button', {name});
const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

async function press(name: string | RegExp) {
    await act(async () => { fireEvent.click(button(name)); });
    await app.settle();
}

function nameTheGuest(firstName: string) {
    fireEvent.change(screen.getByRole('textbox', {name: /First Name/}), {target: {value: firstName}});
    fireEvent.change(screen.getByRole('textbox', {name: /Last Name/}), {target: {value: 'Lang'}});
}

beforeEach(() => {
    vi.useFakeTimers({toFake: ['Date'], now: noonToday()});
    vi.stubGlobal('DragEvent', MouseEvent);
    world.db = createFakeFirestore();
    seedOrganization(db());
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('the schedule of a day', () => {
    test('without bookings shows every table free and no guests', async () => {
        app = await openApp(SCHEDULE);

        expect(button(/Total Guests\s*0/)).toBeInTheDocument();
        expect(screen.getByRole('group', {name: 'T1 schedule'})).toBeEmptyDOMElement();
        expect(screen.getByRole('group', {name: 'T2 schedule'})).toBeEmptyDOMElement();
    });

    test('shows each booking at its table and time, and the next day has its own', async () => {
        saved().dinner('Ada');
        saved().dinner('Bo', {tableId: 't2', startsAt: hoursFromNow(1)});
        saved().dinner('Cy', {serviceDate: dayFromToday(1), startsAt: hoursFromNow(26), endsAt: hoursFromNow(27)});
        app = await openApp(SCHEDULE);

        expect(within(screen.getByRole('group', {name: 'T1 schedule'})).getByRole('button')).toHaveAccessibleName('Ada Kos, 2 guests, 13:00');
        expect(within(screen.getByRole('group', {name: 'T2 schedule'})).getByRole('button')).toHaveAccessibleName('Bo Kos, 2 guests, 13:00');
        await press('Next period');
        expect(button('Cy Kos, 2 guests, 14:00')).toBeInTheDocument();
        expect(screen.queryByText('Ada Kos')).not.toBeInTheDocument();
        await press('Previous period');
        expect(button('Ada Kos, 2 guests, 13:00')).toBeInTheDocument();
    });

    test('of a venue in another time zone is read on the clock of the venue', async () => {
        // Three in the afternoon in UTC is one at night in Auckland or two, and the day there began long ago.
        db().colleague.save('venues/bar', {timeZone: 'Asia/Kolkata', serviceHours: openEveryDay('08:00', '23:00')});
        saved().dinner('Ada');
        app = await openApp(SCHEDULE);

        expect(button('Ada Kos, 2 guests, 18:30')).toBeInTheDocument();
    });

    test('of a venue that closes after midnight holds the guests who come then', async () => {
        db().colleague.save('venues/bar', {serviceHours: openEveryDay('18:00', '03:00')});
        vi.setSystemTime(noonToday() + 8 * 3_600_000);
        saved().dinner('Ada', {startsAt: hoursFromNow(5), endsAt: hoursFromNow(6)});
        app = await openApp(SCHEDULE);

        expect(button('Ada Kos, 2 guests, 01:00')).toBeInTheDocument();
        // After midnight the same working day goes on.
        await app.close();
        vi.setSystemTime(Date.now() + 5.5 * 3_600_000);
        app = await openApp(SCHEDULE);
        expect(button('Ada Kos, 2 guests, 01:00')).toBeInTheDocument();
    });

    test('takes up what a colleague books and cancels while it is open', async () => {
        app = await openApp(SCHEDULE);
        await act(async () => { saved().dinner('Ada'); });
        expect(await screen.findByRole('button', {name: /^Ada Kos/})).toBeInTheDocument();
        await act(async () => { db().colleague.save('reservations/Ada', {status: 'cancelled'}); });
        await waitFor(() => expect(screen.queryByRole('button', {name: /^Ada Kos/})).not.toBeInTheDocument());
    });

    test('that cannot be loaded says so and is there after another try', async () => {
        saved().dinner('Ada');
        db().refuseReads('unavailable');
        app = await openApp(SCHEDULE);
        expect(screen.queryByText(/Ada Kos/)).not.toBeInTheDocument();
        db().refuseReads(null);
        await press(/Retry|Try again/i);

        expect(await screen.findByRole('button', {name: /^Ada Kos/})).toBeInTheDocument();
    });
});

describe('a booking of the schedule', () => {
    const drag = async (name: RegExp, table: string, clientY: number) => {
        fireEvent.dragStart(button(name), {clientY: 0, dataTransfer: {setData: vi.fn(), effectAllowed: 'move'}});
        await act(async () => { fireEvent.drop(screen.getByRole('group', {name: `${table} schedule`}), {clientY}); });
        await app.settle();
    };

    test('that is dragged to another table and time is saved there, with the length of its stay', async () => {
        saved().dinner('Ada');
        app = await openApp(SCHEDULE);
        await drag(/^Ada Kos/, 'T2', 0);

        expect(stored('Ada')).toMatchObject({tableId: 't2'});
        // The top of the grid is when the venue opens.
        expect(millis(stored('Ada')!.startsAt)).toBe(noonToday() - 4 * 3_600_000);
        expect(millis(stored('Ada')!.endsAt) - millis(stored('Ada')!.startsAt)).toBe(2 * 3_600_000);
        expect(screen.getByText('Reservation updated.')).toBeInTheDocument();
        await act(async () => { fireEvent.click(within(screen.getByText('Reservation updated.').closest<HTMLElement>('[role="status"], [role="alert"]')!).getByRole('button')); });
        expect(screen.queryByText('Reservation updated.')).not.toBeInTheDocument();
    });

    test('cannot be dragged onto guests who have the table at that time', async () => {
        saved().dinner('Ada');
        saved().dinner('Bo', {tableId: 't2', startsAt: hoursFromNow(-4), endsAt: hoursFromNow(2), status: 'checked_in'});
        app = await openApp(SCHEDULE);
        const before = {...stored('Ada')};
        await drag(/^Ada Kos/, 'T2', 0);

        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(stored('Ada')).toEqual(before);
    });

    test('that is added here waits for a table, and is in the list of the day', async () => {
        app = await openApp(SCHEDULE);
        await press('Add Reservation');
        nameTheGuest('Ivo');
        await press('Create');
        await noDialog();
        const [{id}] = db().list('reservations') as [{id: string}];
        expect(stored(id)).toMatchObject({status: 'waiting', tableId: null, bookingSource: 'schedule', serviceDate: dayFromToday()});

        await press(/^Reservations\s*1/);
        await press(/^Ivo Lang, 2 guests/);
        expect(screen.getByText('Not assigned')).toBeInTheDocument();
    });

    test('is checked in from its details', async () => {
        saved().dinner('Ada');
        app = await openApp(SCHEDULE);
        await press(/^Ada Kos/);
        await press('Check');
        await noDialog();

        expect(stored('Ada')?.status).toBe('checked_in');
        expect(screen.getByText('Reservation checked in.')).toBeInTheDocument();
    });

    test('that cannot be checked in stays as it is, with the reason in the details', async () => {
        saved().dinner('Ada');
        app = await openApp(SCHEDULE);
        await press(/^Ada Kos/);
        db().refuseSaves('unavailable');
        await press('Check');

        expect(within(screen.getByRole('dialog')).getByRole('alert')).toBeInTheDocument();
        expect(stored('Ada')?.status).toBe('confirmed');
    });

    test('is found at its table on the floor, and the way back leads to the same day', async () => {
        saved().dinner('Ada', {serviceDate: dayFromToday(1), startsAt: hoursFromNow(25), endsAt: hoursFromNow(27)});
        app = await openApp(SCHEDULE);
        await press('Next period');
        await press(/^Ada Kos/);
        await press('View table on floor');
        expect(app.location().pathname).toBe(FLOOR);
        expect(app.location().search).toContain(`date=${dayFromToday(1)}`);
        await press('Back');
        expect(app.location().pathname).toBe(SCHEDULE);
        expect(button(/^Ada Kos/)).toBeInTheDocument();
    });
});

describe('the restaurant floor', () => {
    test('a free table takes a new booking, which shows at once', async () => {
        app = await openApp(FLOOR);
        await press('t1 free');
        expect(app.location().pathname).toBe(`${FLOOR}/tables/t1/add`);
        nameTheGuest('Ivo');
        await press('Create');
        await noDialog();

        expect(db().list('reservations')).toMatchObject([{tableId: 't1', bookingSource: 'floor', bookingType: 'service', status: 'pending'}]);
        expect(button('t1 reserved')).toBeInTheDocument();
        expect(button('t2 free')).toBeInTheDocument();
    });

    test('more guests than the table has seats are refused', async () => {
        app = await openApp(`${FLOOR}/tables/t1/add`);
        nameTheGuest('Ivo');
        fireEvent.change(screen.getByRole('spinbutton', {name: /Guests/}), {target: {value: '5'}});
        await press('Create');

        expect(screen.getByRole('alert')).toHaveTextContent('The selected table cannot accommodate this party.');
        expect(db().list('reservations')).toEqual([]);
    });

    test('a taken table shows its guests, who are checked in and leave it again', async () => {
        saved().dinner('Ada', {startsAt: hoursFromNow(-0.25), guestsCount: 1, tag: 'VIP'});
        saved().guest('Ada', {phoneNumber: '+381601234567'});
        app = await openApp(FLOOR);
        await press('t1 reserved');
        const card = within(screen.getByRole('dialog'));
        expect(card.getByText('1 Guest')).toBeInTheDocument();
        expect(card.getByText('VIP')).toBeInTheDocument();
        expect(card.getByText('+381601234567')).toBeInTheDocument();

        await press('Check');
        await noDialog();
        expect(stored('Ada')?.status).toBe('checked_in');
        expect(button('t1 occupied')).toBeInTheDocument();

        await press('t1 occupied');
        await press('Free');
        await noDialog();
        expect(stored('Ada')?.status).toBe('completed');
        expect(button('t1 free')).toBeInTheDocument();
    });

    test('a table that could not be freed stays taken, and the message can be closed', async () => {
        saved().dinner('Ada', {startsAt: hoursFromNow(-0.25), status: 'checked_in'});
        app = await openApp(FLOOR);
        await press('t1 occupied');
        db().refuseSaves('unavailable');
        await press('Free');
        const alert = screen.getByRole('alert');

        expect(stored('Ada')?.status).toBe('checked_in');
        await act(async () => { fireEvent.click(within(alert).getByRole('button', {name: 'Close'})); });
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    test('shows the next day only its own bookings', async () => {
        saved().dinner('Ada', {serviceDate: dayFromToday(1), startsAt: hoursFromNow(25), endsAt: hoursFromNow(27)});
        app = await openApp(FLOOR);
        expect(button('t1 free')).toBeInTheDocument();
        await app.go(`${FLOOR}?date=${dayFromToday(1)}`);
        expect(button('t1 reserved')).toBeInTheDocument();
        expect(screen.getByText(/^Showing /)).toBeInTheDocument();
    });

    test('a table of an event tonight is not offered to guests from day to day', async () => {
        saved().gala({startDate: `${dayFromToday()}T12:30:00`, endDate: `${dayFromToday()}T22:00:00`});
        saved().party('Bo', {time: '12:30'});
        app = await openApp(FLOOR);

        expect(button('t2 reserved')).toBeInTheDocument();
        await press('t2 reserved');
        expect(screen.queryByRole('button', {name: 'Create'})).not.toBeInTheDocument();
        expect(within(screen.getByRole('dialog')).getByText('Bo Kos')).toBeInTheDocument();
    });
});

describe('guests who wait for a table', () => {
    const waiting = (changes: object = {}) => saved().dinner('Ada', {status: 'waiting', tableId: null, ...changes});
    const openAssignment = async () => {
        app = await openApp('/operations/reservations?mode=restaurant');
        await press(/1\s*Waiting/);
        await act(async () => { fireEvent.click(screen.getByText('Ada Kos')); });
        await app.settle();
        await press(/Assign/);
        expect(app.location().pathname).toBe(FLOOR);
    };

    test('get a free table after a question, and it is theirs at once', async () => {
        waiting();
        await openAssignment();
        await press('t2 free');
        expect(stored('Ada')?.tableId).toBeNull();
        await press(/^(Assign|Confirm|Yes)/);
        await noDialog();

        expect(stored('Ada')).toMatchObject({tableId: 't2', status: 'confirmed'});
        expect(screen.getByText('Table assigned.')).toBeInTheDocument();
        expect(button('t2 reserved')).toBeInTheDocument();
    });

    test('are not given a table that is too small or that others sit at', async () => {
        waiting({guestsCount: 6});
        saved().dinner('Bo', {status: 'checked_in', startsAt: hoursFromNow(-1)});
        await openAssignment();
        await press('t2 free');
        expect(screen.getByText('This table cannot accommodate the selected party.')).toBeInTheDocument();
        await press('t1 occupied');
        expect(screen.getByText('Table has a different reservation assigned.')).toBeInTheDocument();
        expect(stored('Ada')?.tableId).toBeNull();
    });

    test('whom a colleague seats first are not assigned a second time', async () => {
        waiting();
        await openAssignment();
        await press('t2 free');
        db().hold();
        db().colleague.save('reservations/Ada', {tableId: 't1', status: 'confirmed'});
        await press(/^(Assign|Confirm|Yes)/);

        expect(screen.getByText('Reservation no longer available')).toBeInTheDocument();
        expect(stored('Ada')?.tableId).toBe('t1');
        await act(async () => { db().release(); });
    });
});

describe('what somebody may do in the schedule', () => {
    const openAs = async (permissions: object, path = SCHEDULE) => {
        savePerson(db(), 'mia', 'hostess', {permissions: {tables: 1, floors: 1, events: 1, ...permissions}});
        app = await openApp(path, {as: 'mia'});
    };

    test('only looking: bookings cannot be opened, moved or added', async () => {
        saved().dinner('Ada');
        await openAs({schedule: 1});

        expect(screen.getByRole('group', {name: /^Ada Kos/})).not.toHaveAttribute('draggable', 'true');
        expect(screen.queryByRole('button', {name: /^Ada Kos/})).not.toBeInTheDocument();
        expect(button('Add Reservation')).toBeDisabled();
    });

    test('a table opened by its address takes no booking without the right to add one', async () => {
        await openAs({schedule: 1, reservations: 1}, `${FLOOR}/tables/t1/add`);

        expect(screen.queryByRole('button', {name: 'Create'})).not.toBeInTheDocument();
        expect(db().list('reservations')).toEqual([]);
    });
});

describe('a floor with two storeys', () => {
    beforeEach(() => {
        db().colleague.save('floorMaps/hall', {secondLevel: {canvasWidth: 1000, canvasHeight: 700, gridStep: 20, backgroundColor: '#333333'}});
        db().colleague.save('tables/t2', {level: 2});
    });

    test('a guest without a table is taken from the schedule to the storey that is open there', async () => {
        saved().dinner('Ada', {tableId: null, status: 'waiting'});
        app = await openApp(SCHEDULE);
        await press('Floor 2');
        await press('Assign reservations');
        await act(async () => { fireEvent.click(screen.getByText(/Ada Kos/)); });
        await app.settle();
        await press('Assign table');

        expect(app.location().pathname).toBe(FLOOR);
        expect(app.location().search).toContain('level=2');
    });

    test('another day of the floor keeps the storey', async () => {
        app = await openApp(`${FLOOR}?level=2`);
        await press(/Filters/);
        await press('Next day');

        expect(app.location().search).toContain(`date=${dayFromToday(1)}`);
        expect(app.location().search).toContain('level=2');
    });
});

test('the list of the day opens from its total and closes again', async () => {
    saved().dinner('Ada');
    app = await openApp(SCHEDULE);
    await press(/^Reservations\s*1/);
    expect(within(screen.getByRole('dialog')).getByText('Ada Kos')).toBeInTheDocument();
    await press('Close reservations');
    await noDialog();
});

test('after closing time the day reads as closed, and pressing its tab again changes nothing', async () => {
    db().colleague.save('venues/bar', {serviceHours: openEveryDay('08:00', '16:00')});
    saved().gala();
    vi.setSystemTime(noonToday() + 5 * 3_600_000);
    app = await openApp(SCHEDULE);

    expect(button(/^Day to day/)).toHaveTextContent('Closed');
    await press(/^Event/);
    expect(button(/^Event/)).toHaveAttribute('aria-pressed', 'true');
    await press(/^Event/);
    expect(button(/^Event/)).toHaveAttribute('aria-pressed', 'true');
});

test('who works with the schedule alone may delete a booking from the floor', async () => {
    saved().dinner('Ada');
    savePerson(db(), 'mia', 'manager', {permissions: {schedule: 15, floors: 1, tables: 1}});
    app = await openApp(`${FLOOR}/tables/t1/reservations/Ada/edit`, {as: 'mia'});
    await press('Delete');
    await act(async () => { fireEvent.click(within(screen.getAllByRole('dialog').at(-1)!).getByRole('button', {name: 'Delete'})); });
    await app.settle();

    expect(stored('Ada')).toBeUndefined();
});

describe('during an event', () => {
    beforeEach(() => {
        saved().gala();
        vi.setSystemTime(noonToday() + 7.5 * 3_600_000);
    });

    test('a guest without a time and a table can still be given a table', async () => {
        saved().party('Bo', {tableId: null, time: ''});
        app = await openApp(SCHEDULE);
        await press('Assign reservations');
        expect(screen.getByText(/Time unavailable/)).toBeInTheDocument();
        await act(async () => { fireEvent.click(screen.getByText(/Bo Kos/)); });
        await app.settle();
        await press('Assign table');

        expect(app.location().pathname).toBe('/operations/reservations/assign/Bo');
        expect(button('t1 free')).toBeInTheDocument();
    });

    test('Today leads back from another day', async () => {
        app = await openApp(SCHEDULE);
        const day = () => screen.getByRole('heading', {level: 2}).textContent;
        const today = day();

        await press('Next period');
        expect(day()).not.toBe(today);
        await press('Today');
        expect(day()).toBe(today);
    });
});
