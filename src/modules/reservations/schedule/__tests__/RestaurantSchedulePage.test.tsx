import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {MemoryRouter, Route, Routes, useLocation, useNavigate} from 'react-router-dom';
import {beforeEach, describe, expect, it, vi} from 'vitest';

import RestaurantSchedulePage from '@modules/reservations/schedule/pages/RestaurantSchedulePage';
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';

const mocks = vi.hoisted(() => ({schedule: vi.fn(), update: vi.fn(), updateEvent: vi.fn(), venue: vi.fn(), tables: vi.fn(), guests: vi.fn(), events: vi.fn(), eventFloor: vi.fn(), dayToDay: vi.fn(), floor: vi.fn()}));
vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => ({id: 'v', organizationId: 'o', ownerId: 'owner', dayToDayBusiness: mocks.dayToDay()})}));
vi.mock('@/hooks/venues.hooks', () => ({useVenue: () => mocks.venue()}));
vi.mock('@/hooks/floorMaps.hooks', () => ({useActiveFloorMap: () => mocks.floor(), useFloorMap: () => mocks.floor()}));
vi.mock('@/hooks/tables.hooks', () => ({useTablesByFloorMap: (_venue: string, floor: string | null) => ({data: mocks.tables(floor)})}));
vi.mock('@/hooks/events.hooks', () => ({useEventsByVenue: () => mocks.events()}));
vi.mock('@/hooks/eventFloorMaps.hooks', () => ({useEventFloorMap: () => mocks.eventFloor()}));
vi.mock('@/hooks/guests.hooks', () => ({useGuestsByOrganization: () => ({data: mocks.guests()})}));
vi.mock('@/hooks/users.hooks', () => ({useUser: () => ({}), useUsersByOrganization: () => ({data: []})}));
vi.mock('@/hooks/reservations.hooks', () => ({
    useScheduleReservations: (...args: unknown[]) => mocks.schedule(...args), useUpdateServiceReservation: () => ({mutateAsync: mocks.update}),
    useUpdateReservation: () => ({mutateAsync: mocks.updateEvent}),
}));
vi.mock('@modules/floorEditor/components/ReservationFormDialog', () => ({
    default: ({eventId, initialDate, onClose, onSaved}: {eventId: string; initialDate: string; onClose: () => void; onSaved: () => void}) => (
        <div role='dialog' aria-label='Event reservation form'>Event {eventId} on {initialDate}
            <button onClick={onClose}>Cancel event form</button><button onClick={() => { onSaved(); onClose(); }}>Save event form</button>
        </div>
    ),
}));
vi.mock('@/hooks/permissions.hooks', () => ({usePermissionGate: () => ({isReady: true, can: () => true, hasCapability: () => true})}));
vi.mock('@redux/hooks', () => ({useAppSelector: () => ({uid: 'u'})}));
vi.mock('@modules/reservations/schedule/components/ScheduleToolbar', () => ({
    default: ({onView, onCreate, onFilters, onShift, levels}: {levels?: {onChange: (level: number) => void}; onView: (view: string) => void; onCreate: () => void; onShift: (direction: number) => void; onFilters: (filters: {status: string}) => void}) => (
        <>{levels && <button onClick={() => levels.onChange(2)}>Floor 2</button>}<button onClick={() => onView('week')}>Week</button><button onClick={onCreate}>New</button>
            <button onClick={() => onShift(-1)}>Previous date</button><button onClick={() => onShift(1)}>Next date</button>
            <button onClick={() => onFilters({status: 'free'})}>Free filter</button>
            <button onClick={() => onFilters({status: 'reserved'})}>Reserved filter</button>
            <button onClick={() => onFilters({status: 'occupied'})}>Occupied filter</button></>
    ),
}));
vi.mock('@modules/reservations/schedule/components/ScheduleGrid', () => ({
    default: ({onMove, onEdit, tables, bookings, matchedIds}: {onMove: (move: {id: string; tableId: string; startsAt: number; endsAt: number}) => void; onEdit: (id: string) => void;
        tables: {id: string}[]; bookings: {id: string}[]; matchedIds: ReadonlySet<string>}) => (
        <><button onClick={() => onMove({id: 'b', tableId: 't', startsAt: 0, endsAt: 60_000})}>Move</button>
            <button onClick={() => onMove({id: 'b', tableId: 't2', startsAt: Date.parse('2026-06-10T18:30:00Z'), endsAt: Date.parse('2026-06-10T19:00:00Z'), arrivalOnly: true})}>Move event</button>
            <button onClick={() => onEdit('booking')}>Open booking</button>
            <output data-testid='grid-tables'>{tables.map((table) => table.id).join(',')}</output>
            <output data-testid='grid-bookings'>{bookings.map((booking) => booking.id).join(',')}</output>
            <output data-testid='grid-matches'>{[...matchedIds].join(',')}</output></>
    ),
}));
vi.mock('@modules/reservations/schedule/components/ScheduleReservationEditor', () => ({
    default: ({onSaved}: {onSaved: () => void}) => (
        <div>Editor open
            <button onClick={onSaved}>Save editor</button>
        </div>
    ),
}));

function FloorDestination() {
    const location = useLocation();
    const navigate = useNavigate();

    return <><div>Floor destination</div><output data-testid='floor-state'>{JSON.stringify(location.state)}</output>
        <output data-testid='floor-url'>{location.pathname}{location.search}</output>
        <button onClick={() => navigate(-1)}>Browser back</button></>;
}

function ScheduleWithDrawerState() {
    const {isDrawerOpen} = useDrawer();
    const location = useLocation();

    return <><RestaurantSchedulePage /><output data-testid='drawer-state'>{String(isDrawerOpen)}</output>
        <output data-testid='schedule-location'>{location.pathname}</output></>;
}

function ScheduleTestApp() {
    return <MemoryRouter><DrawerContextProvider><ScheduleWithDrawerState /></DrawerContextProvider></MemoryRouter>;
}

describe('RestaurantSchedulePage', () => {
    beforeEach(() => {
        mocks.venue.mockReturnValue({data: {id: 'v', name: 'Venue', active: true, timeZone: 'UTC'}});
        mocks.schedule.mockReturnValue({data: []});
        mocks.tables.mockReturnValue([{id: 't', label: 'T1', capacity: 4}]);
        mocks.events.mockReturnValue({data: []});
        mocks.dayToDay.mockReturnValue(true);
        mocks.floor.mockReturnValue({data: {id: 'f'}});
        mocks.eventFloor.mockReturnValue({data: null});
        mocks.guests.mockReturnValue([]);
        mocks.update.mockReset();
        mocks.updateEvent.mockReset();
    });

    it('switches floor columns without treating reservations on the other level as unassigned', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.floor.mockReturnValue({data: {id: 'f', secondLevel: {canvasWidth: 800, canvasHeight: 600}}});
            mocks.tables.mockReturnValue([{id: 'lower', label: 'T1', capacity: 4}, {id: 'upper', label: 'T2', capacity: 4, level: 2}]);
            mocks.schedule.mockReturnValue({data: [{id: 'b', bookingType: 'service', serviceDate: '2026-06-10',
                startsAt: '2026-06-10T12:00:00Z', tableId: 'upper', guestId: 'g', guestsCount: 2, status: 'checked_in'}]});
            render(<ScheduleTestApp />);
            expect(screen.getByTestId('grid-tables').textContent).toBe('lower');
            expect(screen.queryByText('Assign reservations')).not.toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Floor 2'}));
            expect(screen.getByTestId('grid-tables').textContent).toBe('upper');
            expect(screen.getByTestId('grid-bookings').textContent).toBe('b');
            expect(screen.getByRole('link', {name: /View Floor Plan/})).toHaveAttribute('href', expect.stringContaining('level=2'));
            fireEvent.click(screen.getByText('Week'));
            expect(screen.getByRole('button', {name: /Open 2026-06-10, 1 reservations/})).toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    it('points a guest search to matches on the other floor and keeps the search when switching', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.floor.mockReturnValue({data: {id: 'f', secondLevel: {canvasWidth: 800, canvasHeight: 600}}});
            mocks.tables.mockReturnValue([{id: 'lower', label: 'T1', capacity: 4}, {id: 'upper', label: 'T2', capacity: 4, level: 2}]);
            mocks.guests.mockReturnValue([{id: 'g', firstName: 'Alex', lastName: 'Lee'}]);
            mocks.schedule.mockReturnValue({data: [{id: 'b', bookingType: 'service', serviceDate: '2026-06-10',
                startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z', tableId: 'upper', guestId: 'g', guestsCount: 2, status: 'confirmed'}]});
            render(<ScheduleTestApp />);
            fireEvent.click(screen.getByRole('button', {name: 'Search reservations'}));
            fireEvent.change(screen.getByRole('textbox', {name: 'Search guest name'}), {target: {value: 'alex'}});
            expect(screen.getByText('1 match on Floor 2')).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Show floor 2'}));
            expect(screen.getByTestId('grid-tables').textContent).toBe('upper');
            expect(screen.getByRole('textbox', {name: 'Search guest name'})).toHaveValue('alex');
            expect(screen.queryByText(/match on Floor/)).not.toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    it('names the table of an open reservation on the other floor', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.floor.mockReturnValue({data: {id: 'f', secondLevel: {canvasWidth: 800, canvasHeight: 600}}});
            mocks.tables.mockReturnValue([{id: 'lower', label: 'T1', capacity: 4}, {id: 'upper', label: 'Balcony 7', capacity: 4, level: 2}]);
            mocks.schedule.mockReturnValue({data: [{id: 'booking', bookingType: 'service', serviceDate: '2026-06-10',
                startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z', tableId: 'upper', guestId: 'g', guestsCount: 2, status: 'confirmed'}]});
            render(<ScheduleTestApp />);
            fireEvent.click(screen.getByRole('button', {name: 'Open booking'}));
            expect(screen.getByText(/Balcony 7/)).toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    it('never carries checked-in bookings or table status across work dates', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.schedule.mockReturnValue({data: ['2026-06-09', '2026-06-11'].map((serviceDate) => ({
                id: serviceDate, bookingType: 'service', serviceDate, startsAt: `${serviceDate}T12:00:00Z`,
                tableId: 't', guestId: 'g', guestsCount: 2, status: 'checked_in',
            }))});
            render(<ScheduleTestApp />);
            expect(screen.getByTestId('grid-bookings').textContent).toBe('');
            expect(screen.queryByText(/Tables still occupied from another work date/)).not.toBeInTheDocument();
            fireEvent.click(screen.getByText('Free filter'));
            expect(screen.getByTestId('grid-tables').textContent).toBe('t');
            fireEvent.click(screen.getByText('Next date'));
            expect(screen.queryByTestId('grid-tables')).not.toBeInTheDocument();
            fireEvent.click(screen.getByText('Occupied filter'));
            expect(screen.getByTestId('grid-bookings').textContent).toBe('2026-06-11');
            fireEvent.click(screen.getByText('Previous date'));
            expect(screen.queryByTestId('grid-bookings')).not.toBeInTheDocument();
            fireEvent.click(screen.getByText('Previous date'));
            expect(screen.getByTestId('grid-bookings').textContent).toBe('2026-06-09');
            expect(mocks.update).not.toHaveBeenCalled();
        } finally {
            clock.mockRestore();
        }
    });

    it('switches between only active-event and only restaurant bookings without transferring records', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.events.mockReturnValue({data: [{id: 'event', isActive: true, status: 'confirmed', floorMapSnapshotId: 'snapshot'}]});
            mocks.eventFloor.mockReturnValue({data: {originalFloorMapId: 'event-floor'}});
            mocks.tables.mockImplementation((floor: string) => floor === 'event-floor' ? [{id: 'event-table', label: 'T9', capacity: 4}] : [{id: 't', label: 'T1', capacity: 4}]);
            const records = [{id: 'event-booking', bookingType: 'event', eventId: 'event', date: '2026-06-10', time: '12:00',
                tableId: 'event-table', guestId: 'g', guestsCount: 2, status: 'confirmed'},
            {id: 'other-event', bookingType: 'event', eventId: 'other', date: '2026-06-10', time: '12:00',
                tableId: 'event-table', guestId: 'g', guestsCount: 2, status: 'confirmed'},
            {id: 'service-booking', bookingType: 'service', serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z',
                tableId: 't', guestId: 'g', guestsCount: 2, status: 'confirmed'}];
            mocks.schedule.mockReturnValue({data: records});
            const app = render(<ScheduleTestApp />);
            expect(screen.getByTestId('grid-tables')).toHaveTextContent('event-table');
            expect(screen.getByTestId('grid-bookings').textContent).toBe('event-booking');
            expect(mocks.schedule).toHaveBeenLastCalledWith('o', 'v', '2026-06-10', '2026-06-10',
                expect.objectContaining({context: {kind: 'event', eventId: 'event'}}));
            expect(screen.queryByText('Event reservations without a visible table or arrival time')).not.toBeInTheDocument();
            mocks.events.mockReturnValue({data: []});
            app.rerender(<ScheduleTestApp />);
            expect(screen.getByTestId('grid-tables').textContent).toBe('t');
            expect(screen.getByTestId('grid-bookings').textContent).toBe('service-booking');
            expect(mocks.schedule).toHaveBeenLastCalledWith('o', 'v', '2026-06-10', '2026-06-10',
                expect.objectContaining({context: {kind: 'service'}}));
            expect(mocks.update).not.toHaveBeenCalled();
        } finally {
            clock.mockRestore();
            mocks.tables.mockReset();
        }
    });

    it('opens the event form in place and preserves the existing event floor link', () => {
        mocks.dayToDay.mockReturnValue(false);
        mocks.events.mockReturnValue({data: [{id: 'event', isActive: true, status: 'confirmed', floorMapSnapshotId: 'snapshot'}]});
        mocks.eventFloor.mockReturnValue({data: {originalFloorMapId: 'original-floor'}});
        render(<ScheduleTestApp />);

        expect(screen.getByRole('link', {name: /View Floor Plan/})).toHaveAttribute('href', '/operations/events/event/floors/snapshot');
        fireEvent.click(screen.getByText('New'));
        expect(screen.getByRole('dialog', {name: 'Event reservation form'})).toHaveTextContent('Event event');
        expect(screen.getByTestId('schedule-location')).toHaveTextContent('/');
        fireEvent.click(screen.getByText('Save event form'));
        expect(screen.getByText('Reservation created.')).toBeInTheDocument();
        expect(screen.queryByRole('dialog', {name: 'Event reservation form'})).not.toBeInTheDocument();
    });

    it('persists event drags as local date, time and table and displays transaction conflicts', async () => {
        mocks.dayToDay.mockReturnValue(false);
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.events.mockReturnValue({data: [{id: 'event', isActive: true, status: 'confirmed', floorMapSnapshotId: 'snapshot'}]});
            mocks.eventFloor.mockReturnValue({data: {originalFloorMapId: 'original-floor'}});
            mocks.tables.mockReturnValue([{id: 't', label: 'T1', capacity: 4}, {id: 't2', label: 'T2', capacity: 4}]);
            mocks.schedule.mockReturnValue({data: [{id: 'b', bookingType: 'event', eventId: 'event', date: '2026-06-10', time: '12:00',
                tableId: 't', guestId: 'g', guestsCount: 2, status: 'confirmed'}]});
            mocks.updateEvent.mockResolvedValue(undefined);
            render(<ScheduleTestApp />);
            fireEvent.click(screen.getByText('Move event'));
            await waitFor(() => expect(mocks.updateEvent).toHaveBeenCalledWith({reservationId: 'b',
                data: {tableId: 't2', date: '2026-06-10', time: '18:30'}}));
            expect(mocks.update).not.toHaveBeenCalled();
            mocks.updateEvent.mockRejectedValueOnce(new Error('This table is already reserved during that time.'));
            fireEvent.click(screen.getByText('Move event'));
            expect(await screen.findByText('This table is already reserved during that time.')).toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    it('opens the editor and changes calendar views', () => {
        render(<ScheduleTestApp />);
        expect(screen.getByText('Reservation Schedule')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Go back'})).toBeInTheDocument();
        fireEvent.click(screen.getByText('New'));
        expect(screen.getByText('Editor open')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Week'));
        expect(screen.getAllByRole('button', {name: /Open \d{4}-\d{2}-\d{2}/})).toHaveLength(7);
    });

    it('shows a shared success banner after saving and dismisses it after five seconds', () => {
        vi.useFakeTimers();
        try {
            render(<ScheduleTestApp />);
            fireEvent.click(screen.getByText('New'));
            fireEvent.click(screen.getByText('Save editor'));
            expect(screen.getByText('Reservation created.')).toBeInTheDocument();
            act(() => vi.advanceTimersByTime(5000));
            expect(screen.queryByText('Reservation created.')).not.toBeInTheDocument();
        } finally {
            vi.useRealTimers();
        }
    });

    it('filters tables and bookings by Free, Reserved and Occupied', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.tables.mockReturnValue(['free', 'reserved', 'occupied'].map((id) => ({id, label: id, capacity: 4})));
            const base = {bookingType: 'service', organizationId: 'o', venueId: 'v', serviceDate: '2026-06-10',
                startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z', guestId: 'g', guestsCount: 2};
            mocks.schedule.mockReturnValue({data: [{...base, id: 'r', tableId: 'reserved', status: 'pending'},
                {...base, id: 'o', tableId: 'occupied', status: 'checked_in'}]});
            render(<ScheduleTestApp />);
            for (const [status, bookings] of [['Free', ''], ['Reserved', 'r'], ['Occupied', 'o']]) {
                fireEvent.click(screen.getByRole('button', {name: `${status} filter`}));
                expect(screen.getByTestId('grid-tables')).toHaveTextContent(status.toLowerCase());
                expect(screen.getByTestId('grid-bookings').textContent).toBe(bookings);
            }
        } finally {
            clock.mockRestore();
        }
    });

    it('highlights all guest matches without hiding bookings and lists assignments regardless of filters', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.guests.mockReturnValue([{id: 'g', firstName: 'Alex', lastName: 'Lee'}, {id: 'h', firstName: 'Sam', lastName: 'Lee'}]);
            const base = {bookingType: 'service', organizationId: 'o', venueId: 'v', serviceDate: '2026-06-10',
                startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z', guestsCount: 2, status: 'confirmed'};
            mocks.schedule.mockReturnValue({data: [{...base, id: 'a', guestId: 'g', tableId: 't'},
                {...base, id: 'b', guestId: 'g', tableId: null}, {...base, id: 'c', guestId: 'h', tableId: 'other-floor'}]});
            render(<ScheduleTestApp />);
            fireEvent.click(screen.getByRole('button', {name: 'Search reservations'}));
            fireEvent.change(screen.getByRole('textbox', {name: 'Search guest name'}), {target: {value: 'alex'}});
            expect(screen.getByTestId('grid-bookings')).toHaveTextContent('a');
            expect(screen.getByTestId('grid-matches')).toHaveTextContent('a,b');
            expect(screen.getByText(/2 matching reservations/)).toHaveAttribute('role', 'status');
            fireEvent.click(screen.getByRole('button', {name: 'Occupied filter'}));
            fireEvent.click(screen.getByRole('button', {name: 'Assign reservations'}));
            const search = screen.getByRole('textbox', {name: 'Search reservations'});
            fireEvent.change(search, {target: {value: 'Sam'}});
            expect(screen.getByRole('button', {name: /Sam Lee/})).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: /Sam Lee/}));
            expect(screen.getByText('Reservation Details')).toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    it('opens search beside the date and clears or closes it without changing the schedule', () => {
        render(<ScheduleTestApp />);
        const open = screen.getByRole('button', {name: 'Search reservations'});

        fireEvent.click(open);
        const search = screen.getByRole('textbox', {name: 'Search guest name'});

        const panel = document.getElementById('scheduler-guest-search');

        expect(panel?.parentElement).toBe(open.parentElement);
        expect(panel).toHaveAttribute('aria-hidden', 'false');
        expect(window.getComputedStyle(panel!).paddingTop).toBe('12px');
        expect(window.getComputedStyle(panel!).paddingBottom).toBe('12px');
        expect(search).toHaveFocus();
        fireEvent.change(search, {target: {value: 'Alex'}});
        fireEvent.click(screen.getByRole('button', {name: 'Clear guest search'}));
        expect(search).toHaveValue('');
        fireEvent.change(search, {target: {value: 'Sam'}});
        fireEvent.keyDown(search, {key: 'Escape'});
        expect(screen.queryByRole('textbox', {name: 'Search guest name'})).not.toBeInTheDocument();
        expect(panel).toHaveAttribute('aria-hidden', 'true');
        expect(panel).toHaveAttribute('inert');
        expect(screen.getByRole('button', {name: 'Search reservations'})).toHaveFocus();
        fireEvent.click(screen.getByRole('button', {name: 'Search reservations'}));
        expect(screen.getByRole('textbox', {name: 'Search guest name'})).toHaveValue('');
        fireEvent.click(screen.getByRole('button', {name: 'Close guest search'}));
        expect(screen.queryByRole('textbox', {name: 'Search guest name'})).not.toBeInTheDocument();
    });

    it('closes search on outside click without taking focus from the clicked control', () => {
        render(<ScheduleTestApp />);
        fireEvent.click(screen.getByRole('button', {name: 'Search reservations'}));
        const search = screen.getByRole('textbox', {name: 'Search guest name'});

        fireEvent.change(search, {target: {value: 'Alex'}});
        fireEvent.click(search);
        expect(search).toHaveValue('Alex');
        fireEvent.click(screen.getByRole('button', {name: 'Clear guest search'}));
        expect(search).toHaveValue('');
        const outside = screen.getByRole('button', {name: 'Week'});

        outside.focus();
        fireEvent.click(outside);
        expect(screen.queryByRole('textbox', {name: 'Search guest name'})).not.toBeInTheDocument();
        expect(outside).toHaveFocus();
        fireEvent.click(screen.getByRole('button', {name: 'Search reservations'}));
        expect(screen.getByRole('textbox', {name: 'Search guest name'})).toHaveValue('');
    });

    it('opens details for an unassigned booking and routes its table action to the restaurant floor', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.schedule.mockReturnValue({data: [{id: 'booking', bookingType: 'service', organizationId: 'o', venueId: 'v',
                serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z',
                guestId: 'guest', tableId: null, guestsCount: 2, status: 'waiting', createdAt: '2026-06-01T10:00:00Z'}]});
            render(<MemoryRouter initialEntries={['/operations/schedule']}><DrawerContextProvider>
                <Routes><Route path='/operations/schedule' element={<RestaurantSchedulePage />} />
                    <Route path='/operations/reservations/floor/:floorId' element={<FloorDestination />} /></Routes>
            </DrawerContextProvider></MemoryRouter>);
            expect(screen.getByRole('button', {name: 'Assign reservations'})).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Assign reservations'}));
            fireEvent.change(screen.getByRole('textbox', {name: 'Search reservations'}), {target: {value: 'Guest'}});
            fireEvent.click(screen.getByRole('button', {name: /Guest.*2 guests/}));
            expect(screen.getByText('Reservation Details')).toBeInTheDocument();
            expect(screen.getByText('Reserved')).toBeInTheDocument();
            expect(screen.queryByRole('button', {name: 'Check'})).not.toBeInTheDocument();
            expect(screen.queryByText('Assign a table before checking in.')).not.toBeInTheDocument();
            expect(screen.queryByText('Editor open')).not.toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Assign table'}));
            expect(screen.getByText('Floor destination')).toBeInTheDocument();
            expect(screen.getByTestId('floor-state')).toHaveTextContent('"reservationId":"booking"');
            expect(screen.getByTestId('floor-state')).toHaveTextContent('"originalTableId":null');
        } finally {
            clock.mockRestore();
        }
    });

    it('does not show released service bookings in the schedule or assignment section', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.schedule.mockReturnValue({data: [{id: 'released', bookingType: 'service', organizationId: 'o', venueId: 'v',
                serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z',
                guestId: 'guest', tableId: null, guestsCount: 2, status: 'completed'}]});
            render(<MemoryRouter><DrawerContextProvider><RestaurantSchedulePage /></DrawerContextProvider></MemoryRouter>);
            expect(screen.queryByRole('button', {name: 'Assign reservations'})).not.toBeInTheDocument();
            expect(screen.queryByRole('button', {name: /Guest · 2 guests/})).not.toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    it('views an assigned table on the active floor from booking details', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.schedule.mockReturnValue({data: [{id: 'booking', bookingType: 'service', organizationId: 'o', venueId: 'v',
                serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z',
                guestId: 'guest', tableId: 't', guestsCount: 2, status: 'confirmed', createdAt: '2026-06-01T10:00:00Z'}]});
            render(<MemoryRouter initialEntries={['/operations/schedule']}><DrawerContextProvider>
                <Routes><Route path='/operations/schedule' element={<RestaurantSchedulePage />} />
                    <Route path='/operations/reservations/floor/:floorId' element={<FloorDestination />} /></Routes>
            </DrawerContextProvider></MemoryRouter>);
            fireEvent.click(screen.getByText('Open booking'));
            expect(screen.getByText('Reservation Details')).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'View table on floor'}));
            expect(screen.getByText('Floor destination')).toBeInTheDocument();
            expect(screen.getByTestId('floor-state')).toHaveTextContent('"fromRestaurantSchedule":true');
            expect(screen.getByTestId('floor-url')).toHaveTextContent('/operations/reservations/floor/f?date=2026-06-10&highlight=t');
        } finally {
            clock.mockRestore();
        }
    });

    it('offers unassigned active-event bookings in the picker and opens the event assignment flow', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.events.mockReturnValue({data: [{id: 'event', isActive: true, status: 'confirmed', floorMapSnapshotId: 'snapshot'}]});
            mocks.schedule.mockReturnValue({data: [
                {id: 'waiting-event', bookingType: 'event', eventId: 'event', organizationId: 'o', venueId: 'v',
                    date: '2026-06-10', time: '12:30', guestId: 'guest', tableId: null, guestsCount: 2, status: 'waiting'},
                {id: 'other-event', bookingType: 'event', eventId: 'other', date: '2026-06-10',
                    time: '13:00', guestId: 'other', tableId: null, guestsCount: 4, status: 'waiting'},
            ]});
            render(<MemoryRouter initialEntries={['/operations/schedule']}><DrawerContextProvider>
                <Routes><Route path='/operations/schedule' element={<RestaurantSchedulePage />} />
                    <Route path='/operations/reservations/assign/:id' element={<FloorDestination />} /></Routes>
            </DrawerContextProvider></MemoryRouter>);
            expect(screen.queryByText(/Event reservations without a visible table or arrival time/)).not.toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Assign reservations'}));
            expect(screen.getAllByRole('button', {name: /2 guests/})).toHaveLength(1);
            expect(screen.queryByRole('button', {name: /4 guests/})).not.toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: /2 guests/}));
            expect(screen.getByText('Reservation Details')).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Assign table'}));
            expect(screen.getByTestId('floor-url')).toHaveTextContent('/operations/reservations/assign/waiting-event');
        } finally {
            clock.mockRestore();
        }
    });

    it('keeps event bookings without a usable time in a notice and out of restaurant assignment', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.events.mockReturnValue({data: [{id: 'event', isActive: true, status: 'confirmed', floorMapSnapshotId: 'f'}]});
            mocks.schedule.mockReturnValue({data: [{id: 'event-booking', bookingType: 'event', eventId: 'event',
                organizationId: 'o', venueId: 'v', date: '2026-06-10', time: 'invalid', guestId: 'guest',
                tableId: 't', guestsCount: 2, status: 'confirmed', createdAt: '2026-06-01T10:00:00Z'}]});
            render(<ScheduleTestApp />);
            expect(screen.getByText(/Event reservations without a visible table or arrival time/)).toBeInTheDocument();
            expect(screen.queryByRole('button', {name: 'Assign reservations'})).not.toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    it('checks in an assigned event booking through the event mutation', async () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.events.mockReturnValue({data: [{id: 'event', isActive: true, status: 'confirmed', floorMapSnapshotId: 'f'}]});
            mocks.schedule.mockReturnValue({data: [{id: 'booking', bookingType: 'event', eventId: 'event',
                date: '2026-06-10', time: '12:00', guestId: 'guest', tableId: 't', guestsCount: 2, status: 'confirmed'}]});
            mocks.updateEvent.mockResolvedValue(undefined);
            render(<ScheduleTestApp />);
            fireEvent.click(screen.getByText('Open booking'));
            fireEvent.click(screen.getByRole('button', {name: 'Check'}));
            await waitFor(() => expect(mocks.updateEvent).toHaveBeenCalledWith({reservationId: 'booking', data: {status: 'checked_in'}}));
            expect(mocks.update).not.toHaveBeenCalled();
        } finally {
            clock.mockRestore();
        }
    });

    it('shows Reserved and checks in an assigned service booking without an Edit action', async () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.schedule.mockReturnValue({data: [{id: 'booking', bookingType: 'service', organizationId: 'o', venueId: 'v',
                serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z',
                guestId: 'guest', tableId: 't', guestsCount: 2, status: 'pending', createdAt: '2026-06-01T10:00:00Z'}]});
            mocks.update.mockRejectedValueOnce(new Error('Check-in failed')).mockResolvedValueOnce(undefined);
            render(<ScheduleTestApp />);
            fireEvent.click(screen.getByText('Open booking'));
            expect(screen.getByText('Reserved')).toBeInTheDocument();
            expect(screen.queryByLabelText('Edit reservation')).not.toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Check'}));
            expect(await screen.findByText('Check-in failed')).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Check'}));
            await waitFor(() => expect(mocks.update).toHaveBeenLastCalledWith({reservationId: 'booking', data: {status: 'checked_in'}}));
            expect(await screen.findByText('Reservation checked in.')).toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    it('opens and closes navigation from the header', () => {
        render(<ScheduleTestApp />);
        const menu = screen.getByRole('button', {name: 'Open navigation'});
        fireEvent.click(menu);
        expect(screen.getByTestId('drawer-state')).toHaveTextContent('true');
        fireEvent.click(menu);
        expect(screen.getByTestId('drawer-state')).toHaveTextContent('false');
    });

    it('opens the menu and leaves for the reservations list from the bottom bar', () => {
        render(<ScheduleTestApp />);
        fireEvent.click(screen.getByText('Menu'));
        expect(screen.getByTestId('drawer-state')).toHaveTextContent('true');
        fireEvent.click(within(screen.getByText('Menu').closest('.MuiBottomNavigation-root') as HTMLElement).getByText('Reservations'));
        expect(screen.getByTestId('drawer-state')).toHaveTextContent('false');
        expect(screen.getByTestId('schedule-location').textContent).toBe('/operations/reservations');
    });

    it('hides the bottom bar while the reservation form is open so its buttons stay reachable', () => {
        mocks.venue.mockReturnValue({data: {id: 'v', active: true, timeZone: 'UTC'}});
        render(<ScheduleTestApp />);
        fireEvent.click(screen.getByText('New'));
        expect(screen.getByText('Editor open')).toBeInTheDocument();
        expect(screen.queryByText('Menu')).not.toBeInTheDocument();
        fireEvent.click(screen.getByText('Save editor'));
        expect(screen.getByText('Menu')).toBeInTheDocument();
    });

    it('opens the previous service date during an overnight service', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-11T01:00:00Z'));
        try {
            mocks.venue.mockReturnValue({data: {id: 'v', active: true, timeZone: 'UTC',
                serviceHours: {wednesday: [{opens: '18:00', closes: '02:00'}]}}});
            render(<ScheduleTestApp />);
            expect(mocks.schedule).toHaveBeenCalledWith('o', 'v', '2026-06-10', '2026-06-10',
                {refetchInterval: 30_000, enabled: true, context: {kind: 'service'}});
        } finally {
            clock.mockRestore();
        }
    });

    it('reports failed moves and allows bookings with a device timezone warning', async () => {
        mocks.schedule.mockReturnValue({data: [{id: 'b', bookingType: 'service', serviceDate: '1970-01-01',
            startsAt: '1970-01-01T00:00:00Z', tableId: 't', status: 'confirmed', guestsCount: 2}]});
        mocks.update.mockRejectedValue(new Error('Table already reserved'));
        const {rerender} = render(<ScheduleTestApp />);
        fireEvent.click(screen.getByText('Move'));
        expect(await screen.findByText('Table already reserved')).toBeInTheDocument();
        mocks.venue.mockReturnValue({data: {id: 'v', active: true}});
        rerender(<ScheduleTestApp />);
        await waitFor(() => expect(screen.getByText(/Using the device timezone/)).toBeInTheDocument());
        fireEvent.click(screen.getByText('New'));
        expect(screen.getByText('Editor open')).toBeInTheDocument();
    });
});
