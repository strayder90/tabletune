import {describe, expect, test, vi, beforeEach} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';

const mocks = vi.hoisted(() => ({
    bookings: [] as Array<Record<string, unknown>>,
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
    useScheduleReservations: () => ({data: mocks.bookings}),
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
vi.mock('@modules/dashboard/components/MobileBottomNav', () => ({default: () => null}));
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

function renderFloor() {
    return render(<MemoryRouter initialEntries={['/operations/reservations/floor/floor']}>
        <Routes>
            <Route path='/operations/reservations/floor/:floorId' element={<RestaurantFloorPage />} />
            <Route path='/operations/reservations/floor/:floorId/tables/:tableId/add' element={<RestaurantFloorPage />} />
            <Route path='/operations/reservations/floor/:floorId/tables/:tableId/details' element={<RestaurantFloorPage />} />
            <Route path='/operations/reservations/floor/:floorId/tables/:tableId/reservations/:reservationId/edit' element={<RestaurantFloorPage />} />
        </Routes>
    </MemoryRouter>);
}

describe('RestaurantFloorPage', () => {
    beforeEach(() => {
        mocks.bookings = [];
        mocks.can.mockReturnValue(true);
        mocks.canvas.mockClear();
    });

    test('opens a restaurant booking with the clicked free table', () => {
        renderFloor();
        fireEvent.click(screen.getByText('Select table'));
        expect(screen.getByText('Booking for table')).toBeTruthy();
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
