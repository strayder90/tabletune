import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {MemoryRouter, Route, Routes, useLocation, useNavigate} from 'react-router-dom';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';

const mocks = vi.hoisted(() => ({
    dual: false,
    layout: vi.fn(),
    bookings: [] as Array<Record<string, unknown>>,
    bookingsLoading: false,
    event: null as {id: string; name: string; floorMapSnapshotId?: string} | null,
    eventHolds: {bookings: [] as Array<Record<string, unknown>>, planned: [] as Array<Record<string, unknown>>, startsAt: null as number | null},
    can: vi.fn(),
    update: vi.fn(),
    query: vi.fn(),
    canvas: vi.fn(),
    highlight: vi.fn(),
}));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => ({id: 'venue', organizationId: 'org'}),
}));
vi.mock('@/hooks/useReservationMode', () => ({useReservationMode: () => ({activeEvent: mocks.event, hours: {timeZone: 'UTC'}, now: Date.now()})}));
vi.mock('@/hooks/useTableHolds', async (importOriginal) => ({
    ...await importOriginal<typeof import('@/hooks/useTableHolds')>(), useEventHolds: () => mocks.eventHolds,
}));
vi.mock('@/hooks/venues.hooks', () => ({
    useVenue: () => ({data: {timeZone: 'UTC'}}),
}));
vi.mock('@/hooks/floorMaps.hooks', () => ({
    useActiveFloorMap: () => ({data: {id: 'floor', venueId: 'venue', organizationId: 'org', canvasWidth: 800, canvasHeight: 600}}),
    useFloorMap: () => ({data: {id: 'floor', venueId: 'venue', organizationId: 'org', canvasWidth: 800, canvasHeight: 600,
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
    useGuestsByOrganization: () => ({data: [{id: 'guest', firstName: 'Alex', lastName: 'Smith'}]}),
}));
vi.mock('@/hooks/users.hooks', () => ({
    useUsersByOrganization: () => ({data: []}),
}));
vi.mock('@/hooks/reservations.hooks', () => ({
    useScheduleReservations: (...args: unknown[]) => { mocks.query(...args); return {data: mocks.bookings, isLoading: mocks.bookingsLoading}; },
    useUpdateServiceReservation: () => ({mutateAsync: mocks.update}),
    useUpdateReservation: () => ({mutateAsync: mocks.update}),
    useReservationsByEvent: () => ({}),
}));
vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: () => ({can: mocks.can}),
}));
vi.mock('@modules/dashboard/hooks/useDrawer', () => ({
    useDrawer: () => ({toggleDrawer: vi.fn(), isDrawerOpen: false}),
}));
vi.mock('@modules/dashboard/hooks/useMobileNavHandler', () => ({
    useMobileNavHandler: () => vi.fn(),
}));
vi.mock('@modules/dashboard/components/MobileBottomNav', () => ({
    default: ({value}: {value: string | null}) => <div data-testid='nav-selection'>{value ?? 'none'}</div>,
}));
vi.mock('@modules/floorEditor/hooks/useFloorMapViewport', () => ({
    useFloorMapViewport: () => ({viewport: {}, containerSize: {ref: vi.fn(), width: 800, height: 600}, fitToScreen: vi.fn()}),
}));
vi.mock('@modules/floorEditor/components/FloorCanvas', () => ({
    default: (props: {layoutTables?: {id: string}[]; onTableClick: (id: string) => void; tableStatusOverride: Record<string, string>; highlightedTableId?: string; highlightSelectedTable?: boolean}) => {
        mocks.layout(props.layoutTables?.map(({id}) => id));
        mocks.canvas(props.tableStatusOverride);
        mocks.highlight(props.highlightedTableId, props.highlightSelectedTable);

        return <button onClick={() => props.onTableClick('table')}>Select table</button>;
    },
}));
vi.mock('@modules/reservations/schedule/components/RestaurantBookingDialog', () => ({
    default: ({tableId, reservation, hint, seatableEvent, onSaved}: {tableId: string; reservation?: unknown; hint?: string;
        seatableEvent?: {name: string} | null; onSaved: (status: string) => void}) =>
        <div>Booking for {tableId}<p>{hint}</p><p>Guests of {seatableEvent?.name ?? 'nobody'}</p>{reservation && <button onClick={() => onSaved('completed')}>Save as Free</button>}</div>,
}));

vi.mock('@modules/floorEditor/components/ReservationFormDialog', () => ({
    default: ({eventId, tableLabel, existingReservation, onSaved, onClose}: {
        eventId: string; tableLabel: string; existingReservation: {id: string}; onSaved: () => void; onClose: () => void;
    }) => <div>Event form {eventId} {tableLabel} {existingReservation.id}<button onClick={() => { onSaved(); onClose(); }}>Save event booking</button></div>,
}));

import {PermissionAction} from '@/utils/permission';
import RestaurantFloorPage from '@modules/reservations/schedule/pages/RestaurantFloorPage';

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
            <Route path='/operations/reservations/floor/:floorId' element={<RestaurantFloorPage />} />
            <Route path='/operations/reservations/floor/:floorId/tables/:tableId/add' element={<RestaurantFloorPage />} />
            <Route path='/operations/reservations/floor/:floorId/tables/:tableId/details' element={<RestaurantFloorPage />} />
            <Route path='/operations/reservations/floor/:floorId/tables/:tableId/reservations/:reservationId/edit' element={<RestaurantFloorPage />} />
            <Route path='/operations/schedule' element={<div>Schedule destination</div>} />
        </Routes>
    </MemoryRouter></LocalizationProvider>);
}

describe('RestaurantFloorPage', () => {
    beforeEach(() => {
        mocks.dual = false;
        mocks.layout.mockClear();
        mocks.bookings = [];
        mocks.bookingsLoading = false;
        mocks.event = null;
        mocks.eventHolds = {bookings: [], planned: [], startsAt: null};
        mocks.can.mockReturnValue(true);
        mocks.canvas.mockClear();
        mocks.highlight.mockClear();
        mocks.update.mockReset();
        mocks.query.mockClear();
        // Most bookings below are on January 15; without a check-in a booking loses its table two hours after its time.
        vi.setSystemTime(Date.parse('2026-01-14T09:00:00Z'));
    });

    it.each([['floor-copy', 'Gala'], ['terrace-copy', 'nobody']])('offers event guests a table only on the floor of their event (%s)', (floorMapSnapshotId, name) => {
        mocks.event = {id: 'gala', name: 'Gala', floorMapSnapshotId};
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
        fireEvent.click(screen.getByRole('button', {name: 'Floor 1'}));
        expect(mocks.layout).toHaveBeenLastCalledWith(['table']);
        expect(screen.getByTestId('location')).toHaveTextContent('date=2026-01-15');
        fireEvent.click(screen.getByRole('button', {name: 'Floor 2'}));
        expect(mocks.layout).toHaveBeenLastCalledWith(['upper']);
        expect(screen.getByRole('link', {name: 'Open schedule'})).toHaveAttribute('href', expect.stringContaining('level=2'));
    });

    test('keeps header and navigation visible while the floor loads', () => {
        mocks.bookingsLoading = true;
        renderFloor();

        expect(screen.getByRole('progressbar', {name: 'Loading restaurant floor'})).toBeInTheDocument();
        expect(screen.getByText('Restaurant floor')).toBeInTheDocument();
        expect(screen.getByTestId('nav-selection')).toBeInTheDocument();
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

    test('shows header controls in order and returns to today', () => {
        renderFloor('/operations/reservations/floor/floor?date=2026-01-15');

        const today = screen.getByRole('button', {name: 'Today'});
        const schedule = screen.getByRole('link', {name: 'Open schedule'});
        const dateLabel = screen.getByText('Working date');
        expect(screen.getByTestId('nav-selection')).toHaveTextContent('none');
        expect(screen.getByRole('separator').compareDocumentPosition(today) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(today.compareDocumentPosition(dateLabel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(dateLabel.compareDocumentPosition(schedule) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        fireEvent.click(today);
        expect(screen.getByTestId('location')).toHaveTextContent('/operations/reservations/floor/floor');
        expect(screen.getByTestId('location')).not.toHaveTextContent('?date=');
        fireEvent.click(schedule);
        expect(screen.getByText('Schedule destination')).toBeInTheDocument();
    });

    test('navigates to the selected working date', () => {
        renderFloor('/operations/reservations/floor/floor?date=2026-01-15');

        fireEvent.click(screen.getByRole('button', {name: /choose date/i}));
        fireEvent.click(screen.getByRole('gridcell', {name: '16'}));

        expect(screen.getByTestId('location')).toHaveTextContent('?date=2026-01-16');
    });

    test('shifts working dates and reloads the matching day of reservations', () => {
        renderFloor('/operations/reservations/floor/floor?date=2026-01-31');
        fireEvent.click(screen.getByRole('button', {name: 'Next day'}));
        expect(screen.getByTestId('location')).toHaveTextContent('?date=2026-02-01');
        expect(mocks.query).toHaveBeenLastCalledWith('org', 'venue', '2026-02-01', '2026-02-01',
            {refetchInterval: 30_000, context: {kind: 'service'}});
        fireEvent.click(screen.getByRole('button', {name: 'Previous day'}));
        expect(screen.getByTestId('location')).toHaveTextContent('?date=2026-01-31');
        expect(mocks.query).toHaveBeenLastCalledWith('org', 'venue', '2026-01-31', '2026-01-31',
            {refetchInterval: 30_000, context: {kind: 'service'}});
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
            mocks.event = {id: 'event', name: 'Neon Night'};
            mocks.eventHolds = {bookings: [party], planned: [party], startsAt: Date.parse(`${today}T21:00:00Z`)};
        };

        beforeEach(() => {
            vi.setSystemTime(Date.parse(`${today}T20:00:00Z`));
        });

        test('leaves guests at their table until somebody frees it, and gives up a booking after two hours without them', () => {
            mocks.bookings = [service('12:00')];
            const {unmount} = renderFloor();
            expect(mocks.canvas).toHaveBeenLastCalledWith({table: 'occupied'});
            unmount();

            mocks.bookings = [service('18:01', {status: 'confirmed'})];
            const second = renderFloor();
            expect(mocks.canvas).toHaveBeenLastCalledWith({table: 'reserved'});
            second.unmount();

            mocks.bookings = [service('18:00', {status: 'confirmed'})];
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
            fireEvent.click(screen.getByRole('button', {name: 'Edit reservation'}));

            expect(screen.getByText(/Event form event Table 1 party/)).toBeInTheDocument();
            expect(screen.queryByText('Reservation Details')).not.toBeInTheDocument();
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
        });
    });

    test('does not show table details while bookings are loading', () => {
        mocks.bookingsLoading = true;
        renderFloor('/operations/reservations/floor/floor/tables/table/details?date=2026-01-15');
        expect(screen.getByRole('progressbar', {name: 'Loading restaurant floor'})).toBeInTheDocument();
        expect(screen.queryByText('No active reservations for this service date.')).not.toBeInTheDocument();
    });

    test('uses the shared-style table details shell and outlined close action when no booking exists', () => {
        renderFloor('/operations/reservations/floor/floor/tables/table/details?date=2026-01-15&highlight=table');

        expect(screen.getByText('Table Table 1')).toBeInTheDocument();
        expect(screen.getByText('No active reservations for this service date.')).toBeInTheDocument();
        expect(screen.getAllByRole('button', {name: 'Close'})).toHaveLength(2);
        expect(screen.getAllByRole('button', {name: 'Close'}).some((button) => button.classList.contains('MuiButton-outlined'))).toBe(true);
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
        fireEvent.click(screen.getByLabelText('Edit reservation'));
        expect(screen.getByText('Booking for table')).toBeTruthy();
    });

    test('lists every booking of a table and acts on the chosen one', () => {
        const booking = {bookingType: 'service', tableId: 'table', guestId: 'guest', serviceDate: '2026-01-15', guestsCount: 2};
        mocks.bookings = [
            {...booking, id: 'seated', status: 'checked_in', startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z'},
            {...booking, id: 'later', status: 'confirmed', startsAt: '2026-01-15T18:00:00Z', endsAt: '2026-01-15T19:00:00Z'},
        ];
        renderFloor('/operations/reservations/floor/floor/tables/table/details?date=2026-01-15');

        expect(screen.getByText('Checked In')).toBeInTheDocument();
        expect(screen.getByText('Reserved')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Check in'}));
        expect(mocks.update).toHaveBeenCalledWith({reservationId: 'later', data: {status: 'checked_in'}});

        fireEvent.click(screen.getAllByRole('button', {name: 'Edit'})[1]);
        expect(screen.getByTestId('location')).toHaveTextContent('/tables/table/reservations/later/edit');
    });

    test('does not open a create form for a read-only operator', () => {
        mocks.can.mockReturnValue(false);
        renderFloor();
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.queryByText('Add reservation')).toBeNull();
        expect(screen.queryByText('Booking for table')).toBeNull();
    });

    test('returns an available table to the schedule draft in assignment mode', () => {
        renderFloor({pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-15', state: {
            restaurantAssignment: {floorId: 'floor', venueId: 'venue', organizationId: 'org',
                startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z',
                draft: {date: '2026-01-15', count: '2', status: 'confirmed', notes: 'Window'}},
        }});
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Schedule destination')).toBeInTheDocument();
        expect(screen.getByTestId('location-state')).toHaveTextContent('"tableId":"table"');
        expect(screen.getByTestId('location-state')).toHaveTextContent('"notes":"Window"');
    });

    test('stays on the floor without pulsing after a successful assignment', async () => {
        mocks.bookings = [{id: 'booking', bookingType: 'service', organizationId: 'org', venueId: 'venue', tableId: null,
            guestId: 'guest', serviceDate: '2026-01-15', status: 'waiting', guestsCount: 2,
            startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z'}];
        mocks.update.mockRejectedValueOnce(new Error('Table already reserved')).mockResolvedValueOnce(undefined);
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
        await waitFor(() => expect(screen.getByRole('button', {name: 'Today'})).toBeEnabled());
    });

    test.each([['confirmed', 'reserved'], ['checked_in', 'occupied']])(
        'blocks an existing assignment to a %s table only while the times overlap', (status, tableStatus) => {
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
        unmount();

        mocks.bookings = mocks.bookings.map((item) => item.id === 'later' ? {...item, startsAt: '2026-01-15T12:30:00Z'} : item);
        renderFloor(entry);
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Table has a different reservation assigned.')).toBeInTheDocument();
        expect(screen.queryByText('Assign Table')).not.toBeInTheDocument();
        expect(mocks.update).not.toHaveBeenCalled();
    });

    test('highlights only the requested table while preserving its reservation status in view mode', () => {
        mocks.bookings = [{id: 'booking', bookingType: 'service', tableId: 'table', guestId: 'guest',
            serviceDate: '2026-01-15', status: 'confirmed', guestsCount: 2, startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z'}];
        renderFloor('/operations/reservations/floor/floor?date=2026-01-15&highlight=table');
        expect(mocks.highlight).toHaveBeenLastCalledWith('table', false);
        expect(mocks.canvas).toHaveBeenLastCalledWith({table: 'reserved'});
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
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

    test('does not confirm an existing assignment without update access or for a conflicting table', () => {
        mocks.bookings = [{id: 'booking', bookingType: 'service', organizationId: 'org', venueId: 'venue', tableId: null,
            serviceDate: '2026-01-15', status: 'waiting', guestsCount: 2,
            startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z'},
        {id: 'other', bookingType: 'service', tableId: 'table', serviceDate: '2026-01-15', status: 'confirmed',
            startsAt: '2026-01-15T12:30:00Z', endsAt: '2026-01-15T13:30:00Z'}];
        const state = {restaurantExistingAssignment: {floorId: 'floor', venueId: 'venue', organizationId: 'org',
            reservationId: 'booking', originalTableId: null, date: '2026-01-15'}};
        const view = renderFloor({pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-15', state});
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Table has a different reservation assigned.')).toBeInTheDocument();
        view.unmount();
        mocks.can.mockReturnValue(false);
        renderFloor({pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-15', state});
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('You do not have permission to assign this reservation.')).toBeInTheDocument();
        expect(screen.queryByText('Assign Table')).not.toBeInTheDocument();
        expect(mocks.update).not.toHaveBeenCalled();
    });

    test.each([['confirmed', 'reserved'], ['checked_in', 'occupied']])('shows a notice for a %s table and preserves the assignment draft', (status, tableStatus) => {
        mocks.bookings = [{id: 'other', bookingType: 'service', tableId: 'table', status, serviceDate: '2026-01-15',
            startsAt: '2026-01-15T12:30:00Z', endsAt: '2026-01-15T13:30:00Z'}];
        renderFloor({pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-15', state: {
            restaurantAssignment: {floorId: 'floor', venueId: 'venue', organizationId: 'org',
                startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z',
                draft: {date: '2026-01-15', count: '2', status: 'confirmed'}},
        }});
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Table has a different reservation assigned.')).toBeInTheDocument();
        expect(mocks.canvas).toHaveBeenLastCalledWith({table: tableStatus});
        expect(screen.queryByText('Schedule destination')).not.toBeInTheDocument();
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

    test('restores the draft with Back', () => {
        renderFloor({pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-15', state: {
            restaurantAssignment: {floorId: 'floor', venueId: 'venue', organizationId: 'org',
                startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z',
                draft: {date: '2026-01-15', count: '2', status: 'confirmed', notes: 'Window'}},
        }});
        expect(screen.queryByRole('button', {name: 'Today'})).not.toBeInTheDocument();
        expect(screen.queryByText('Working date')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Previous day'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Next day'})).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Back'}));
        expect(screen.getByText('Schedule destination')).toBeInTheDocument();
        expect(screen.getByTestId('location-state')).toHaveTextContent('"notes":"Window"');
    });

    test.each(['draft', 'existing'])('restores a %s assignment from another date without exposing date controls', (mode) => {
        const state = mode === 'draft' ? {restaurantAssignment: {floorId: 'floor', venueId: 'venue', organizationId: 'org',
            startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z',
            draft: {date: '2026-01-15', count: '2', notes: 'Window'}}} : {restaurantExistingAssignment: {
            floorId: 'floor', venueId: 'venue', organizationId: 'org', reservationId: 'booking', originalTableId: null, date: '2026-01-15'}};
        mocks.bookings = [{id: 'booking', bookingType: 'service', organizationId: 'org', venueId: 'venue', tableId: null,
            serviceDate: '2026-01-15', status: 'waiting', guestsCount: 2, startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z'}];
        renderFloor({pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-16', state});
        expect(screen.getByTestId('location')).toHaveTextContent('?date=2026-01-16');
        expect(screen.getByTestId('location-state')).toHaveTextContent('2026-01-15');
        expect(screen.queryByRole('button', {name: 'Today'})).not.toBeInTheDocument();
        expect(screen.queryByText('Working date')).not.toBeInTheDocument();
        expect(screen.getByText('Return to the reservation date to assign a table.')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.queryByText('Assign Table')).not.toBeInTheDocument();
        expect(screen.queryByText('Schedule destination')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Return to reservation date'}));
        expect(screen.getByTestId('location')).toHaveTextContent('?date=2026-01-15');
        fireEvent.click(screen.getByText('Select table'));
        if (mode === 'existing') expect(screen.getByText('Assign Table')).toBeInTheDocument();
        else expect(screen.getByText('Schedule destination')).toBeInTheDocument();
    });

    test('browser Back returns to the saved schedule draft', () => {
        renderFloor({pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-15', state: {
            restaurantAssignment: {floorId: 'floor', venueId: 'venue', organizationId: 'org',
                startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z', draft: {date: '2026-01-15', count: '2'}},
        }}, {pathname: '/operations/schedule', state: {restaurantEditor: {draft: {notes: 'Window'}}}});
        fireEvent.click(screen.getByRole('button', {name: 'Browser back'}));
        expect(screen.getByText('Schedule destination')).toBeInTheDocument();
        expect(screen.getByTestId('location-state')).toHaveTextContent('"notes":"Window"');
    });

    test('confirms a waiting draft when a table is selected', () => {
        renderFloor({pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-15', state: {
            restaurantAssignment: {floorId: 'floor', venueId: 'venue', organizationId: 'org',
                startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z',
                draft: {date: '2026-01-15', count: '2', status: 'waiting'}},
        }});
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByTestId('location-state')).toHaveTextContent('"status":"confirmed"');
        expect(screen.getByTestId('location-state')).toHaveTextContent('"tableId":"table"');
    });

    test('blocks a draft on a table whose booking overlaps it', () => {
        mocks.bookings = [{id: 'other', bookingType: 'service', tableId: 'table', status: 'confirmed', serviceDate: '2026-01-15',
            startsAt: '2026-01-15T11:00:00Z', endsAt: '2026-01-15T12:30:00Z'}];
        renderFloor({pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-15', state: {
            restaurantAssignment: {floorId: 'floor', venueId: 'venue', organizationId: 'org',
                startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z',
                draft: {date: '2026-01-15', count: '2', status: 'confirmed'}},
        }});
        expect(mocks.canvas).toHaveBeenLastCalledWith({table: 'reserved'});
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Table has a different reservation assigned.')).toBeInTheDocument();
    });

    test('checks assignment permission and capacity before returning', () => {
        mocks.can.mockReturnValue(false);
        const entry = {pathname: '/operations/reservations/floor/floor', search: '?date=2026-01-15', state: {
            restaurantAssignment: {floorId: 'floor', venueId: 'venue', organizationId: 'org',
                startsAt: '2026-01-15T12:00:00Z', endsAt: '2026-01-15T13:00:00Z',
                draft: {date: '2026-01-15', count: '5', status: 'confirmed'}},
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
