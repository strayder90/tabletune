import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';

import type {Event} from '@/types/firestore';
import RestaurantBookingDialog from '@modules/reservations/schedule/components/RestaurantBookingDialog';

const mocks = vi.hoisted(() => ({zone: undefined as string | undefined, user: {uid: 'user'} as {uid: string} | null,
    authInitialized: true, guestLoading: false, guestError: false, venueLoading: false,
    failed: [] as string[], refetch: vi.fn(), refetchVenues: vi.fn(), staff: undefined as unknown[] | undefined, askedForTeam: [] as (string | null)[],
    active: {id: 'venue' as string | undefined, organizationId: 'org', ownerId: 'user', isLoading: false, venuesResolved: true, venuesError: false, venuesFailure: null as Error | null}}));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => ({...mocks.active, refetchVenues: mocks.refetchVenues}),
}));
vi.mock('@/hooks/venues.hooks', () => ({
    useVenue: () => ({data: mocks.venueLoading ? undefined : {id: 'venue', dayToDayBusiness: true, timeZone: mocks.zone}, isLoading: mocks.venueLoading,
        isError: mocks.failed.includes('venue'), error: mocks.failed.includes('venue') ? new Error('x') : null, refetch: () => mocks.refetch('venue')}),
}));
vi.mock('@/hooks/floorMaps.hooks', () => ({
    useActiveFloorMap: () => ({data: {id: 'floor'}, isError: mocks.failed.includes('floor'), error: mocks.failed.includes('floor') ? new Error('x') : null, refetch: () => mocks.refetch('floor')}),
}));
vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByVenue: () => ({data: [{id: 'table', floorMapId: 'floor', label: 'T1', capacity: 4},
        {id: 'other', floorMapId: 'terrace', label: 'T9', capacity: 4}], isError: mocks.failed.includes('tables'), error: mocks.failed.includes('tables') ? new Error('x') : null, refetch: () => mocks.refetch('tables')}),
}));
vi.mock('@/hooks/guests.hooks', () => ({
    useGuestProfiles: () => ({data: [], isLoading: mocks.guestLoading, isError: mocks.guestError, error: mocks.guestError ? new Error('x') : null}),
}));
vi.mock('@/hooks/users.hooks', () => ({
    useUsersByOrganization: (organizationId: string | null) => {
        mocks.askedForTeam.push(organizationId);

        return {data: mocks.staff, isError: !mocks.staff};
    },
    useUser: () => ({data: {id: 'user', firstName: 'Owner', lastName: 'Name'}}),
}));
vi.mock('@redux/hooks', () => ({useAppSelector: (selector: {name: string}) =>
    selector.name === 'selectAuthInitialized' ? mocks.authInitialized : mocks.user}));
vi.mock('@modules/reservations/schedule/components/ScheduleReservationEditor', () => ({
    default: ({initialTableId, notice, defaultTime, seatableEventDate, tables, operators}: {initialTableId: string; notice?: string; defaultTime: string;
        seatableEventDate?: string; tables: {label: string}[]; operators: {label: string}[]}) => (
        <div>{initialTableId} {defaultTime} {notice}{seatableEventDate && <p>Event of {seatableEventDate}</p>}
            <p>Tables {tables.map(({label}) => label).join()}</p><p>Operators {operators.map(({label}) => label).join()}</p></div>
    ),
}));

describe('RestaurantBookingDialog', () => {
    beforeEach(() => {
        mocks.zone = undefined;
        mocks.user = {uid: 'user'};
        mocks.authInitialized = true;
        mocks.guestLoading = false;
        mocks.guestError = false;
        mocks.venueLoading = false;
        mocks.failed = [];
        mocks.refetch.mockReset();
        mocks.refetchVenues.mockReset();
        mocks.staff = undefined;
        mocks.askedForTeam = [];
        mocks.active = {id: 'venue', organizationId: 'org', ownerId: 'user', isLoading: false, venuesResolved: true, venuesError: false, venuesFailure: null};
    });

    test('shows no temporary dialog while loading, then opens the editor', () => {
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

    test('asks for the team only once the form is on the screen, so that the answer cannot hold it up', () => {
        render(<RestaurantBookingDialog onClose={vi.fn()} />);

        expect(mocks.askedForTeam[0]).toBeNull();
        expect(mocks.askedForTeam.at(-1)).toBe('org');
    });

    test('waits for authentication and venue resolution before reporting missing access', () => {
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

    test('waits for guest data and reports a failed guest lookup', () => {
        mocks.guestLoading = true;
        const view = render(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' onClose={vi.fn()} />);

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        mocks.guestLoading = false;
        mocks.guestError = true;
        view.rerender(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' onClose={vi.fn()} />);
        expect(screen.getByRole('alert')).toHaveTextContent('Unable to load the guest details');
        mocks.guestError = false;
    });

    test.each([
        ['venue', 'Unable to load the venues'],
        ['tables', 'Unable to load the tables'],
        ['floor', 'Unable to load the tables'],
    ])('names what is missing when the %s cannot be loaded, asks for just that again, and can be closed', (part, reason) => {
        const close = vi.fn();

        mocks.failed = [part];
        render(<RestaurantBookingDialog onClose={close} />);
        expect(screen.getByRole('alert')).toHaveTextContent(reason);
        fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
        expect(mocks.refetch.mock.calls).toEqual([[part]]);
        fireEvent.click(screen.getByRole('button', {name: 'Close'}));
        expect(close).toHaveBeenCalledOnce();
    });

    test('explains why nobody can book without an account or a venue', () => {
        const dialog = () => <RestaurantBookingDialog tableId='table' floorId='floor' onClose={vi.fn()} />;

        mocks.user = null;
        const view = render(dialog());

        expect(screen.getByRole('alert')).toHaveTextContent('Sign in to create a reservation.');
        mocks.user = {uid: 'user'};
        mocks.active = {...mocks.active, id: undefined};
        view.rerender(dialog());
        expect(screen.getByRole('alert')).toHaveTextContent('Select an available venue first.');
        mocks.active = {...mocks.active, venuesError: true, venuesFailure: new Error('x')};
        view.rerender(dialog());
        expect(screen.getByRole('alert')).toHaveTextContent('Unable to load the venues');
        fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
        expect(mocks.refetchVenues).toHaveBeenCalledOnce();
    });

    test('offers the tables of the active floor and the staff of this venue', () => {
        mocks.staff = [{id: 'sam', firstName: 'Sam', lastName: 'Roe', venueIds: ['venue']},
            {id: 'eve', firstName: 'Eve', lastName: 'Poe', venueIds: ['elsewhere']}, {id: 'new', firstName: '', lastName: '', email: 'new@example.com', venueIds: ['venue']}];
        render(<RestaurantBookingDialog onClose={vi.fn()} />);
        expect(screen.getByText('Tables T1')).toBeInTheDocument();
        expect(screen.getByText('Operators Sam Roe,new@example.com,Owner Name')).toBeInTheDocument();
    });

    test('opens the shared editor for legacy venues without a timezone or user directory', () => {
        mocks.zone = undefined;
        render(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' onClose={vi.fn()} />);
        expect(screen.getByText('table 08:00')).toBeTruthy();
        expect(screen.queryByText(/timezone is not configured/)).toBeNull();
    });

    test('offers the guests of an event after midnight on the evening before', () => {
        mocks.zone = 'Europe/Paris';
        const event = {id: 'party', startDate: '2026-06-11T01:00:00', endDate: '2026-06-11T08:00:00'} as Event;
        render(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' seatableEvent={event} onClose={vi.fn()} />);

        expect(screen.getByText('Event of 2026-06-10')).toBeInTheDocument();
    });

    test('uses the configured timezone without a warning', () => {
        mocks.zone = 'Europe/Paris';
        render(<RestaurantBookingDialog tableId='table' floorId='floor' serviceDate='2026-06-10' onClose={vi.fn()} />);
        expect(screen.getByText('table 08:00')).toBeTruthy();
        expect(screen.queryByText(/timezone is not configured/)).toBeNull();
    });
});
