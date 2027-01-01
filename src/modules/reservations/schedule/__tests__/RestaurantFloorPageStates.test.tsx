/** The restaurant floor when data is missing, a link is no longer valid or a save fails. */
import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import RestaurantFloorPage from '@modules/reservations/schedule/pages/RestaurantFloorPage';

type Query = {data?: unknown; isLoading?: boolean; isError?: boolean; refetch?: () => void};

const mocks = vi.hoisted(() => ({
    venue: {} as Query, floor: {} as Query, tables: {} as Query, bookings: {} as Query, areEventsKnown: true, holds: {} as Omit<Query, 'data'>, denied: [] as string[], update: vi.fn(), free: vi.fn(), nav: vi.fn(),
}));

vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => ({id: 'venue', organizationId: 'org'})}));
vi.mock('@/hooks/useReservationMode', () => ({useReservationMode: () => ({isResolved: mocks.areEventsKnown, activeEvent: null, tableEvent: null, hours: {timeZone: 'UTC'}, now: Date.now()})}));
vi.mock('@/hooks/useTableHolds', async (importOriginal) => ({
    ...await importOriginal<typeof import('@/hooks/useTableHolds')>(), useEventHolds: () => ({bookings: [], planned: [], ...mocks.holds}),
}));
vi.mock('@/hooks/venues.hooks', () => ({useVenue: () => mocks.venue}));
vi.mock('@/hooks/floorMaps.hooks', () => ({useActiveFloorMap: () => mocks.floor, useFloorMap: () => mocks.floor}));
vi.mock('@/hooks/tables.hooks', () => ({useTablesByFloorMap: () => mocks.tables}));
vi.mock('@/hooks/eventFloorMaps.hooks', () => ({useEventFloorMap: () => ({})}));
vi.mock('@/hooks/guests.hooks', () => ({useBookingGuests: () => ({data: [{id: 'guest', firstName: 'Alex', lastName: 'Smith'}]}), useGuestProfiles: () => ({data: []})}));
vi.mock('@/hooks/reservations.hooks', () => ({useScheduleReservations: () => mocks.bookings, useFreeTable: () => ({mutateAsync: mocks.free}),
    useUpdateServiceReservation: () => ({mutateAsync: mocks.update}), useUpdateReservation: () => ({mutateAsync: mocks.update}), useReservationsByEvent: () => ({})}));
vi.mock('@/hooks/permissions.hooks', () => ({usePermissionGate: () => ({isReady: true, can: (_resource: string, action: number) => !mocks.denied.includes(String(action))})}));
vi.mock('@modules/dashboard/hooks/useDrawer', () => ({useDrawer: () => ({toggleDrawer: vi.fn(), isDrawerOpen: false})}));
vi.mock('@modules/floorEditor/hooks/useFloorMapViewport', () => ({
    useFloorMapViewport: () => ({viewport: {}, containerSize: {ref: vi.fn(), width: 800, height: 600}, fitToScreen: vi.fn()}),
}));
vi.mock('@modules/floorEditor/components/FloorCanvas', () => ({
    default: ({onTableClick}: {onTableClick: (id: string) => void}) => <button onClick={() => onTableClick('table')}>Select table</button>,
}));
vi.mock('@modules/reservations/schedule/components/RestaurantBookingDialog', () => ({
    default: ({reservation, onSaved, onClose, onSavingChange}: {reservation?: {id: string}; onSaved: (status: string) => void; onClose: () => void;
        onSavingChange?: (isSaving: boolean) => void}) =>
        <div role='dialog' aria-label='Booking form'>{reservation?.id ?? 'new'}<button onClick={() => onSaved('confirmed')}>Save form</button><button onClick={onClose}>Cancel form</button>
            <button onClick={() => onSavingChange?.(true)}>Start saving</button><button onClick={() => onSavingChange?.(false)}>Fail saving</button>
            <button onClick={() => onSaved('completed')}>Finish as free</button></div>,
}));

const CREATE = '2';
const UPDATE = '4';
const floorPath = '/operations/reservations/floor/floor';
const booking = {id: 'booking', bookingType: 'service', organizationId: 'org', venueId: 'venue', tableId: 'table', guestId: 'guest', reservedBy: 'sam',
    serviceDate: '2026-01-15', status: 'confirmed', guestsCount: 2, startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z'};
const assignment = {floorId: 'floor', venueId: 'venue', organizationId: 'org', reservationId: 'booking', originalTableId: null, date: '2026-01-15'};

function Location() {
    const {pathname, search} = useLocation();

    return <output data-testid='location'>{pathname + search}</output>;
}

function open(path = floorPath, state?: unknown) {
    const page = () => <LocalizationProvider dateAdapter={AdapterDayjs}><MemoryRouter initialEntries={[{pathname: path, search: '?date=2026-01-15', state}]}>
        <Location/>
        <Routes>
            {['', '/tables/:tableId/add', '/tables/:tableId/details', '/tables/:tableId/reservations/:reservationId/edit'].map((suffix) =>
                <Route key={suffix} path={'/operations/reservations/floor/:floorId' + suffix} element={<RestaurantFloorPage/>}/>)}
            <Route path='*' element={null}/>
        </Routes>
    </MemoryRouter></LocalizationProvider>;
    const {rerender} = render(page());

    return {
        /** Live data arrives. */
        update: (bookings: unknown[]) => {
            mocks.bookings = {data: bookings};
            rerender(page());
        },
    };
}

const press = (name: string) => fireEvent.click(screen.getByRole('button', {name}));
const location = () => screen.getByTestId('location').textContent;

beforeEach(() => {
    vi.setSystemTime(Date.parse('2026-01-14T09:00:00Z'));
    mocks.venue = {data: {timeZone: 'UTC'}};
    mocks.floor = {data: {id: 'floor', venueId: 'venue', organizationId: 'org', canvasWidth: 800, canvasHeight: 600}};
    mocks.tables = {data: [{id: 'table', label: 'Table 1', capacity: 4}]};
    mocks.bookings = {data: []};
    mocks.areEventsKnown = true;
    mocks.holds = {};
    mocks.denied = [];
    mocks.update.mockReset();
    mocks.free.mockReset();
    mocks.nav.mockReset();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('without a usable floor', () => {
    test('offers another try when loading fails', () => {
        const refetch = vi.fn();

        for (const query of [mocks.venue, mocks.floor, mocks.bookings]) query.refetch = refetch;
        mocks.tables = {isError: true, refetch};
        open();
        expect(screen.getByRole('alert')).toHaveTextContent('Unable to load the floor');
        press('Retry');
        expect(refetch).toHaveBeenCalledTimes(4);
    });

    test.each([
        ['which event runs', () => { mocks.areEventsKnown = false; }],
        ['which tables its guests have', () => { mocks.holds = {isLoading: true}; }],
    ])('shows no table as free before it knows %s', (_what, forget) => {
        forget();
        open();
        expect(screen.queryByText('Select table')).not.toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('offers another try when the tables of the event cannot be read', () => {
        const refetch = vi.fn();

        for (const query of [mocks.venue, mocks.floor, mocks.tables, mocks.bookings]) query.refetch = vi.fn();
        mocks.holds = {isError: true, refetch};
        open();
        expect(screen.queryByText('Select table')).not.toBeInTheDocument();
        press('Retry');
        expect(refetch).toHaveBeenCalledOnce();
    });

    test('never shows the floor of another venue', () => {
        mocks.floor = {data: {id: 'floor', venueId: 'other', organizationId: 'org'}};
        open();
        expect(screen.getByRole('alert')).toHaveTextContent('This floor does not belong to the selected venue.');
        expect(screen.queryByText('Select table')).not.toBeInTheDocument();
    });

    test('asks for a floor map when none is active', () => {
        mocks.floor = {data: null};
        open();
        expect(screen.getByText('Activate a floor map for this venue to view its tables.')).toBeInTheDocument();
        expect(screen.getByRole('link', {name: 'Floors'})).toHaveAttribute('href', '/floor-maps');
    });
});

describe('links that no longer work', () => {
    test.each([
        ['a table that is gone', '/tables/gone/details', []],
        ['a new booking without the right to make one', '/tables/table/add', [CREATE]],
        ['a booking that moved to another table', '/tables/table/reservations/other/edit', []],
        ['a booking without the right to change it', '/tables/table/reservations/booking/edit', [UPDATE]],
    ])('returns to the floor and explains it: %s', async (_, suffix, denied) => {
        mocks.bookings = {data: [booking]};
        mocks.denied = denied;
        open(floorPath + suffix);
        expect(await screen.findByText(/unavailable, or you do not have permission/)).toBeInTheDocument();
        expect(location()).toBe(floorPath + '?date=2026-01-15');
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        press('Close');
        expect(screen.queryByText(/unavailable/)).not.toBeInTheDocument();
    });

    test.each([
        ['belongs to another floor', {...assignment, floorId: 'elsewhere'}, booking, 'no longer available for the selected venue'],
        ['was cancelled meanwhile', assignment, {...booking, tableId: null, status: 'cancelled'}, 'no longer available for assignment'],
        ['ends before it starts', assignment, {...booking, tableId: null, endsAt: '2026-01-15T11:00:00Z'}, 'no longer available for assignment'],
    ])('assigns no table when the booking %s', (_, state, existing, reason) => {
        mocks.bookings = {data: [existing]};
        open(floorPath, {restaurantExistingAssignment: state});
        press('Select table');
        expect(screen.getAllByText(new RegExp(reason)).length).toBeGreaterThan(0);
        expect(screen.queryByText('Assign Table')).not.toBeInTheDocument();
        expect(mocks.update).not.toHaveBeenCalled();
    });
});

describe('working with a booking', () => {
    test('edits a booking from its details and returns to the floor once it is saved', async () => {
        mocks.bookings = {data: [booking]};
        open();
        press('Select table');
        press('Edit');
        expect(screen.getByRole('dialog', {name: 'Booking form'})).toHaveTextContent('booking');
        press('Save form');
        expect(await screen.findByText('Reservation updated.')).toBeInTheDocument();
        expect(location()).toBe(floorPath + '?date=2026-01-15');
        press('Close');
        expect(screen.queryByText('Reservation updated.')).not.toBeInTheDocument();
    });

    describe('when the booking leaves the table while its form is open', () => {
        const editPath = floorPath + '/tables/table/reservations/booking/edit';
        const freed = {...booking, status: 'completed', tableId: null};
        const warning = /unavailable, or you do not have permission/;

        test.each([
            ['is freed', [freed]],
            ['moves to a later day', [{...booking, serviceDate: '2026-01-16'}]],
            ['is deleted', []],
        ])('keeps the form until the own save is done, without a warning, when it %s', async (_, after) => {
            mocks.bookings = {data: [booking]};
            const live = open(editPath);
            press('Start saving');
            live.update(after);
            expect(screen.getByRole('dialog', {name: 'Booking form'})).toHaveTextContent('booking');
            expect(screen.queryByText(warning)).not.toBeInTheDocument();

            press('Finish as free');
            expect(await screen.findByText('Reservation updated.')).toBeInTheDocument();
            live.update(after);
            expect(screen.queryByText(warning)).not.toBeInTheDocument();
            expect(location()).toBe(floorPath + '?date=2026-01-15');
        });

        test.each([['before anybody saves', []], ['and the own save failed', ['Start saving', 'Fail saving']]])('closes the form and explains it when a colleague freed the table %s', async (_, steps) => {
            mocks.bookings = {data: [booking]};
            const live = open(editPath);
            steps.forEach(press);
            live.update([freed]);

            expect(await screen.findByText(warning)).toBeInTheDocument();
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
            expect(location()).toBe(floorPath + '?date=2026-01-15');
        });
    });

    test('confirms a new booking, and changes nothing when the form is closed', async () => {
        open();
        press('Select table');
        press('Cancel form');
        expect(screen.queryByText('Reservation created.')).not.toBeInTheDocument();
        press('Select table');
        press('Save form');
        expect(await screen.findByText('Reservation created.')).toBeInTheDocument();
    });

    test('keeps the details open when checking in fails, and lets it be tried again', async () => {
        mocks.bookings = {data: [booking]};
        mocks.update.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(undefined);
        open();
        press('Select table');
        press('Check');
        expect(await screen.findByText('The guests weren’t checked in')).toBeInTheDocument();
        press('Check');
        expect(await screen.findByText('Reservation checked in.')).toBeInTheDocument();
    });

    test('keeps the list open when a table cannot be freed, and says where the guests went once it is', async () => {
        mocks.bookings = {data: [booking]};
        mocks.free.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(undefined);
        open();
        press('Select table');
        press('Free');
        expect(await screen.findByText('The table wasn’t freed')).toBeInTheDocument();
        press('Free');
        expect(await screen.findByText('Reservation moved to Waiting.')).toBeInTheDocument();
        expect(mocks.free).toHaveBeenLastCalledWith('booking');
        await waitFor(() => expect(location()).toBe(floorPath + '?date=2026-01-15'));
    });

    test('checks nobody in when the question is cancelled', async () => {
        mocks.bookings = {data: [booking]};
        render(<LocalizationProvider dateAdapter={AdapterDayjs}><MemoryRouter initialEntries={[{pathname: floorPath, search: '?date=2026-01-15&highlight=table',
            state: {fromRestaurantList: true, restaurantCheckInReservationId: 'booking'}}]}><Routes>
            <Route path='/operations/reservations/floor/:floorId' element={<RestaurantFloorPage/>}/>
        </Routes></MemoryRouter></LocalizationProvider>);
        press('Select table');
        expect(screen.getByText('Check in Reservation')).toBeInTheDocument();
        press('Cancel');
        await waitFor(() => expect(screen.queryByText('Check in Reservation')).not.toBeInTheDocument());
        expect(mocks.update).not.toHaveBeenCalled();
    });
});

describe('going back', () => {
    test.each([
        [{fromRestaurantList: true}, '/operations/reservations?mode=restaurant'],
        [{fromRestaurantSchedule: true}, '/operations/schedule'],
        [{restaurantExistingAssignment: assignment}, '/operations/schedule'],
    ])('returns to the page it was opened from (%o)', (state, path) => {
        open(floorPath, state);
        press('Back');
        expect(location()).toBe(path);
    });

    test('returns to the dashboard when it was opened from the menu', () => {
        open();
        press('Back');
        expect(location()).toBe('/dashboard');
    });
});

describe('assigning a table to a booking', () => {
    const waiting = {...booking, tableId: null, status: 'waiting'};
    const state = {restaurantExistingAssignment: assignment};

    test('is refused once its day is over', () => {
        vi.setSystemTime(Date.parse('2026-01-16T09:00:00Z'));
        mocks.bookings = {data: [waiting]};
        open(floorPath, state);
        press('Select table');
        expect(screen.getByText('The day of this reservation is over.')).toBeInTheDocument();
        expect(screen.queryByText('Assign Table')).not.toBeInTheDocument();
    });

    test('says why it failed until somebody closes that', async () => {
        mocks.bookings = {data: [waiting]};
        mocks.update.mockRejectedValue(new Error('Offline'));
        open(floorPath, state);
        press('Select table');
        fireEvent.click(screen.getAllByRole('button', {name: /^(Assign|Confirm|Yes)/}).at(-1)!);
        expect(await screen.findByText('The table wasn’t assigned')).toBeInTheDocument();
        fireEvent.click(within(screen.getByText('The table wasn’t assigned').closest('[role="alert"]') as HTMLElement).getByRole('button', {name: 'Close', hidden: true}));
        expect(screen.queryByText('The table wasn’t assigned')).not.toBeInTheDocument();
    });

    test('goes back to the floor of the schedule it came from', () => {
        mocks.floor = {data: {...mocks.floor.data as object, secondLevel: {canvasWidth: 800, canvasHeight: 600, gridStep: 20, backgroundColor: '#333333'}}};
        mocks.bookings = {data: [waiting]};
        open(floorPath, state);
        press('Back');
        expect(location()).toBe('/operations/schedule?level=1');
    });
});

test('a message that something was saved goes away by itself', async () => {
    open();
    press('Select table');
    vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
    press('Save form');
    expect(screen.getByText('Reservation created.')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(5000); });
    expect(screen.queryByText('Reservation created.')).not.toBeInTheDocument();
});
