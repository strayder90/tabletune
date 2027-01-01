/**
 * What a hostess sees of a table from the moment a booking is saved. The pages, their forms, the hooks and the transactions are
 * the real ones; only the database and the drawing of the floor are doubles. The database keeps every report back until a test
 * lets it through, so a table that is right here is right without it.
 */
import {QueryClientProvider} from '@tanstack/react-query';
import type {QueryClient} from '@tanstack/react-query';
import {act, cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';
import {useEffect} from 'react';
import {Timestamp} from 'firebase/firestore';
import {Provider} from 'react-redux';
import {MemoryRouter, Route, Routes, useNavigate} from 'react-router-dom';
import type {NavigateFunction} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {closeLiveQueries} from '@/hooks/liveQuery';
import {createTestQueryClient} from '@/hooks/__tests__/testUtils';
import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import EventFloorPage from '@modules/floorEditor/pages/EventFloorPage';
import AssignTablePage from '@modules/reservations/pages/AssignTablePage';
import ReservationFloorPlanPage from '@modules/reservations/pages/ReservationFloorPlanPage';
import RestaurantFloorPage from '@modules/reservations/schedule/pages/RestaurantFloorPage';
import EventAllTablesPage from '@modules/tables/pages/EventAllTablesPage';
import {login} from '@redux/authentication/AuthenticationSlice';
import {createAppStore} from '@redux/store';
import {selectVenue} from '@redux/venue/VenueSlice';

const world = vi.hoisted(() => ({db: undefined as unknown, seen: [] as string[], mounted: 0}));
const db = () => world.db as FakeFirestore;

vi.mock('firebase/firestore', async (importOriginal) => ({
    ...await importOriginal<typeof import('firebase/firestore')>(),
    ...Object.fromEntries(['collection', 'doc', 'getDoc', 'getDocs', 'getDocsFromServer', 'runTransaction', 'query', 'where', 'orderBy', 'limit', 'documentId',
        'serverTimestamp', 'addDoc', 'setDoc', 'updateDoc', 'deleteDoc', 'onSnapshot'].map((name) =>
        [name, (...args: unknown[]) => ((world.db as FakeFirestore).sdk as Record<string, (...all: unknown[]) => unknown>)[name]!(...args)])),
}));
vi.mock('@modules/dashboard/hooks/useDrawer', () => ({useDrawer: () => ({toggleDrawer: vi.fn(), isDrawerOpen: false})}));
vi.mock('@modules/floorEditor/components/FloorCanvas', () => {
    function FloorCanvas({tableStatusOverride = {}, onTableClick}: {tableStatusOverride?: Record<string, string>; onTableClick?: (id: string) => void}) {
        const statuses = ['t1', 't2'].map((id) => `${id} ${tableStatusOverride[id] ?? 'free'}`).join(', ');

        useEffect(() => { world.mounted += 1; }, []);
        // Every drawing counts: a table that is free for one of them was offered to somebody.
        useEffect(() => { if (world.seen.at(-1) !== statuses) world.seen.push(statuses); }, [statuses]);

        return <div data-testid='floor'>
            <output>{statuses}</output>
            {['t1', 't2'].map((id) => <button key={id} onClick={() => onTableClick?.(id)}>Tap {id}</button>)}
        </div>;
    }

    return {default: FloorCanvas};
});

const HOUR = 3_600_000;
const today = () => new Date().toISOString().slice(0, 10);
const at = (hours: number) => Timestamp.fromMillis(Date.now() + hours * HOUR);
const FLOOR = '/operations/reservations/floor/floor';
const EVENT_FLOOR = '/operations/events/jazz/floors/floor';

function guest(id: string) {
    db().colleague.save(`guestProfiles/${id}`, {organizationId: 'org', firstName: id, lastName: 'Guest', email: '', phoneNumber: null, notes: '', tags: []});

    return {guestId: id, guestName: {firstName: id, lastName: 'Guest'}};
}

const shared = {organizationId: 'org', venueId: 'venue', guestsCount: 2, deposit: 0, depositCurrency: '', notes: '', tag: null, reservedBy: 'olga', createdBy: 'olga'};
const dinner = (id: string, changes: Record<string, unknown> = {}) => db().colleague.save(`reservations/${id}`, {
    ...shared, ...guest(id), bookingType: 'service', bookingSource: 'floor', eventId: null, serviceDate: today(), startsAt: at(0), endsAt: at(2),
    status: 'confirmed', tableId: 't1', ...changes,
});
const party = (id: string, changes: Record<string, unknown> = {}) => db().colleague.save(`reservations/${id}`, {
    ...shared, ...guest(id), eventId: 'jazz', date: today(), time: '13:00', status: 'confirmed', tableId: 't1', ...changes,
});

describe('the table of a booking that was just saved', () => {
    let client: QueryClient;
    let navigate: NavigateFunction;

    function Remote() {
        const go = useNavigate();

        useEffect(() => { navigate = go; }, [go]);

        return null;
    }

    /** Lets forms that are drawn in the background finish. */
    const settle = () => act(async () => { await new Promise((resolve) => { setTimeout(resolve); }); });

    async function showsFloor() {
        // The page loads its parts one after the other. Nothing of that may happen between two looks, outside `act`.
        for (let looks = 0; looks < 500 && !screen.queryByTestId('floor'); looks += 1) await settle();

        await settle();
        expect(screen.getByTestId('floor')).toBeInTheDocument();
    }

    async function open(path: string) {
        const store = createAppStore();

        store.dispatch(login({uid: 'olga', email: 'olga@tabletune.test', displayName: 'Olga'} as never));
        store.dispatch(selectVenue('venue'));
        render(<Provider store={store}><QueryClientProvider client={client}><LocalizationProvider dateAdapter={AdapterDayjs}><MemoryRouter initialEntries={[path]}>
            <Remote />
            <Routes>
                <Route path='/operations/reservations/floor/:floorId' element={<RestaurantFloorPage />} />
                <Route path='/operations/reservations/floor/:floorId/tables/:tableId/:action' element={<RestaurantFloorPage />} />
                <Route path='/operations/reservations/floor/:floorId/tables/:tableId/reservations/:reservationId/edit' element={<RestaurantFloorPage />} />
                <Route path='/operations/reservations/assign/:reservationId' element={<AssignTablePage />} />
                <Route path='/operations/reservations/floorplan/:eventId' element={<ReservationFloorPlanPage />} />
                <Route path='/operations/events/:eventId/floors/:floorId' element={<EventFloorPage />} />
                <Route path='/operations/events/:eventId/floors/:floorId/tables/:tableId/:action' element={<EventFloorPage />} />
                <Route path='/operations/tables/events/:eventId/manage' element={<EventAllTablesPage />} />
                <Route path='*' element={<p>Another page</p>} />
            </Routes>
        </MemoryRouter></LocalizationProvider></QueryClientProvider></Provider>);
        await showsFloor();
    }

    const tables = () => within(screen.getByTestId('floor')).getByRole('status', {hidden: true}).textContent;
    const tap = (id: string) => act(async () => { fireEvent.click(screen.getByRole('button', {name: `Tap ${id}`, hidden: true})); });
    const press = async (name: string | RegExp) => {
        const dialogs = await screen.findAllByRole('dialog');

        const button = await within(dialogs.at(-1)!).findByRole('button', {name});

        await act(async () => { fireEvent.click(button); });
    };
    const choose = async (role: string, name: RegExp) => {
        const choice = await screen.findByRole(role, {name});

        await act(async () => { fireEvent.click(choice); });
    };
    const releaseAll = () => act(async () => { db().release(); });

    /** From here on the pages hear nothing any more, and every drawing is written down. */
    function holdReports() {
        db().hold();
        db().takeReads();
        world.seen = [tables()!];
        world.mounted = 0;
    }

    async function fillIn(name: string) {
        fireEvent.change(await screen.findByRole('textbox', {name: 'First Name'}), {target: {value: name}});
        fireEvent.change(screen.getByRole('textbox', {name: 'Last Name'}), {target: {value: 'Guest'}});
    }

    beforeEach(() => {
        // About noon, so that no test runs into closing time.
        vi.setSystemTime(new Date(`${new Date().toISOString().slice(0, 10)}T12:00:00Z`));
        world.db = createFakeFirestore();
        client = createTestQueryClient();
        const {save} = db().colleague;
        const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

        save('organizations/org', {name: 'Group', slug: 'group', status: 'active', ownerId: 'olga', plan: 'pro'});
        save('users/olga', {uid: 'olga', organizationId: 'org', firstName: 'Olga', lastName: 'Owner', email: 'olga@tabletune.test', role: 'venue_owner', venueIds: ['venue'], isActive: true});
        save('venues/venue', {organizationId: 'org', name: 'Venue', type: 'restaurant', ownerId: 'olga', active: true, dayToDayBusiness: true, timeZone: 'UTC',
            serviceHours: Object.fromEntries(days.map((day) => [day, [{opens: '08:00', closes: '23:00'}]]))});
        save('floorMaps/floor', {organizationId: 'org', venueId: 'venue', name: 'Room', activeMap: true, canvasWidth: 1000, canvasHeight: 700, gridStep: 20});

        for (const id of ['t1', 't2']) {
            save(`tables/${id}`, {venueId: 'venue', floorMapId: 'floor', label: id.toUpperCase(), capacity: 4, shape: 'square', positionX: 100, positionY: 100, width: 100, height: 100});
        }
        save('events/jazz', {organizationId: 'org', venueId: 'venue', name: 'Jazz', status: 'confirmed', startDate: `${today()}T13:00:00`, endDate: `${today()}T18:00:00`,
            floorMapSnapshotId: 'floor'});
    });

    afterEach(() => {
        closeLiveQueries(client);
        cleanup();
        vi.useRealTimers();
    });

    describe('in the restaurant', () => {
        beforeEach(() => db().colleague.remove('events/jazz'));

        test('is taken when a new booking is made on it, stays taken when the report comes, and the floor is never drawn anew', async () => {
            await open(FLOOR);
            await tap('t1');
            await fillIn('Ada');
            holdReports();
            await press('Create');
            await screen.findByText('Reservation created.');
            expect(tables()).toBe('t1 reserved, t2 free');
            await releaseAll();
            await waitFor(() => expect(client.isFetching()).toBe(0));
            expect(world.seen).toEqual(['t1 free, t2 free', 't1 reserved, t2 free']);
            expect(world.mounted).toBe(0);
            expect(db().list('reservations')).toEqual([expect.objectContaining({tableId: 't1', bookingType: 'service'})]);
        });

        test('is taken by the waiting guests who are assigned to it, also after leaving the floor and coming back', async () => {
            dinner('wanda', {tableId: null, status: 'waiting'});
            await open(FLOOR);
            await act(async () => navigate(FLOOR, {state: {fromRestaurantList: true, restaurantExistingAssignment:
                {reservationId: 'wanda', organizationId: 'org', venueId: 'venue', floorId: 'floor', date: today(), originalTableId: null}}}));
            await screen.findByText(/Select a table/i);
            await tap('t1');
            await screen.findByRole('dialog');
            await waitFor(() => expect(screen.getByRole('dialog')).toHaveTextContent('wanda Guest'));
            holdReports();
            await press('Assign');
            await screen.findByText('Table assigned.');
            expect(tables()).toBe('t1 reserved, t2 free');
            expect(world.seen).toEqual(['t1 free, t2 free', 't1 reserved, t2 free']);
            expect(world.mounted).toBe(0);
            expect(screen.queryByText(/no longer available/)).not.toBeInTheDocument();
            await act(async () => navigate('/elsewhere'));
            await screen.findByText('Another page');
            await act(async () => navigate(FLOOR));
            expect(tables()).toBe('t1 reserved, t2 free');
            await releaseAll();
            await waitFor(() => expect(tables()).toBe('t1 reserved, t2 free'));
        });

        test('is taken by the scheduled guests who are picked for it in the form of the table', async () => {
            dinner('sam', {tableId: null, status: 'pending', startsAt: at(-0.25), endsAt: at(1.75)});
            await open(FLOOR);
            await tap('t2');
            await choose('switch', /Add scheduled reservation/);
            fireEvent.mouseDown(await screen.findByRole('combobox', {name: /Guest name/}));
            await choose('option', /sam Guest/);
            holdReports();
            await press(/^(Assign|Create|Save)/);
            await waitFor(() => expect(tables()).toBe('t1 free, t2 reserved'));
            expect(world.seen).toEqual(['t1 free, t2 free', 't1 free, t2 reserved']);
            expect(db().list('reservations')).toHaveLength(1);
        });

        test.each([
            ['is occupied when its guests check in', 'Check', 'confirmed', 't1 occupied, t2 free'],
            ['is free when its guests have left', 'Free', 'checked_in', 't1 free, t2 free'],
        ])('%s', async (_what, action, status, after) => {
            dinner('ada', {status});
            await open(FLOOR);
            const before = tables()!;

            await tap('t1');
            holdReports();
            await press(action);
            await waitFor(() => expect(tables()).toBe(after));
            await releaseAll();
            expect(world.seen).toEqual([before, after]);
        });

        test('stays as it is when the database refuses the booking, and is taken when the second try works', async () => {
            await open(FLOOR);
            await tap('t1');
            await fillIn('Ada');
            holdReports();
            db().refuseSaves('unavailable');
            await press('Create');
            await screen.findByRole('alert');
            expect(tables()).toBe('t1 free, t2 free');
            db().refuseSaves(null);
            await press('Create');
            await screen.findByText('Reservation created.');
            expect(world.seen).toEqual(['t1 free, t2 free', 't1 reserved, t2 free']);
            expect(db().list('reservations')).toHaveLength(1);
        });

        test('is taken although the phone number of its guests could not be saved: the form says so, and the next try books nothing twice', async () => {
            dinner('sam', {tableId: null, status: 'pending'});
            await open(FLOOR);
            await tap('t2');
            await choose('switch', /Add scheduled reservation/);
            fireEvent.mouseDown(await screen.findByRole('combobox', {name: /Guest name/}));
            await choose('option', /sam Guest/);
            fireEvent.change(screen.getByRole('textbox', {name: /phone/i}), {target: {value: '+49 30 1234567'}});
            holdReports();
            db().whenAccepted(() => { db().refuseSaves('unavailable'); });
            await press(/^(Assign|Create|Save)/);
            await screen.findByText(/Reservation saved, but guest details could not be updated/);
            expect(tables()).toBe('t1 free, t2 reserved');
            db().whenAccepted(null);
            db().refuseSaves(null);
            await press(/^(Assign|Create|Save)/);
            await waitFor(() => expect(db().read('guestProfiles/sam')).toMatchObject({phoneNumber: expect.stringContaining('1234567')}));
            await settle();
            expect(world.seen).toEqual(['t1 free, t2 free', 't1 free, t2 reserved']);
            expect(db().list('reservations')).toEqual([expect.objectContaining({id: 'sam', tableId: 't2'})]);
        });

        test('is taken by the one booking that the database accepted just before the line broke, and nothing is booked twice', async () => {
            await open(FLOOR);
            await tap('t1');
            await fillIn('Ada');
            holdReports();
            db().whenAccepted(() => { throw Object.assign(new Error('The line broke'), {code: 'unavailable'}); });
            await press('Create');
            await screen.findByText('Reservation created.');
            expect(world.seen).toEqual(['t1 free, t2 free', 't1 reserved, t2 free']);
            expect(db().list('reservations')).toHaveLength(1);
        });

        test('belongs to a colleague who was quicker: the form says so, and the floor shows only their guests', async () => {
            await open(FLOOR);
            await tap('t1');
            await fillIn('Ada');
            holdReports();
            dinner('bob');
            await press('Create');
            expect(await screen.findByRole('alert')).toHaveTextContent(/already/i);
            await releaseAll();
            await waitFor(() => expect(tables()).toBe('t1 reserved, t2 free'));
            expect(db().list('reservations')).toEqual([expect.objectContaining({id: 'bob'})]);
        });
    });

    describe('at an event', () => {
        test('is taken when a new booking is made on it', async () => {
            await open(EVENT_FLOOR);
            await tap('t2');
            await fillIn('Eve');
            holdReports();
            await press(/^(Create|Add|Save)/);
            await waitFor(() => expect(tables()).toBe('t1 free, t2 reserved'));
            await releaseAll();
            expect(world.seen).toEqual(['t1 free, t2 free', 't1 free, t2 reserved']);
            expect(world.mounted).toBe(0);
        });

        test('is taken on every floor by the waiting guests who are assigned to it', async () => {
            party('wanda', {tableId: null, status: 'waiting'});
            await open(FLOOR);
            await act(async () => navigate(EVENT_FLOOR));
            await showsFloor();
            expect(tables()).toBe('t1 free, t2 free');
            await act(async () => navigate('/operations/reservations/assign/wanda'));
            await showsFloor();
            await tap('t1');
            await screen.findByRole('dialog');
            holdReports();
            await press(/Assign/);
            await waitFor(() => expect(db().read('reservations/wanda')).toMatchObject({tableId: 't1'}));

            for (const path of [EVENT_FLOOR, '/operations/reservations/floorplan/jazz?table=t1', FLOOR]) {
                await act(async () => navigate(path));
                await waitFor(() => expect(tables()).toBe('t1 reserved, t2 free'));
            }
            expect(world.seen).toEqual(['t1 free, t2 free', 't1 reserved, t2 free']);
            await act(async () => navigate('/operations/tables/events/jazz/manage'));
            expect((await screen.findAllByText('Reserved')).length).toBeGreaterThan(0);
        });

        test('is occupied when its guests check in there', async () => {
            party('eve');
            await open(EVENT_FLOOR);
            await tap('t1');
            holdReports();
            await press(/^Check/);
            await waitFor(() => expect(tables()).toBe('t1 occupied, t2 free'));
            expect(world.seen).toEqual(['t1 reserved, t2 free', 't1 occupied, t2 free']);
        });
    });
});
