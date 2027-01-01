/** The scheduler with its real toolbar and cards: what it says when data is missing, and where its actions lead. */
import {fireEvent, render, screen, within} from '@testing-library/react';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import RestaurantSchedulePage from '@modules/reservations/schedule/pages/RestaurantSchedulePage';
import {DrawerContextProvider} from '@modules/dashboard/hooks/useDrawer';
import {withoutDrafts} from '@/testing/eventQueries';
import {eventTimes, openEveryDay} from '@/testing/eventTimes';
import {ThemeProvider} from '@utils/mui/ThemeProvider';
import {settled} from '@/testing/settled';

type Query = {data?: unknown; isLoading?: boolean; isError?: boolean; refetch?: () => void};
type Move = {id: string; tableId: string; startsAt: number; endsAt: number; arrivalOnly?: boolean};

const mocks = vi.hoisted(() => ({
    venue: {} as Query, floor: {} as Query, tables: {} as Query, bookings: {} as Query, guests: {} as Query, events: {} as Query & {data?: {id: string; status?: string; [field: string]: unknown}[]},
    eventFloor: {} as Query, users: {} as Query, askForTeam: vi.fn(), hours: undefined as unknown, denied: [] as string[], update: vi.fn(), move: undefined as unknown,
}));

vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => ({id: 'v', organizationId: 'o', ownerId: 'owner', venuesResolved: true,
    timeZone: 'UTC', dayToDayBusiness: true, serviceHours: mocks.hours})}));
vi.mock('@/hooks/venues.hooks', () => ({useVenue: () => mocks.venue}));
vi.mock('@/hooks/floorMaps.hooks', () => ({useActiveFloorMap: () => mocks.floor, useFloorMap: () => mocks.floor}));
vi.mock('@/hooks/tables.hooks', () => ({useTablesByFloorMap: () => mocks.tables}));
vi.mock('@/hooks/events.hooks', () => ({
    useCurrentEvents: () => withoutDrafts(mocks.events), useKnownEvents: () => mocks.events,
}));
vi.mock('@/hooks/eventFloorMaps.hooks', () => ({useEventFloorMap: () => mocks.eventFloor}));
vi.mock('@/hooks/guests.hooks', () => ({useBookingGuests: () => mocks.guests, useGuest: () => ({data: null})}));
vi.mock('@/hooks/users.hooks', () => ({useUser: () => ({data: {id: 'owner', firstName: 'Olga', lastName: 'Owner'}}), useUsersByOrganization: (organizationId: unknown) => {
    mocks.askForTeam(organizationId);

    return organizationId ? mocks.users : {};
}}));
vi.mock('@/hooks/reservations.hooks', async (importOriginal) => ({
    bookedEventIds: (await importOriginal<typeof import('@/hooks/reservations.hooks')>()).bookedEventIds, useScheduleReservations: () => mocks.bookings,
    useUpdateServiceReservation: () => ({mutateAsync: mocks.update}), useUpdateReservation: () => ({mutateAsync: mocks.update})}));
vi.mock('@/hooks/permissions.hooks', () => ({usePermissionGate: () => ({isReady: true, hasCapability: () => true,
    can: (resource: string) => !mocks.denied.includes(resource)})}));
vi.mock('@redux/hooks', () => ({useAppSelector: () => ({uid: 'u'}), useAppDispatch: () => vi.fn()}));
vi.mock('@modules/reservations/schedule/components/ScheduleGrid', () => ({
    default: ({onMove, onEdit, bookings}: {onMove: (move: Move) => void; onEdit?: (id: string) => void; bookings: {id: string}[]}) => <>
        <button onClick={() => onMove(mocks.move as Move)}>Drop booking</button>
        {bookings.map(({id}) => <button key={id} onClick={() => onEdit?.(id)}>Booking {id}</button>)}
    </>,
}));
vi.mock('@modules/reservations/schedule/components/ScheduleReservationEditor', () => ({
    default: ({serviceDate, operators, onClose}: {serviceDate: string; operators: {id: string; label: string}[]; onClose: () => void}) =>
        <div role='dialog' aria-label='New booking'>{serviceDate}<ul>{operators.map(({id, label}) => <li key={id}>{label}</li>)}</ul>
            <button onClick={onClose}>Cancel booking</button></div>,
}));

const booking = {id: 'dinner', bookingType: 'service', organizationId: 'o', venueId: 'v', serviceDate: '2026-06-10', startsAt: '2026-06-10T18:00:00Z',
    endsAt: '2026-06-10T20:00:00Z', guestId: 'ada', tableId: 't', guestsCount: 2, status: 'confirmed', createdAt: '2026-06-01T10:00:00Z'};
const twoFloors = {id: 'f', secondLevel: {canvasWidth: 800, canvasHeight: 600}};

function Destination() {
    const {pathname, search} = useLocation();

    return <output data-testid='destination'>{pathname + search}</output>;
}

function open(state?: unknown) {
    return render(<LocalizationProvider dateAdapter={AdapterDayjs}>
        <MemoryRouter initialEntries={[{pathname: '/operations/schedule', state}]}><DrawerContextProvider><Routes>
            <Route path='/operations/schedule' element={<RestaurantSchedulePage/>}/>
            <Route path='*' element={<Destination/>}/>
        </Routes></DrawerContextProvider></MemoryRouter>
    </LocalizationProvider>, {wrapper: ThemeProvider});
}

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', {name}));
const destination = () => screen.getByTestId('destination').textContent;

function onPhone() {
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({matches: query.includes('max-width'), media: query, onchange: null,
        addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: () => false}));
}

beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
    mocks.venue = {data: {id: 'v', active: true, timeZone: 'UTC'}};
    mocks.floor = {data: {id: 'f'}};
    mocks.tables = {data: [{id: 't', label: 'T1', capacity: 4}, {id: 'up', label: 'T2', capacity: 4, level: 2}]};
    mocks.bookings = {data: [booking]};
    mocks.guests = {data: [{id: 'ada', firstName: 'Ada', lastName: 'Lee'}]};
    mocks.events = {data: []};
    mocks.eventFloor = {data: null};
    mocks.users = {data: []};
    // Always open, so only an event can move the page to the other tab.
    mocks.hours = openEveryDay('00:00', '00:00');
    mocks.denied = [];
    mocks.update.mockReset();
    mocks.askForTeam.mockReset();
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe('when something is missing', () => {
    test('offers another try when the bookings cannot be loaded, for everything the page needs', () => {
        mocks.bookings = {isError: true};
        const needed = [mocks.venue, mocks.floor, mocks.tables, mocks.guests, mocks.events, mocks.bookings];

        for (const query of needed) query.refetch = vi.fn();
        open();
        expect(screen.getByRole('alert')).toHaveTextContent('Unable to load the schedule');
        expect(screen.queryByRole('button', {name: 'Add Reservation'})).not.toBeInTheDocument();
        press('Retry');
        for (const {refetch} of needed) expect(refetch).toHaveBeenCalled();
    });

    test('asks for a venue when there is none', () => {
        mocks.venue = {data: null};
        open();
        expect(screen.getByText('Select a venue to view its schedule.')).toBeInTheDocument();
    });

    test('asks for a floor map before it can show or assign tables', () => {
        mocks.floor = {data: null};
        mocks.tables = {data: []};
        open();
        expect(screen.getByText('Activate a floor map to display table columns.')).toBeInTheDocument();
        press('Assign reservations');
        fireEvent.click(screen.getByRole('button', {name: /Ada Lee.*2 guests/}));
        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Assign table'})).not.toBeInTheDocument();
    });
});

test('asks for the names of the team when details open, and says so until they are there', () => {
    mocks.bookings = {data: [{...booking, reservedBy: 'sam'}]};
    mocks.users = {isLoading: true};
    const {unmount} = open();

    expect(mocks.askForTeam).not.toHaveBeenCalledWith('o');
    press('Booking dinner');
    expect(mocks.askForTeam).toHaveBeenLastCalledWith('o');
    expect(within(screen.getByRole('dialog')).getAllByText('Loading…')).toHaveLength(1);
    unmount();

    mocks.users = {data: [{id: 'sam', firstName: 'Sam', lastName: 'Hill', venueIds: ['v']}]};
    open();
    press('Booking dinner');
    expect(within(screen.getByRole('dialog')).getByText('Sam Hill')).toBeInTheDocument();
});

describe('moving a booking', () => {
    const moved = {id: 'dinner', tableId: 't', startsAt: Date.parse('2026-06-10T19:00:00Z'), endsAt: Date.parse('2026-06-10T21:00:00Z')};

    test('saves the new time with its end, or only the arrival', async () => {
        mocks.move = moved;
        open();
        press('Drop booking');
        expect(await screen.findByText('Reservation updated.')).toBeInTheDocument();
        expect(mocks.update).toHaveBeenLastCalledWith({reservationId: 'dinner', data: {tableId: 't', startsAt: '2026-06-10T19:00:00.000Z', endsAt: '2026-06-10T21:00:00.000Z'}});
        mocks.move = {...moved, arrivalOnly: true};
        press('Drop booking');
        expect(mocks.update).toHaveBeenLastCalledWith({reservationId: 'dinner', data: {tableId: 't', startsAt: '2026-06-10T19:00:00.000Z'}});
        await settled();
    });

    test('refuses a table that is not on this floor, and lets the message be closed', () => {
        mocks.floor = {data: twoFloors};
        mocks.move = {...moved, tableId: 'up'};
        open();
        press('Drop booking');
        expect(screen.getByRole('alert')).toHaveTextContent('Select a table on the active floor.');
        expect(mocks.update).not.toHaveBeenCalled();
        fireEvent.click(within(screen.getByRole('alert')).getByRole('button', {name: 'Close'}));
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});

describe('where the actions lead', () => {
    test('confirms a table that was just assigned on the floor', () => {
        open({assignmentSuccess: true, restaurantScheduleDate: '2026-06-12'});
        expect(screen.getByText('Table assigned.')).toBeInTheDocument();
        expect(screen.getByRole('heading', {name: /Friday/})).toBeInTheDocument();
        press('Today');
        expect(screen.getByRole('heading', {name: /Wednesday/})).toBeInTheDocument();
    });

    test('opens the day chosen in the week and steps from there', () => {
        open();
        press('Week');
        press('Next period');
        press(/Open 2026-06-19/);
        expect(screen.getByRole('heading', {name: /Friday/})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Day'})).toHaveAttribute('aria-pressed', 'true');
        press('Previous period');
        expect(screen.getByRole('heading', {name: /Thursday/})).toBeInTheDocument();
    });

    test.each([[[], '/operations/reservations'], [['reservations'], '/dashboard']])('goes back to a page the user may see (without %s)', (denied, path) => {
        mocks.denied = denied;
        open();
        press('Go back');
        expect(destination()).toBe(path);
    });

    test('shows the table of a booking upstairs on the right floor', () => {
        mocks.floor = {data: twoFloors};
        mocks.bookings = {data: [{...booking, tableId: 'up'}]};
        open();
        press('Booking dinner');
        press('View table on floor');
        expect(destination()).toBe('/operations/reservations/floor/f?date=2026-06-10&highlight=up&level=2');
    });

    test('shows the table of an event guest on the floor of the event', () => {
        mocks.events = {data: [{id: 'party', name: 'Party', venueId: 'v', status: 'confirmed', ...eventTimes(), floorMapSnapshotId: 'copy'}]};
        mocks.bookings = {data: [{id: 'vip', eventId: 'party', organizationId: 'o', venueId: 'v', date: '2026-06-10', time: '12:30', guestId: 'ada',
            tableId: 't', guestsCount: 2, status: 'confirmed', createdAt: '2026-06-01T10:00:00Z'}]};
        open();
        press('Booking vip');
        press('View table on a floor');
        expect(destination()).toBe('/operations/events/party/floors/copy?highlight=t');
    });

    test('closes the details of a booking without changing it', async () => {
        mocks.update.mockRejectedValue(new Error('Offline'));
        open();
        press('Booking dinner');
        press('Check');
        expect(await screen.findByText('The guests weren’t checked in')).toBeInTheDocument();
        fireEvent.click(screen.getAllByRole('button', {name: 'Close'}).at(-1)!);
        press('Booking dinner');
        expect(screen.queryByText('The guests weren’t checked in')).not.toBeInTheDocument();
    });

    test('lets a booking be taken by the owner and the staff of this venue only', () => {
        mocks.users = {data: [{id: 'sam', firstName: 'Sam', lastName: 'Roe', venueIds: ['v']}, {id: 'eve', firstName: 'Eve', lastName: 'Poe', venueIds: ['other']},
            {id: 'u', firstName: '', lastName: '', email: 'me@example.com'}]};
        open();
        press('Add Reservation');
        const form = screen.getByRole('dialog', {name: 'New booking'});

        expect(within(form).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Sam Roe', 'me@example.com', 'Olga Owner']);
        press('Cancel booking');
        expect(form).not.toBeInTheDocument();
    });
});

describe('on a phone', () => {
    beforeEach(onPhone);

    test('says that a day has no bookings and leads back to today', () => {
        mocks.floor = {data: null};
        open({restaurantScheduleDate: '2026-06-12'});
        expect(screen.getByText('No reservations')).toBeInTheDocument();
        expect(screen.getByText('Activate a floor map to assign tables.')).toBeInTheDocument();
        press('Today');
        expect(screen.getByText('Ada Lee')).toBeInTheDocument();
    });

    test('folds guests who are already seated away', () => {
        mocks.bookings = {data: [{...booking, status: 'checked_in', startsAt: '2026-06-10T11:00:00Z'}]};
        open();
        expect(screen.queryByText('Ada Lee')).not.toBeInTheDocument();
        expect(screen.getByText('No more guests are expected.')).toBeInTheDocument();
        press('Show 1 seated or earlier');
        expect(screen.getByText('Ada Lee')).toBeInTheDocument();
        press('Hide earlier');
        expect(screen.queryByText('Ada Lee')).not.toBeInTheDocument();
    });

    test('says when nobody has the name that was searched for', () => {
        open();
        fireEvent.click(screen.getByTestId('schedule-filters-open'));
        const sheet = within(screen.getByRole('dialog', {name: 'Scheduler Filters'}));

        fireEvent.change(sheet.getByRole('textbox'), {target: {value: 'zoe'}});
        expect(screen.getByText('No matching reservations')).toBeInTheDocument();
    });
});

describe('during an event on two floors', () => {
    const guest = {id: 'vip', eventId: 'party', organizationId: 'o', venueId: 'v', date: '2026-06-10', time: '12:30', guestId: 'ada', tableId: 'up', guestsCount: 2,
        status: 'confirmed', createdAt: '2026-06-01T10:00:00Z'};

    beforeEach(() => {
        mocks.events = {data: [{id: 'party', name: 'Party', venueId: 'v', status: 'confirmed', ...eventTimes(), floorMapSnapshotId: 'f'}]};
        mocks.floor = {data: twoFloors};
        mocks.bookings = {data: [guest]};
    });

    test('a guest upstairs is shown upstairs, and one without a table gets it on the floor that is open', () => {
        const page = open();

        press('Booking vip');
        press('View table on a floor');
        expect(destination()).toBe('/operations/events/party/floors/f?highlight=up&level=2');
        page.unmount();

        mocks.bookings = {data: [{...guest, tableId: null, status: 'waiting'}]};
        open();
        press('Floor 2');
        press('Assign reservations');
        fireEvent.click(screen.getByRole('button', {name: /Ada Lee.*2 guests/}));
        press('Assign table');
        expect(destination()).toBe('/operations/reservations/assign/vip?level=2');
    });

    test('the card of the floor plan leads to the floor that is open', () => {
        open();
        press('Floor 2');
        expect(screen.getByRole('link', {name: /View Floor Plan/})).toHaveAttribute('href', '/operations/events/party/floors/f?level=2');
    });

    test('a guest whose table is gone or who has no time can still be opened', () => {
        mocks.bookings = {data: [{...guest, tableId: 'sold', time: ''}]};
        open();
        press(/Ada Lee · Time unavailable/);
        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
    });

    test('restaurant guests who still sit there stay where they are when they are dropped on their own table', async () => {
        mocks.bookings = {data: [{...booking, startsAt: '2026-06-10T11:00:00Z', status: 'checked_in'}]};
        mocks.move = {id: 'dinner', tableId: 't', startsAt: 0, endsAt: 1};
        open();
        press('Drop booking');
        await settled();
        expect(mocks.update).not.toHaveBeenCalled();
        expect(screen.queryByText('Reservation updated.')).not.toBeInTheDocument();
    });

    test('the status filter also applies to the restaurant guests who still sit there', () => {
        mocks.bookings = {data: [{...booking, startsAt: '2026-06-10T11:00:00Z', status: 'checked_in'}]};
        open();
        const show = (status: string) => {
            fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Status'}));
            fireEvent.click(screen.getByRole('option', {name: status}));
        };

        press(/Filters/);
        show('Reserved');
        expect(screen.queryByRole('button', {name: 'Booking dinner', hidden: true})).not.toBeInTheDocument();
        show('Occupied');
        expect(screen.getByRole('button', {name: 'Booking dinner', hidden: true})).toBeInTheDocument();
    });
});

test('a booking with a broken time waits for its table like the others, and says that its time is unknown', () => {
    mocks.bookings = {data: [{...booking, tableId: null, startsAt: 'soon', endsAt: null}]};
    open();
    press('Assign reservations');
    expect(screen.getByRole('button', {name: /Ada Lee.*Time unavailable/})).toBeInTheDocument();
});

test('counts several matches of a guest search on the other floor', () => {
    mocks.floor = {data: twoFloors};
    mocks.bookings = {data: [{...booking, tableId: 'up'}, {...booking, id: 'supper', tableId: 'up', startsAt: '2026-06-10T21:00:00Z', endsAt: '2026-06-10T22:00:00Z'}]};
    open();
    fireEvent.change(screen.getByPlaceholderText('Search guest name...'), {target: {value: 'ada'}});
    expect(screen.getByText('2 matches on Floor 2')).toBeInTheDocument();
});

test('a failed check-in can be closed, and the details stay open', async () => {
    mocks.update.mockRejectedValue(new Error('Offline'));
    open();
    press('Booking dinner');
    press('Check');
    const problem = (await screen.findByText('The guests weren’t checked in')).closest('[role="alert"]') as HTMLElement;

    fireEvent.click(within(problem).getByRole('button', {name: 'Close'}));
    expect(screen.queryByText('The guests weren’t checked in')).not.toBeInTheDocument();
    expect(screen.getByText('Reservation Details')).toBeInTheDocument();
});
