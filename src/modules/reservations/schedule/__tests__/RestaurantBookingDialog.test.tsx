import {beforeEach, describe, expect, it, vi} from 'vitest';
import {render, screen} from '@testing-library/react';

import type {Event} from '@/types/firestore';

const mocks = vi.hoisted(() => ({zone: undefined as string | undefined, user: {uid: 'user'} as {uid: string} | null,
    authInitialized: true, guestLoading: false, guestError: false, venueLoading: false,
    active: {id: 'venue' as string | undefined, organizationId: 'org', ownerId: 'user', isLoading: false, venuesResolved: true, venuesError: false}}));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => mocks.active,
}));
vi.mock('@/hooks/venues.hooks', () => ({
    useVenue: () => ({data: mocks.venueLoading ? undefined : {id: 'venue', dayToDayBusiness: true, timeZone: mocks.zone}, isLoading: mocks.venueLoading}),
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
vi.mock('@redux/hooks', () => ({useAppSelector: (selector: {name: string}) =>
    selector.name === 'selectAuthInitialized' ? mocks.authInitialized : mocks.user}));
vi.mock('@modules/reservations/schedule/components/ScheduleReservationEditor', () => ({
    default: ({initialTableId, notice, defaultTime, seatableEventDate}: {initialTableId: string; notice?: string; defaultTime: string; seatableEventDate?: string}) => (
        <div>{initialTableId} {defaultTime} {notice}{seatableEventDate && <p>Event of {seatableEventDate}</p>}</div>
    ),
}));

import RestaurantBookingDialog from '@modules/reservations/schedule/components/RestaurantBookingDialog';

describe('RestaurantBookingDialog', () => {
    beforeEach(() => {
        mocks.zone = undefined;
        mocks.user = {uid: 'user'};
        mocks.authInitialized = true;
        mocks.guestLoading = false;
        mocks.guestError = false;
        mocks.venueLoading = false;
        mocks.active = {id: 'venue', organizationId: 'org', ownerId: 'user', isLoading: false, venuesResolved: true, venuesError: false};
    });

    it('shows no temporary dialog while loading, then opens the editor', () => {
        mocks.guestLoading = true;
        mocks.venueLoading = true;
        const view = render(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' onClose={vi.fn()} />);

        expect(screen.getByRole('progressbar', {name: 'Loading reservation'})).toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(screen.queryByText('Restaurant reservation')).not.toBeInTheDocument();
        mocks.guestLoading = false;
        mocks.venueLoading = false;
        view.rerender(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' onClose={vi.fn()} />);
        expect(screen.getByText('table 08:00')).toBeInTheDocument();
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    it('waits for authentication and venue resolution before reporting missing access', () => {
        mocks.authInitialized = false;
        mocks.user = null;
        const view = render(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' onClose={vi.fn()} />);
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        mocks.authInitialized = true;
        mocks.user = {uid: 'user'};
        mocks.active = {...mocks.active, id: undefined, venuesResolved: false};
        view.rerender(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' onClose={vi.fn()} />);
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        mocks.active = {...mocks.active, id: 'venue', venuesResolved: true};
        view.rerender(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' onClose={vi.fn()} />);
        expect(screen.getByText('table 08:00')).toBeInTheDocument();
    });

    it('waits for guest data and reports a failed guest lookup', () => {
        mocks.guestLoading = true;
        const view = render(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' onClose={vi.fn()} />);

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        mocks.guestLoading = false;
        mocks.guestError = true;
        view.rerender(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' onClose={vi.fn()} />);
        expect(screen.getByRole('alert')).toHaveTextContent('Guest details could not be loaded.');
        mocks.guestError = false;
    });

    it('opens the shared editor for legacy venues without a timezone or user directory', () => {
        mocks.zone = undefined;
        render(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' onClose={vi.fn()} />);
        expect(screen.getByText('table 08:00')).toBeTruthy();
        expect(screen.queryByText(/timezone is not configured/)).toBeNull();
    });

    it('offers the guests of an event after midnight on the evening before', () => {
        mocks.zone = 'Europe/Paris';
        const event = {id: 'party', startDate: '2026-06-11T01:00:00', endDate: '2026-06-11T08:00:00'} as Event;
        render(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' seatableEvent={event} onClose={vi.fn()} />);

        expect(screen.getByText('Event of 2026-06-10')).toBeInTheDocument();
    });

    it('uses the configured timezone without a warning', () => {
        mocks.zone = 'Europe/Paris';
        render(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' onClose={vi.fn()} />);
        expect(screen.getByText('table 08:00')).toBeTruthy();
        expect(screen.queryByText(/timezone is not configured/)).toBeNull();
    });
});
