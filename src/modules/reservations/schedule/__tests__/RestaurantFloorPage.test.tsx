import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {MemoryRouter, Route, Routes, useLocation, useNavigate} from 'react-router-dom';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';

import {FirestoreServiceError} from '@/services/errors';
import RestaurantFloorPage from '@modules/reservations/schedule/pages/RestaurantFloorPage';
import {PermissionAction} from '@/utils/permission';
import {settled} from '@/testing/settled';

const mocks = vi.hoisted(() => ({
    dual: false,
    layout: vi.fn(),
    bookings: [] as Array<Record<string, unknown>>,
    bookingsLoading: false,
    event: null as Record<string, unknown> | null,
    eventHolds: {bookings: [] as Array<Record<string, unknown>>, planned: [] as Array<Record<string, unknown>>},
    can: vi.fn(),
    update: vi.fn(),
    free: vi.fn(),
    form: vi.fn(),
    query: vi.fn(),
    canvas: vi.fn(),
    highlight: vi.fn(),
    found: vi.fn(),
}));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => ({id: 'venue', organizationId: 'org'}),
}));
vi.mock('@/hooks/useReservationMode', () => ({useReservationMode: () => ({isResolved: true, activeEvent: mocks.event, tableEvent: mocks.event, hours: {timeZone: 'UTC'}, now: Date.now()})}));
vi.mock('@/hooks/useTableHolds', async (importOriginal) => ({
    ...await importOriginal<typeof import('@/hooks/useTableHolds')>(), useEventHolds: () => mocks.eventHolds,
}));
vi.mock('@/hooks/venues.hooks', () => ({
    useVenue: () => ({data: {timeZone: 'UTC'}}),
}));
vi.mock('@/hooks/floorMaps.hooks', () => ({
    // Reading a floor by its id takes a moment, also the one that is active.
    useFloorMap: (id?: string) => ({isLoading: Boolean(id)}),
    useActiveFloorMap: () => ({data: {id: 'floor', venueId: 'venue', organizationId: 'org', canvasWidth: 800, canvasHeight: 600,
        secondLevel: mocks.dual ? {canvasWidth: 500, canvasHeight: 400, gridStep: 10, backgroundColor: '#111111'} : undefined}}),
}));
vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByFloorMap: () => ({data: [{id: 'table', label: 'Table 1', capacity: 4},
        ...(mocks.dual ? [{id: 'upper', label: 'Table 2', capacity: 4, level: 2}] : [])]}),
}));
vi.mock('@/hooks/eventFloorMaps.hooks', () => ({
    useEventFloorMap: (id?: string) => ({data: id ? {originalFloorMapId: id.replace('-copy', '')} : undefined}),
}));
vi.mock('@/hooks/guests.hooks', () => ({
    useBookingGuests: () => ({data: [{id: 'guest', firstName: 'Alex', lastName: 'Smith'}]}),
    useGuestProfiles: () => ({data: []}),
}));
vi.mock('@/hooks/reservations.hooks', () => ({
    useScheduleReservations: (...args: unknown[]) => { mocks.query(...args); return {data: mocks.bookings, isLoading: mocks.bookingsLoading}; },
    useUpdateServiceReservation: () => ({mutateAsync: mocks.update}),
    useFreeTable: () => ({mutateAsync: mocks.free}),
    useUpdateReservation: () => ({mutateAsync: mocks.update}),
    useReservationsByEvent: () => ({}),
}));
vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: () => ({can: mocks.can}),
}));
vi.mock('@modules/dashboard/hooks/useDrawer', () => ({
    useDrawer: () => ({toggleDrawer: vi.fn(), isDrawerOpen: false}),
}));
vi.mock('@modules/floorEditor/hooks/useFloorMapViewport', () => ({
    useFloorMapViewport: () => ({viewport: {}, containerSize: {ref: vi.fn(), width: 800, height: 600}, fitToScreen: vi.fn()}),
}));
vi.mock('@modules/floorEditor/components/FloorCanvas', () => ({
    default: (props: {layoutTables?: {id: string}[]; onTableClick: (id: string) => void; tableStatusOverride: Record<string, string>; highlightedTableId?: string;
        highlightedTableIds?: string[]; highlightSelectedTable?: boolean}) => {
        mocks.layout(props.layoutTables?.map(({id}) => id));
        mocks.canvas(props.tableStatusOverride);
        mocks.highlight(props.highlightedTableId, props.highlightSelectedTable);
        mocks.found(props.highlightedTableIds);

        return <button onClick={() => props.onTableClick('table')}>Select table</button>;
    },
}));
vi.mock('@modules/reservations/schedule/components/RestaurantBookingDialog', () => ({
    default: ({tableId, reservation, hint, takenTimes, seatableEvent, onSaved}: {tableId: string; reservation?: unknown; hint?: string;
        takenTimes?: unknown; seatableEvent?: {name: string} | null; onSaved: (status: string) => void}) => {
        mocks.form(takenTimes);

        return <div>Booking for {tableId}<p>{hint}</p><p>Guests of {seatableEvent?.name ?? 'nobody'}</p>{reservation ? <button onClick={() => onSaved('completed')}>Save as Free</button> : null}</div>;
    },
}));

vi.mock('@modules/floorEditor/components/ReservationFormDialog', () => ({
    default: ({eventId, tableLabel, existingReservation, onSaved, onClose}: {
        eventId: string; tableLabel: string; existingReservation: {id: string}; onSaved: () => void; onClose: () => void;
    }) => <div>Event form {eventId} {tableLabel} {existingReservation.id}<button onClick={() => { onSaved(); onClose(); }}>Save event booking</button></div>,
}));

function LocationProbe() {
    const location = useLocation();
    const navigate = useNavigate();

    return <><span data-testid='location'>{location.pathname}{location.search}</span>
        <span data-testid='location-state'>{JSON.stringify(location.state)}</span>
        <button onClick={() => navigate(-1)}>Browser back</button></>;
}

type Entry = string | {pathname: string; search?: string; state: unknown};
function renderFloor(initialPath: Entry = '/operations/reservations/floor/floor', previous?: Entry) {
    return render(<LocalizationProvider dateAdapter={AdapterDayjs}><MemoryRouter initialEntries={previous ? [previous, initialPath] : [initialPath]}>
        <LocationProbe />
        <Routes>
            <Route path='/operations/reservations/floor' element={<RestaurantFloorPage />} />
            <Route path='/operations/reservations/floor/:floorId' element={<RestaurantFloorPage />} />
            <Route path='/operations/reservations/floor/:floorId/tables/:tableId/add' element={<RestaurantFloorPage />} />
            <Route path='/operations/reservations/floor/:floorId/tables/:tableId/details' element={<RestaurantFloorPage />} />
            <Route path='/operations/reservations/floor/:floorId/tables/:tableId/reservations/:reservationId/edit' element={<RestaurantFloorPage />} />
            <Route path='/operations/schedule' element={<div>Schedule destination</div>} />
        </Routes>
    </MemoryRouter></LocalizationProvider>);
}

const openFilters = () => fireEvent.click(screen.getByRole('button', {name: 'Filters'}));

describe('RestaurantFloorPage', () => {
    beforeEach(() => {
        mocks.dual = false;
        mocks.layout.mockClear();
        mocks.bookings = [];
        mocks.bookingsLoading = false;
        mocks.event = null;
        mocks.eventHolds = {bookings: [], planned: []};
        mocks.can.mockReturnValue(true);
        mocks.canvas.mockClear();
        mocks.highlight.mockClear();
        mocks.update.mockReset();
        mocks.free.mockReset().mockResolvedValue(undefined);
        mocks.query.mockClear();
        // Most bookings below are on January 15; without a check-in a booking loses its table one hour after its time.
        vi.setSystemTime(Date.parse('2026-01-14T09:00:00Z'));
    });

    test.each([['floor-copy', 'Gala'], ['terrace-copy', 'nobody']])('offers event guests a table only on the floor of their event (%s)', (floorMapSnapshotId, name) => {
        mocks.event = {id: 'gala', name: 'Gala', floorMapSnapshotId, status: 'confirmed', startDate: '2026-01-15T21:00:00', endDate: '2026-01-16T03:00:00'};
        renderFloor('/operations/reservations/floor/floor/tables/table/add?date=2026-01-15');

        expect(screen.getByText(`Guests of ${name}`)).toBeInTheDocument();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('opens the highlighted table upstairs and keeps the work date when switching levels', () => {
        mocks.dual = true;
        renderFloor('/operations/reservations/floor/floor?date=2026-01-15&highlight=upper');
        expect(mocks.layout).toHaveBeenLastCalledWith(['upper']);
        openFilters();
        fireEvent.click(screen.getByRole('button', {name: 'Floor 1'}));
        expect(mocks.layout).toHaveBeenLastCalledWith(['table']);
        expect(screen.getByTestId('location')).toHaveTextContent('date=2026-01-15');
        fireEvent.click(screen.getByRole('button', {name: 'Floor 2'}));
        expect(mocks.layout).toHaveBeenLastCalledWith(['upper']);
        expect(screen.getByRole('link', {name: 'Open schedule', hidden: true})).toHaveAttribute('href', expect.stringContaining('level=2'));
    });

    test('keeps the drawing of the active floor on the screen when a table opens and closes', () => {
        renderFloor('/operations/reservations/floor');
        fireEvent.click(screen.getByText('Select table'));

        expect(screen.getByText('Booking for table')).toBeInTheDocument();
        expect(screen.getByText('Select table')).toBeInTheDocument();
        expect(screen.queryByRole('progressbar', {name: 'Loading restaurant floor'})).not.toBeInTheDocument();
    });

    test('loads a floor that is not the active one', () => {
        renderFloor('/operations/reservations/floor/terrace');

        expect(screen.getByRole('progressbar', {name: 'Loading restaurant floor'})).toBeInTheDocument();
        expect(screen.queryByText('Select table')).not.toBeInTheDocument();
    });

    test('keeps the header visible while the floor loads', () => {
        mocks.bookingsLoading = true;
        renderFloor();

        expect(screen.getByRole('progressbar', {name: 'Loading restaurant floor'})).toBeInTheDocument();
        expect(screen.getByText('Restaurant floor')).toBeInTheDocument();
        expect(screen.queryByText('Select table')).not.toBeInTheDocument();
    });

    test('keeps the assignment instruction visible until dismissed, and omits it on the normal floor', () => {
        vi.useFakeTimers();
        try {
            const view = renderFloor({pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-15', state: {
                restaurantExistingAssignment: {floorId: 'floor', venueId: 'venue', organizationId: 'org',
                    reservationId: 'booking', originalTableId: null, date: '2026-01-15'},
            }});
            const instruction = 'Please assign the selected reservation to a free table';

            expect(screen.getByText(instruction)).toBeInTheDocument();
            act(() => vi.advanceTimersByTime(6000));
            expect(screen.getByText(instruction)).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Close'}));
            expect(screen.queryByText(instruction)).not.toBeInTheDocument();
            act(() => vi.advanceTimersByTime(6000));
            expect(screen.queryByText(instruction)).not.toBeInTheDocument();
            view.unmount();
            renderFloor();
            expect(screen.queryByText(instruction)).not.toBeInTheDocument();
        } finally {
            vi.useRealTimers();
        }
    });

    test('returns to today from the filters, and to the schedule from the header', () => {
        renderFloor('/operations/reservations/floor/floor?date=2026-01-15');
        openFilters();
        fireEvent.click(screen.getByRole('button', {name: 'Today'}));
        expect(screen.getByTestId('location')).toHaveTextContent('/operations/reservations/floor/floor');
        expect(screen.getByTestId('location')).not.toHaveTextContent('?date=');
        fireEvent.click(screen.getByRole('link', {name: 'Open schedule', hidden: true}));
        expect(screen.getByText('Schedule destination')).toBeInTheDocument();
    });

    test('names the shown day on the page, unless it is today', () => {
        vi.setSystemTime(Date.parse('2026-01-14T12:00:00Z'));
        renderFloor('/operations/reservations/floor/floor?date=2026-01-15');
        expect(screen.getByText('Showing Thu, Jan 15')).toBeInTheDocument();
        openFilters();
        fireEvent.click(screen.getByRole('button', {name: 'Previous day'}));
        expect(screen.getByTestId('location')).toHaveTextContent('?date=2026-01-14');
        expect(screen.queryByText(/^Showing/)).not.toBeInTheDocument();
    });

    describe('search', () => {
        const day = '2026-01-15';
        const booking = {id: 'booking', bookingType: 'service', tableId: 'upper', guestId: 'guest', serviceDate: day, status: 'confirmed', guestsCount: 2,
            startsAt: `${day}T12:00:00Z`, endsAt: `${day}T13:00:00Z`};
        const searchFor = (text: string) => fireEvent.change(screen.getByPlaceholderText('Search for guests...'), {target: {value: text}});

        test('finds the table of a guest on the other floor, in place of the one a link pointed at', () => {
            mocks.dual = true;
            mocks.bookings = [booking, {...booking, id: 'linked', tableId: 'table', guestId: 'other'}];
            renderFloor(`/operations/reservations/floor/floor?date=${day}&highlight=table`);
            expect(mocks.highlight).toHaveBeenLastCalledWith('table', false);
            openFilters();
            searchFor('alex');
            expect(mocks.found).toHaveBeenLastCalledWith(['upper']);
            expect(mocks.highlight).toHaveBeenLastCalledWith(undefined, false);
            expect(mocks.layout).toHaveBeenLastCalledWith(['upper']);

            searchFor('nobody');
            expect(screen.getByRole('status')).toHaveTextContent('No table found');
            searchFor('');
            expect(screen.getByRole('status')).toBeEmptyDOMElement();
            expect(mocks.found).toHaveBeenLastCalledWith(undefined);
        });

        test('looks only at the guests of the shown day', () => {
            mocks.bookings = [{...booking, tableId: 'table'}];
            renderFloor(`/operations/reservations/floor/floor?date=${day}`);
            openFilters();
            searchFor('alex');
            expect(mocks.found).toHaveBeenLastCalledWith(['table']);
            fireEvent.click(screen.getByRole('button', {name: 'Next day'}));
            expect(mocks.found).toHaveBeenLastCalledWith([]);
        });

        test('finds the guests of the event tonight before their table is taken', () => {
            const party = {id: 'party', eventId: 'event', tableId: 'table', guestId: 'guest', status: 'confirmed', guestsCount: 3, date: day, time: '21:00'};

            mocks.event = {id: 'event', name: 'Neon Night', status: 'confirmed', startDate: `${day}T20:30:00`, endDate: '2026-01-16T03:00:00'};
            mocks.eventHolds = {bookings: [], planned: [party]};
            vi.setSystemTime(Date.parse(`${day}T12:00:00Z`));
            renderFloor();
            openFilters();
            searchFor('alex');
            expect(mocks.found).toHaveBeenLastCalledWith(['table']);
        });
    });

    test('navigates to the selected working date', () => {
        renderFloor('/operations/reservations/floor/floor?date=2026-01-15');
        openFilters();
        fireEvent.click(screen.getByRole('button', {name: /choose date/i}));
        fireEvent.click(screen.getByRole('gridcell', {name: '16'}));

        expect(screen.getByTestId('location')).toHaveTextContent('?date=2026-01-16');
    });

    test('shifts working dates and reloads the matching day of reservations', () => {
        renderFloor('/operations/reservations/floor/floor?date=2026-01-31');
        openFilters();
        fireEvent.click(screen.getByRole('button', {name: 'Next day'}));
        expect(screen.getByTestId('location')).toHaveTextContent('?date=2026-02-01');
        expect(mocks.query).toHaveBeenLastCalledWith('org', 'venue', '2026-02-01', '2026-02-01',
            {context: {kind: 'service'}});
        fireEvent.click(screen.getByRole('button', {name: 'Previous day'}));
        expect(screen.getByTestId('location')).toHaveTextContent('?date=2026-01-31');
        expect(mocks.query).toHaveBeenLastCalledWith('org', 'venue', '2026-01-31', '2026-01-31',
            {context: {kind: 'service'}});
    });

    test('opens a restaurant booking with the clicked free table', () => {
        renderFloor();
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Booking for table')).toBeTruthy();
        expect(screen.getByTestId('location')).toHaveTextContent('/tables/table/add');
        expect(screen.queryByText('Reservation Details')).not.toBeInTheDocument();
    });

    describe('today', () => {
        const today = '2026-01-14';
        const service = (startsAt: string, extra = {}) => ({id: 'dinner', bookingType: 'service', tableId: 'table', guestId: 'guest', serviceDate: today,
            status: 'checked_in', guestsCount: 2, startsAt: `${today}T${startsAt}:00Z`, endsAt: null, ...extra});
        const party = {id: 'party', eventId: 'event', tableId: 'table', guestId: 'guest', status: 'confirmed', guestsCount: 3, date: today, time: '21:00'};
        const showParty = () => {
            mocks.event = {id: 'event', name: 'Neon Night', status: 'confirmed', startDate: `${today}T20:30:00`, endDate: '2026-01-15T03:00:00'};
            mocks.eventHolds = {bookings: [party], planned: [party]};
        };

        beforeEach(() => {
            vi.setSystemTime(Date.parse(`${today}T20:00:00Z`));
        });

        test('leaves guests at their table until somebody frees it, and gives up a booking after an hour without them', () => {
            mocks.bookings = [service('12:00')];
            const {unmount} = renderFloor();
            expect(mocks.canvas).toHaveBeenLastCalledWith({table: 'occupied'});
            unmount();

            mocks.bookings = [service('19:01', {status: 'confirmed'})];
            const second = renderFloor();
            expect(mocks.canvas).toHaveBeenLastCalledWith({table: 'reserved'});
            second.unmount();

            mocks.bookings = [service('19:00', {status: 'confirmed'})];
            renderFloor();
            expect(mocks.canvas).toHaveBeenLastCalledWith({});
        });

        test('opens and checks in guests who booked the table for the event', async () => {
            showParty();
            mocks.update.mockResolvedValue(undefined);
            renderFloor();
            expect(mocks.canvas).toHaveBeenLastCalledWith({table: 'reserved'});
            fireEvent.click(screen.getByText('Select table'));
            expect(screen.getByText('Neon Night')).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Check'}));

            expect(await screen.findByText('Reservation checked in.')).toBeInTheDocument();
            expect(mocks.update).toHaveBeenCalledWith({reservationId: 'party', data: {status: 'checked_in'}});
        });

        test('edits an event booking in the form of the event', async () => {
            showParty();
            renderFloor();
            fireEvent.click(screen.getByText('Select table'));
            fireEvent.click(screen.getByRole('button', {name: 'Edit'}));

            expect(screen.getByText(/Event form event Table 1 party/)).toBeInTheDocument();
            expect(screen.queryByText('Table Table 1')).not.toBeInTheDocument();
            fireEvent.click(screen.getByText('Save event booking'));

            expect(await screen.findByText('Reservation updated.')).toBeInTheDocument();
            expect(screen.queryByText(/Event form/)).not.toBeInTheDocument();
            await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/\/floor\/floor\?/));
        });

        test('lists the guests at the table together with those who booked it for the event, each with its own form', () => {
            showParty();
            mocks.bookings = [service('12:00')];
            const {unmount} = renderFloor();
            expect(mocks.canvas).toHaveBeenLastCalledWith({table: 'occupied'});
            fireEvent.click(screen.getByText('Select table'));

            expect(screen.getByText('Table Table 1')).toBeInTheDocument();
            expect(screen.getByText('Neon Night')).toBeInTheDocument();
            fireEvent.click(screen.getAllByRole('button', {name: 'Edit'})[1]!);
            expect(screen.getByText(/Event form event Table 1 party/)).toBeInTheDocument();
            unmount();

            renderFloor();
            fireEvent.click(screen.getByText('Select table'));
            fireEvent.click(screen.getAllByRole('button', {name: 'Edit'})[0]!);
            expect(screen.getByText('Booking for table')).toBeInTheDocument();
        });

        test('says that a table is booked for the event later before somebody books it', () => {
            showParty();
            mocks.eventHolds.bookings = [];
            renderFloor();
            fireEvent.click(screen.getByText('Select table'));

            expect(screen.getByText('Table Table 1 is booked for Neon Night from 21:00.')).toBeInTheDocument();
            expect(mocks.form).toHaveBeenLastCalledWith([{start: Date.parse(`${today}T21:00:00Z`), end: Date.parse('2026-01-15T03:00:00Z')}]);
        });

        test('takes more reservations on a table until the guests of the event come, and then none', () => {
            showParty();
            const first = renderFloor();
            fireEvent.click(screen.getByText('Select table'));
            fireEvent.click(screen.getByRole('button', {name: 'Add reservation'}));
            expect(screen.getByText('Booking for table')).toBeInTheDocument();
            first.unmount();

            vi.setSystemTime(Date.parse(`${today}T21:00:00Z`));
            renderFloor();
            fireEvent.click(screen.getByText('Select table'));
            expect(screen.getByText('Table Table 1')).toBeInTheDocument();
            expect(screen.queryByRole('button', {name: 'Add reservation'})).not.toBeInTheDocument();
        });

        test('seats a late waiting guest from now on, until the guests of the event come', async () => {
            showParty();
            mocks.update.mockResolvedValue(undefined);
            mocks.bookings = [service('18:30', {id: 'booking', organizationId: 'org', venueId: 'venue', tableId: null, status: 'waiting', endsAt: `${today}T20:30:00Z`})];
            renderFloor({pathname: '/operations/reservations/floor/floor', state: {restaurantExistingAssignment: {
                floorId: 'floor', venueId: 'venue', organizationId: 'org', reservationId: 'booking', originalTableId: null, date: today}}});
            fireEvent.click(screen.getByText('Select table'));
            expect(screen.getByText('The table is booked again, so they can stay until 21:00.')).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Assign'}));

            await waitFor(() => expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({data: {tableId: 'table', status: 'confirmed',
                startsAt: `${today}T20:00:00.000Z`, endsAt: `${today}T21:00:00.000Z`}})));
        });
    });

    test('does not show table details while bookings are loading', () => {
        mocks.bookingsLoading = true;
        renderFloor('/operations/reservations/floor/floor/tables/table/details?date=2026-01-15');
        expect(screen.getByRole('progressbar', {name: 'Loading restaurant floor'})).toBeInTheDocument();
        expect(screen.queryByText('No active reservations for this service date.')).not.toBeInTheDocument();
    });

    test('says that a table without reservations has none', () => {
        renderFloor('/operations/reservations/floor/floor/tables/table/details?date=2026-01-15&highlight=table');

        expect(screen.getByText('Table Table 1')).toBeInTheDocument();
        expect(screen.getByText('No active reservations for this service date.')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Close'})).toBeInTheDocument();
    });

    test('marks a pending table booking reserved and opens its details', () => {
        mocks.bookings = [{id: 'booking', bookingType: 'service', tableId: 'table', guestId: 'guest',
            serviceDate: '2026-01-01', status: 'pending', guestsCount: 2, startsAt: '2026-01-01T12:00:00Z', endsAt: '2026-01-01T13:00:00Z'}];
        renderFloor('/operations/reservations/floor/floor?date=2026-01-01');
        expect(mocks.canvas).toHaveBeenLastCalledWith({table: 'reserved'});
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Alex Smith')).toBeInTheDocument();
    });

    test('shows existing bookings and marks checked-in tables occupied', () => {
        mocks.bookings = [{id: 'booking', bookingType: 'service', tableId: 'table', guestId: 'guest',
            serviceDate: '2026-01-01', status: 'checked_in', guestsCount: 2, startsAt: '2026-01-01T12:00:00Z', endsAt: '2026-01-01T13:00:00Z'}];
        renderFloor('/operations/reservations/floor/floor?date=2026-01-01');
        expect(mocks.canvas).toHaveBeenLastCalledWith({table: 'occupied'});
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Alex Smith')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Edit'}));
        expect(screen.getByText('Booking for table')).toBeTruthy();
    });

    test('lists every booking of a table and acts on the chosen one', async () => {
        const booking = {bookingType: 'service', tableId: 'table', guestId: 'guest', serviceDate: '2026-01-15', guestsCount: 2};
        mocks.bookings = [
            {...booking, id: 'seated', status: 'checked_in', startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z'},
            {...booking, id: 'later', status: 'confirmed', startsAt: '2026-01-15T18:00:00Z', endsAt: '2026-01-15T19:00:00Z'},
        ];
        renderFloor('/operations/reservations/floor/floor/tables/table/details?date=2026-01-15');

        expect(screen.getByText('Checked')).toBeInTheDocument();
        expect(screen.getByText('Reserved')).toBeInTheDocument();

        // Only the guests who are not there yet can be checked in.
        fireEvent.click(screen.getByRole('button', {name: 'Check'}));
        expect(mocks.update).toHaveBeenCalledWith({reservationId: 'later', data: {status: 'checked_in'}});
        fireEvent.click(screen.getAllByRole('button', {name: 'Free'})[0]);
        expect(mocks.free).toHaveBeenCalledWith('seated');

        fireEvent.click(screen.getAllByRole('button', {name: 'Edit'})[1]);
        expect(screen.getByTestId('location')).toHaveTextContent('/tables/table/reservations/later/edit');
        await settled();
    });

    test('does not open a create form for a read-only operator', () => {
        mocks.can.mockReturnValue(false);
        renderFloor();
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.queryByText('Add reservation')).toBeNull();
        expect(screen.queryByText('Booking for table')).toBeNull();
    });

    test('stays on the floor without pulsing after a successful assignment', async () => {
        mocks.bookings = [{id: 'booking', bookingType: 'service', organizationId: 'org', venueId: 'venue', tableId: null,
            guestId: 'guest', serviceDate: '2026-01-15', status: 'waiting', guestsCount: 2,
            startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z'}];
        mocks.update.mockRejectedValueOnce(new FirestoreServiceError('reservation/table-conflict', 'x')).mockImplementationOnce(async () => {
            // The bookings of the page know of the saved change before the save returns: see instantTables.test.tsx.
            mocks.bookings = mocks.bookings.map((booking) => ({...booking, tableId: 'table', status: 'confirmed'}));
        });
        renderFloor({pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-15', state: {
            restaurantExistingAssignment: {floorId: 'floor', venueId: 'venue', organizationId: 'org',
                reservationId: 'booking', originalTableId: null, date: '2026-01-15'},
        }});
        expect(screen.getByText('Please assign the selected reservation to a free table')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Assign Table')).toBeInTheDocument();
        expect(screen.getByText('Alex Smith')).toBeInTheDocument();
        expect(mocks.update).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
        await waitFor(() => expect(screen.queryByText('Assign Table')).not.toBeInTheDocument());
        fireEvent.click(screen.getByText('Select table'));
        fireEvent.click(screen.getByRole('button', {name: 'Assign'}));
        expect(await screen.findByText('Table already reserved')).toBeInTheDocument();
        expect(screen.queryByText('Schedule destination')).not.toBeInTheDocument();
        fireEvent.click(screen.getByText('Select table'));
        fireEvent.click(screen.getByRole('button', {name: 'Assign'}));
        expect(await screen.findByText('Table assigned.')).toBeInTheDocument();
        await waitFor(() => expect(screen.queryByText('Please assign the selected reservation to a free table')).not.toBeInTheDocument());
        await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('?date=2026-01-15'));
        expect(mocks.highlight).toHaveBeenLastCalledWith(undefined, false);
        expect(screen.getByText('Restaurant floor')).toBeInTheDocument();
        expect(screen.queryByText('Schedule destination')).not.toBeInTheDocument();
        expect(mocks.canvas).toHaveBeenLastCalledWith({table: 'reserved'});
        expect(mocks.update).toHaveBeenLastCalledWith({reservationId: 'booking', data: {tableId: 'table', status: 'confirmed'},
            assignExisting: {organizationId: 'org', venueId: 'venue', originalTableId: null}});
        expect(screen.getByTestId('location')).not.toHaveTextContent('highlight=');
        openFilters();
        expect(screen.getByRole('button', {name: 'Today'})).toBeInTheDocument();
    });

    test.each([['confirmed', 'reserved'], ['checked_in', 'occupied']])(
        'offers a table that is %s later, and says how long the guests can stay', (status, tableStatus) => {
        mocks.bookings = [{id: 'booking', bookingType: 'service', organizationId: 'org', venueId: 'venue', tableId: null,
            serviceDate: '2026-01-15', status: 'waiting', guestsCount: 2, startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z'},
        {id: 'later', bookingType: 'service', tableId: 'table', serviceDate: '2026-01-15', status,
            startsAt: '2026-01-15T15:00:00Z', endsAt: '2026-01-15T16:00:00Z'},
        {id: 'reserved', bookingType: 'service', tableId: 'other', serviceDate: '2026-01-15', status: 'confirmed',
            startsAt: '2026-01-15T15:00:00Z', endsAt: '2026-01-15T16:00:00Z'}];
        const entry = {pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-15', state: {
            restaurantExistingAssignment: {floorId: 'floor', venueId: 'venue', organizationId: 'org',
                reservationId: 'booking', originalTableId: null, date: '2026-01-15'},
        }};
        const {unmount} = renderFloor(entry);
        expect(mocks.canvas).toHaveBeenLastCalledWith({table: tableStatus, other: 'reserved'});
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Assign Table')).toBeInTheDocument();
        expect(screen.getByText('The table is booked again, so they can stay until 15:00.')).toBeInTheDocument();
        unmount();

        mocks.bookings = mocks.bookings.map((item) => item.id === 'later' ? {...item, startsAt: '2026-01-15T12:30:00Z'} : item);
        renderFloor(entry);
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('The table is booked again, so they can stay until 12:30.')).toBeInTheDocument();
    });

    describe('while guests from the scheduler wait for a table that others have at that time', () => {
        const day = '2026-01-15';
        const service = (id: string, extra = {}) => ({id, bookingType: 'service', organizationId: 'org', venueId: 'venue', tableId: 'table', guestId: 'guest',
            serviceDate: day, status: 'confirmed', guestsCount: 2, startsAt: `${day}T11:30:00Z`, endsAt: `${day}T13:30:00Z`, ...extra});
        const waiting = service('booking', {tableId: null, guestId: 'other', status: 'waiting', startsAt: `${day}T12:00:00Z`, endsAt: `${day}T13:00:00Z`});
        const instruction = 'Please assign the selected reservation to a free table';
        const taken = 'Table has a different reservation assigned.';
        const openAssignment = (date = day) => renderFloor({pathname: '/operations/reservations/floor/floor', search: `?date=${date}`, state: {
            restaurantExistingAssignment: {floorId: 'floor', venueId: 'venue', organizationId: 'org', reservationId: 'booking', originalTableId: null, date},
        }});
        const selectTable = () => fireEvent.click(screen.getByText('Select table'));

        test.each([
            ['Free', [], 'Free'],
            ['Edit', ['Edit'], 'Save as Free'],
        ])('shows who booked it, and still knows the waiting guests once it is freed with %s', async (_, steps, finish) => {
            mocks.bookings = [waiting, service('reserved')];
            openAssignment();
            selectTable();
            expect(screen.getByText('Table Table 1')).toBeInTheDocument();
            expect(screen.getByText('Alex Smith')).toBeInTheDocument();
            expect(screen.getByText('This table is taken at 12:00. Choose another table or free this one.')).toBeInTheDocument();
            expect(screen.queryByText(taken)).not.toBeInTheDocument();

            steps.forEach((name) => fireEvent.click(screen.getByRole('button', {name})));
            mocks.bookings = [waiting];
            fireEvent.click(screen.getByRole('button', {name: finish}));
            await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/\/floor\/floor\?date=2026-01-15$/));
            expect(screen.getByText(instruction)).toBeInTheDocument();
            await waitFor(() => expect(screen.queryByText('Table Table 1')).not.toBeInTheDocument());
            selectTable();
            expect(screen.getByText('Assign Table')).toBeInTheDocument();
        });

        test('keeps them when a colleague frees the table while its booking is being edited', async () => {
            mocks.bookings = [waiting, service('reserved')];
            openAssignment();
            selectTable();
            mocks.bookings = [waiting];
            fireEvent.click(screen.getByRole('button', {name: 'Edit'}));

            expect(await screen.findByText(/This table or reservation is unavailable/)).toBeInTheDocument();
            expect(screen.getByText(instruction)).toBeInTheDocument();
        });

        test('leaves guests who sit there alone', () => {
            mocks.bookings = [waiting, service('seated', {status: 'checked_in'})];
            openAssignment();
            selectTable();
            expect(screen.getByText(taken)).toBeInTheDocument();
            expect(screen.queryByText('Table Table 1')).not.toBeInTheDocument();
        });

        test('shows the guests of the event tonight, although the table still looks free', () => {
            mocks.event = {id: 'event', name: 'Neon Night', status: 'confirmed', startDate: `${day}T20:30:00`, endDate: '2026-01-16T03:00:00'};
            mocks.eventHolds = {bookings: [], planned: [{id: 'party', eventId: 'event', tableId: 'table', guestId: 'guest', status: 'confirmed', guestsCount: 3,
                date: day, time: '21:00'}]};
            mocks.bookings = [{...waiting, startsAt: `${day}T21:30:00Z`, endsAt: `${day}T22:30:00Z`}];
            vi.setSystemTime(Date.parse(`${day}T12:00:00Z`));
            openAssignment();
            expect(mocks.canvas).toHaveBeenLastCalledWith({});
            selectTable();
            expect(screen.getByText('Neon Night')).toBeInTheDocument();
            expect(screen.getByText(/This table is taken at 21:30/)).toBeInTheDocument();
        });

        test('only says that the table is taken when its guests belong to another day', () => {
            mocks.bookings = [{...waiting, startsAt: `${day}T00:30:00Z`, endsAt: `${day}T01:30:00Z`},
                service('evening before', {serviceDate: '2026-01-14', startsAt: '2026-01-14T23:00:00Z', endsAt: `${day}T01:00:00Z`})];
            openAssignment();
            selectTable();
            expect(screen.getByText(taken)).toBeInTheDocument();
            expect(screen.queryByText('Table Table 1')).not.toBeInTheDocument();
        });

        test.each([
            ['the table is too small for them', 6, true],
            ['the user may only assign tables', 2, false],
        ])('does not suggest to free it when %s', (_, guestsCount, mayUpdate) => {
            mocks.can.mockImplementation((resource: string, action: number) => mayUpdate || (resource === 'schedule' && action === PermissionAction.CREATE));
            mocks.bookings = [{...waiting, guestsCount}, service('reserved')];
            openAssignment();
            selectTable();
            expect(screen.getByText('This table is taken at 12:00. Choose another table.')).toBeInTheDocument();
        });

        test('books the table once more by the times of that day alone', () => {
            mocks.bookings = [waiting, service('reserved'), service('evening before', {serviceDate: '2026-01-14', startsAt: '2026-01-14T18:00:00Z', endsAt: '2026-01-14T20:00:00Z'})];
            openAssignment();
            selectTable();
            fireEvent.click(screen.getByRole('button', {name: 'Add reservation'}));
            expect(mocks.form).toHaveBeenLastCalledWith([{start: Date.parse(`${day}T11:30:00Z`), end: Date.parse(`${day}T13:30:00Z`)}]);
        });
    });

    test('highlights only the requested table while preserving its reservation status in view mode', () => {
        mocks.bookings = [{id: 'booking', bookingType: 'service', tableId: 'table', guestId: 'guest',
            serviceDate: '2026-01-15', status: 'confirmed', guestsCount: 2, startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z'}];
        renderFloor('/operations/reservations/floor/floor?date=2026-01-15&highlight=table');
        expect(mocks.highlight).toHaveBeenLastCalledWith('table', false);
        expect(mocks.canvas).toHaveBeenLastCalledWith({table: 'reserved'});
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Table Table 1')).toBeInTheDocument();
    });

    test('confirms the selected list reservation when its highlighted table is clicked', async () => {
        mocks.bookings = [{id: 'booking', bookingType: 'service', tableId: 'table', guestId: 'guest',
            serviceDate: '2026-01-15', status: 'confirmed', guestsCount: 2,
            startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z'}];
        mocks.update.mockResolvedValue(undefined);
        renderFloor({pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-15&highlight=table',
            state: {fromRestaurantList: true, restaurantCheckInReservationId: 'booking'}});
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Check in Reservation')).toBeInTheDocument();
        expect(screen.getByText('Alex Smith')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Check'}));
        await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({reservationId: 'booking', data: {status: 'checked_in'}}));
        await waitFor(() => expect(screen.queryByText('Check in Reservation')).not.toBeInTheDocument());
    });

    test('does not pulse a free table from a stale highlight link', () => {
        renderFloor('/operations/reservations/floor/floor?date=2026-01-15&highlight=table');
        expect(mocks.highlight).toHaveBeenLastCalledWith(undefined, false);
    });

    test('keeps checked-in tables on their own work dates when navigating in either direction', () => {
        mocks.bookings = ['2026-01-14', '2026-01-16'].map((serviceDate) => ({
            id: serviceDate, bookingType: 'service', serviceDate, tableId: 'table', guestId: 'guest',
            status: 'checked_in', guestsCount: 2, startsAt: `${serviceDate}T12:00:00Z`, endsAt: null,
        }));
        renderFloor('/operations/reservations/floor/floor?date=2026-01-15&highlight=table');
        expect(mocks.canvas).toHaveBeenLastCalledWith({});
        expect(mocks.highlight).toHaveBeenLastCalledWith(undefined, false);
        openFilters();
        fireEvent.click(screen.getByRole('button', {name: 'Next day'}));
        expect(mocks.canvas).toHaveBeenLastCalledWith({table: 'occupied'});
        fireEvent.click(screen.getByRole('button', {name: 'Previous day'}));
        expect(mocks.canvas).toHaveBeenLastCalledWith({});
        fireEvent.click(screen.getByRole('button', {name: 'Previous day'}));
        expect(mocks.canvas).toHaveBeenLastCalledWith({table: 'occupied'});
        expect(mocks.bookings.map((item) => item.serviceDate)).toEqual(['2026-01-14', '2026-01-16']);
        expect(mocks.update).not.toHaveBeenCalled();
    });

    test('allows assignment to a free table checked in on another work date', () => {
        mocks.bookings = [
            {id: 'booking', bookingType: 'service', organizationId: 'org', venueId: 'venue', tableId: null,
                serviceDate: '2026-01-15', status: 'waiting', guestsCount: 2, startsAt: '2026-01-15T12:00:00Z'},
            {id: 'other', bookingType: 'service', tableId: 'table', serviceDate: '2026-01-14', status: 'checked_in',
                guestsCount: 2, startsAt: '2026-01-14T12:00:00Z'},
        ];
        renderFloor({pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-15', state: {
            restaurantExistingAssignment: {floorId: 'floor', venueId: 'venue', organizationId: 'org',
                reservationId: 'booking', originalTableId: null, date: '2026-01-15'},
        }});
        expect(mocks.canvas).toHaveBeenLastCalledWith({});
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Assign Table')).toBeInTheDocument();
    });

    test('clears the highlight from the return URL after releasing a booking', () => {
        mocks.bookings = [{id: 'booking', bookingType: 'service', tableId: 'table', guestId: 'guest',
            status: 'checked_in', guestsCount: 2, serviceDate: '2026-01-15',
            startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z'}];
        renderFloor('/operations/reservations/floor/floor/tables/table/reservations/booking/edit?date=2026-01-15&highlight=table');
        fireEvent.click(screen.getByRole('button', {name: 'Save as Free'}));
        expect(screen.getByTestId('location')).toHaveTextContent('/operations/reservations/floor/floor?date=2026-01-15');
        expect(screen.getByTestId('location')).not.toHaveTextContent('highlight=');
        expect(mocks.highlight).toHaveBeenLastCalledWith(undefined, false);
    });

    test('does not assign a reservation to the table it already has', () => {
        mocks.bookings = [{id: 'booking', bookingType: 'service', organizationId: 'org', venueId: 'venue', tableId: 'table',
            serviceDate: '2026-01-15', status: 'confirmed', guestsCount: 2,
            startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z'}];
        renderFloor({pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-15', state: {
            restaurantExistingAssignment: {floorId: 'floor', venueId: 'venue', organizationId: 'org',
                reservationId: 'booking', originalTableId: 'table', date: '2026-01-15'},
        }});
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Table already has this reservation assigned.')).toBeInTheDocument();
        expect(screen.queryByText('Assign Table')).not.toBeInTheDocument();
    });

    test('returns to the date of the reservation from another date, without date controls', async () => {
        const state = {restaurantExistingAssignment: {
            floorId: 'floor', venueId: 'venue', organizationId: 'org', reservationId: 'booking', originalTableId: null, date: '2026-01-15'}};
        mocks.bookings = [{id: 'booking', bookingType: 'service', organizationId: 'org', venueId: 'venue', tableId: null,
            serviceDate: '2026-01-15', status: 'waiting', guestsCount: 2, startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z'}];
        renderFloor({pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-16', state});
        expect(screen.getByTestId('location')).toHaveTextContent('?date=2026-01-16');
        expect(screen.getByTestId('location-state')).toHaveTextContent('2026-01-15');
        expect(screen.getByText('Return to the reservation date to assign a table.')).toBeInTheDocument();
        openFilters();
        expect(screen.getByPlaceholderText('Search for guests...')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Today'})).not.toBeInTheDocument();
        expect(screen.queryByText('Working date')).not.toBeInTheDocument();
        fireEvent.keyDown(screen.getByRole('dialog', {name: 'Floor Filters'}), {key: 'Escape'});
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.queryByText('Assign Table')).not.toBeInTheDocument();
        expect(screen.queryByText('Schedule destination')).not.toBeInTheDocument();

        fireEvent.click(await screen.findByRole('button', {name: 'Return to reservation date'}));
        expect(screen.getByTestId('location')).toHaveTextContent('?date=2026-01-15');
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Assign Table')).toBeInTheDocument();
    });

    test('checks permission and capacity before a table can be assigned', () => {
        mocks.bookings = [{id: 'booking', bookingType: 'service', organizationId: 'org', venueId: 'venue', tableId: null,
            serviceDate: '2026-01-15', status: 'waiting', guestsCount: 5, startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z'}];
        mocks.can.mockReturnValue(false);
        const entry = {pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-15', state: {
            restaurantExistingAssignment: {floorId: 'floor', venueId: 'venue', organizationId: 'org',
                reservationId: 'booking', originalTableId: null, date: '2026-01-15'},
        }};
        const view = renderFloor(entry);
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('You do not have permission to assign this reservation.')).toBeInTheDocument();
        view.unmount();
        mocks.can.mockReturnValue(true);
        renderFloor(entry);
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('This table cannot accommodate the selected party.')).toBeInTheDocument();
    });
});
