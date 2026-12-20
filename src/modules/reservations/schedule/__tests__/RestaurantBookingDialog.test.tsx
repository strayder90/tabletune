import {describe, expect, it, vi} from 'vitest';
import {render, screen} from '@testing-library/react';

const mocks = vi.hoisted(() => ({zone: undefined as string | undefined, user: {uid: 'user'}, guestLoading: false, guestError: false}));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => ({id: 'venue', organizationId: 'org', ownerId: 'user'}),
}));
vi.mock('@/hooks/venues.hooks', () => ({
    useVenue: () => ({data: {id: 'venue', timeZone: mocks.zone}}),
}));
vi.mock('@/hooks/floorMaps.hooks', () => ({
    useActiveFloorMap: () => ({data: {id: 'floor'}}),
}));
vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByVenue: () => ({data: [{id: 'table', floorMapId: 'floor', label: 'T1', capacity: 4}]}),
}));
vi.mock('@/hooks/guests.hooks', () => ({
    useGuestsByOrganization: () => ({data: [], isLoading: mocks.guestLoading, isError: mocks.guestError}),
}));
vi.mock('@/hooks/users.hooks', () => ({
    useUsersByOrganization: () => ({isError: true}),
    useUser: () => ({data: {id: 'user', firstName: 'Owner', lastName: 'Name'}}),
}));
vi.mock('@redux/hooks', () => ({useAppSelector: () => mocks.user}));
vi.mock('@modules/reservations/schedule/components/ScheduleReservationEditor', () => ({
    default: ({initialTableId, notice, defaultTime}: {initialTableId: string; notice?: string; defaultTime: string}) => (
        <div>{initialTableId} {defaultTime} {notice}</div>
    ),
}));

import RestaurantBookingDialog from '@modules/reservations/schedule/components/RestaurantBookingDialog';

describe('RestaurantBookingDialog', () => {
    it('waits for guest data and reports a failed guest lookup', () => {
        mocks.guestLoading = true;
        const view = render(<RestaurantBookingDialog tableId='table' floorId='floor' onClose={vi.fn()} />);

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        mocks.guestLoading = false;
        mocks.guestError = true;
        view.rerender(<RestaurantBookingDialog tableId='table' floorId='floor' onClose={vi.fn()} />);
        expect(screen.getByRole('alert')).toHaveTextContent('Guest details could not be loaded.');
        mocks.guestError = false;
    });

    it('opens the shared editor for legacy venues without a timezone or user directory', () => {
        mocks.zone = undefined;
        render(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' onClose={vi.fn()} />);
        expect(screen.getByText('table 08:00')).toBeTruthy();
        expect(screen.queryByText(/timezone is not configured/)).toBeNull();
    });

    it('uses the configured timezone without a warning', () => {
        mocks.zone = 'Europe/Paris';
        render(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' onClose={vi.fn()} />);
        expect(screen.getByText('table 08:00')).toBeTruthy();
        expect(screen.queryByText(/timezone is not configured/)).toBeNull();
    });
});
