import {describe, expect, test, vi, beforeEach} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';

const mocks = vi.hoisted(() => ({
    bookings: [] as Array<Record<string, unknown>>,
    bookingsLoading: false,
    can: vi.fn(),
    update: vi.fn(),
    canvas: vi.fn(),
}));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => ({id: 'venue', organizationId: 'org'}),
}));
vi.mock('@/hooks/venues.hooks', () => ({
    useVenue: () => ({data: {timeZone: 'UTC'}}),
}));
vi.mock('@/hooks/floorMaps.hooks', () => ({
    useActiveFloorMap: () => ({data: {id: 'floor', venueId: 'venue', organizationId: 'org', canvasWidth: 800, canvasHeight: 600}}),
    useFloorMap: () => ({data: {id: 'floor', venueId: 'venue', organizationId: 'org', canvasWidth: 800, canvasHeight: 600}}),
}));
vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByFloorMap: () => ({data: [{id: 'table', label: 'Table 1'}]}),
}));
vi.mock('@/hooks/guests.hooks', () => ({
    useGuestsByOrganization: () => ({data: [{id: 'guest', firstName: 'Alex', lastName: 'Smith'}]}),
}));
vi.mock('@/hooks/users.hooks', () => ({
    useUsersByOrganization: () => ({data: []}),
}));
vi.mock('@/hooks/reservations.hooks', () => ({
    useScheduleReservations: () => ({data: mocks.bookings, isLoading: mocks.bookingsLoading}),
    useUpdateServiceReservation: () => ({mutateAsync: mocks.update}),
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
    default: (props: {onTableClick: (id: string) => void; tableStatusOverride: Record<string, string>}) => {
        mocks.canvas(props.tableStatusOverride);

        return <button onClick={() => props.onTableClick('table')}>Select table</button>;
    },
}));
vi.mock('@modules/reservations/schedule/components/RestaurantBookingDialog', () => ({
    default: ({tableId}: {tableId: string}) => <div>Booking for {tableId}</div>,
}));

import RestaurantFloorPage from '@modules/reservations/schedule/pages/RestaurantFloorPage';

function LocationProbe() {
    const location = useLocation();

    return <span data-testid='location'>{location.pathname}{location.search}</span>;
}

function renderFloor(initialPath = '/operations/reservations/floor/floor') {
    return render(<LocalizationProvider dateAdapter={AdapterDayjs}><MemoryRouter initialEntries={[initialPath]}>
        <LocationProbe />
        <Routes>
            <Route path='/operations/reservations/floor/:floorId' element={<RestaurantFloorPage />} />
            <Route path='/operations/reservations/floor/:floorId/tables/:tableId/add' element={<RestaurantFloorPage />} />
            <Route path='/operations/reservations/floor/:floorId/tables/:tableId/details' element={<RestaurantFloorPage />} />
            <Route path='/operations/reservations/floor/:floorId/tables/:tableId/reservations/:reservationId/edit' element={<RestaurantFloorPage />} />
            <Route path='/operations/reservations/schedule' element={<div>Schedule destination</div>} />
        </Routes>
    </MemoryRouter></LocalizationProvider>);
}

describe('RestaurantFloorPage', () => {
    beforeEach(() => {
        mocks.bookings = [];
        mocks.bookingsLoading = false;
        mocks.can.mockReturnValue(true);
        mocks.canvas.mockClear();
    });

    test('keeps header and navigation visible while the floor loads', () => {
        mocks.bookingsLoading = true;
        renderFloor();

        expect(screen.getByRole('progressbar', {name: 'Loading restaurant floor'})).toBeInTheDocument();
        expect(screen.getByText('Restaurant floor')).toBeInTheDocument();
        expect(screen.getByTestId('nav-selection')).toBeInTheDocument();
        expect(screen.queryByText('Select table')).not.toBeInTheDocument();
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

    test('opens a restaurant booking with the clicked free table', () => {
        renderFloor();
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Booking for table')).toBeTruthy();
        expect(screen.getByTestId('location')).toHaveTextContent('/tables/table/add');
        expect(screen.queryByText('Reservation Details')).not.toBeInTheDocument();
    });

    test('removes reservation details immediately when adding another booking', () => {
        mocks.bookings = [{id: 'booking', bookingType: 'service', tableId: 'table', guestId: 'guest',
            status: 'confirmed', guestsCount: 2, startsAt: '2026-01-01T12:00:00Z', endsAt: '2026-01-01T13:00:00Z'}];
        renderFloor();
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Add reservation'}));
        expect(screen.getByText('Booking for table')).toBeInTheDocument();
        expect(screen.queryByText('Reservation Details')).not.toBeInTheDocument();
    });

    test('does not show table details while bookings are loading', () => {
        mocks.bookingsLoading = true;
        renderFloor('/operations/reservations/floor/floor/tables/table/details?date=2026-01-15');
        expect(screen.getByRole('progressbar', {name: 'Loading restaurant floor'})).toBeInTheDocument();
        expect(screen.queryByText('No active reservations for this service date.')).not.toBeInTheDocument();
    });

    test('shows existing bookings and marks checked-in tables occupied', () => {
        mocks.bookings = [{id: 'booking', bookingType: 'service', tableId: 'table', guestId: 'guest',
            status: 'checked_in', guestsCount: 2, startsAt: '2026-01-01T12:00:00Z', endsAt: '2026-01-01T13:00:00Z'}];
        renderFloor();
        expect(mocks.canvas).toHaveBeenLastCalledWith({table: 'occupied'});
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Alex Smith')).toBeTruthy();
        fireEvent.click(screen.getByLabelText('Edit reservation'));
        expect(screen.getByText('Booking for table')).toBeTruthy();
    });

    test('does not open a create form for a read-only operator', () => {
        mocks.can.mockReturnValue(false);
        renderFloor();
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.queryByText('Add reservation')).toBeNull();
        expect(screen.queryByText('Booking for table')).toBeNull();
    });
});
