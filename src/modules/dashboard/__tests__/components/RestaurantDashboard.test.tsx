import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {FirestoreServiceError} from '@/services/errors';
import RestaurantDashboard from '@modules/dashboard/components/RestaurantDashboard';

const today = new Date().toISOString().slice(0, 10);
/** Seated an hour ago for the normal two hours. */
const startsAt = new Date(Date.now() - 3_600_000).toISOString();
const mocks = vi.hoisted(() => ({mode: {} as {error?: boolean; retry?: () => void}, holds: {} as {isLoading?: boolean; isError?: boolean; refetch?: () => void}, eventHolds: vi.fn(), reservations: vi.fn(), tables: vi.fn(), floor: vi.fn(), can: vi.fn(), guests: vi.fn(), preview: false}));
vi.mock('@/hooks/useReservationMode', () => ({useReservationMode: () => ({activeEvent: null, now: Date.now(), ...mocks.mode})}));
vi.mock('@/hooks/useTableHolds', async (importOriginal) => ({
    ...await importOriginal<typeof import('@/hooks/useTableHolds')>(), useEventHolds: () => ({bookings: mocks.eventHolds(), planned: [], startsAt: null, ...mocks.holds}),
}));
vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => ({id: 'v', organizationId: 'o'})}));
vi.mock('@/hooks/venues.hooks', () => ({useVenue: () => ({data: {active: true, timeZone: 'UTC'}})}));
vi.mock('@/hooks/floorMaps.hooks', () => ({useActiveFloorMap: () => ({data: mocks.floor()})}));
vi.mock('@/hooks/tables.hooks', () => ({useTablesByFloorMap: () => ({data: mocks.tables()})}));
vi.mock('@/hooks/reservations.hooks', () => ({useScheduleReservations: () => mocks.reservations()}));
vi.mock('@/hooks/guests.hooks', () => ({useBookingGuests: (...args: unknown[]) => mocks.guests(...args)}));
vi.mock('@/hooks/permissions.hooks', () => ({usePermissionGate: () => ({isReady: true, can: mocks.can, hasCapability: () => mocks.preview})}));
vi.mock('@modules/dashboard/components/EventFloorPreview', () => ({
    default: ({onOpenFloor}: {onOpenFloor: () => void}) => <button onClick={onOpenFloor}>Open Floor Map</button>,
}));
vi.mock('@modules/dashboard/components/DashboardStatCard', () => ({
    default: ({metric}: {metric: {label: string; value: string; description: string}}) => (
        <div data-description={metric.description}>{metric.label} {metric.value}</div>
    ),
}));

describe('RestaurantDashboard', () => {
    beforeEach(() => {
        mocks.preview = false;
        mocks.mode = {};
        mocks.holds = {};
        mocks.eventHolds.mockReturnValue([]);
        mocks.can.mockReturnValue(true);
        mocks.guests.mockReturnValue({data: []});
        mocks.floor.mockReturnValue({id: 'f'});
        mocks.tables.mockReturnValue([{id: 't'}, {id: 't2'}]);
        mocks.reservations.mockReturnValue({data: [
            {bookingType: 'service', serviceDate: today, startsAt, tableId: 't', status: 'checked_in', guestsCount: 2},
            {bookingType: 'service', serviceDate: today, startsAt, tableId: 't2', status: 'confirmed', guestsCount: 3},
            {bookingType: 'service', serviceDate: today, startsAt, tableId: null, status: 'cancelled', guestsCount: 4},
        ]});
    });

    test('counts the VIP tables on both floors that are taken, by the restaurant or by tonight’s event', () => {
        const vip = {shape: 'vip_booth', positionX: 100, positionY: 100, width: 120, height: 120};
        const service = {bookingType: 'service', serviceDate: today, startsAt, guestsCount: 2};

        mocks.floor.mockReturnValue({id: 'f', canvasWidth: 1000, canvasHeight: 700, secondLevel: {canvasWidth: 1000, canvasHeight: 700}});
        mocks.tables.mockReturnValue([
            {...vip, id: 'seated'}, {...vip, id: 'reserved-upstairs', level: 2}, {...vip, id: 'event'}, {...vip, id: 'free'},
            {...vip, id: 'plain', shape: 'square'}, {...vip, id: 'not-on-the-map', positionX: 5000},
        ]);
        mocks.reservations.mockReturnValue({data: [
            {...service, tableId: 'seated', status: 'checked_in'},
            {...service, tableId: 'reserved-upstairs', status: 'confirmed', startsAt: new Date(Date.now() - 1_800_000).toISOString()},
            {...service, tableId: 'plain', status: 'checked_in'}, {...service, tableId: 'not-on-the-map', status: 'checked_in'},
        ]});
        mocks.eventHolds.mockReturnValue([{eventId: 'event', tableId: 'event', status: 'checked_in', guestsCount: 3}]);
        render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);

        expect(screen.getByText('VIP Tables 3')).toHaveAttribute('data-description', 'Premium tables');
        expect(screen.queryByText(/Venue Status/)).not.toBeInTheDocument();
    });

    test('shows nothing of the day while an event could still turn out to be on', () => {
        const {rerender} = render(<MemoryRouter><RestaurantDashboard isUndecided /></MemoryRouter>);

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText(/Expected Guests/)).not.toBeInTheDocument();
        rerender(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);
        expect(screen.getByText(/Expected Guests/)).toBeInTheDocument();
    });

    test('replaces the cards with a banner leading to Floors when no floor is active', () => {
        mocks.floor.mockReturnValue(null);
        render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);

        expect(screen.getByRole('alert')).toHaveTextContent('No active floor');
        expect(screen.getByRole('link', {name: 'Floors'})).toHaveAttribute('href', '/floor-maps');
        expect(screen.queryByText(/Expected Guests/)).not.toBeInTheDocument();
    });

    test('hides the Floors button from roles that cannot open Floors', () => {
        mocks.floor.mockReturnValue(null);
        mocks.can.mockImplementation((resource: string) => resource !== 'floors');
        render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);

        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.queryByRole('link', {name: 'Floors'})).not.toBeInTheDocument();
    });

    test('opens the operational restaurant floor from the dashboard', async () => {
        mocks.preview = true;
        render(<MemoryRouter><Routes>
            <Route path='/' element={<RestaurantDashboard />} />
            <Route path='/operations/reservations/floor/f' element={<div>Restaurant floor destination</div>} />
        </Routes></MemoryRouter>);
        fireEvent.click(await screen.findByText('Open Floor Map'));
        expect(screen.getByText('Restaurant floor destination')).toBeInTheDocument();
    });

    test.each([
        ['loads the guests of the floor for people who may see reservations', true, 'o'],
        ['keeps guest names from people who may only see the floor', false, null],
    ])('%s', (_, allowed, organizationId) => {
        mocks.preview = true;
        mocks.can.mockReturnValue(allowed);
        render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);

        expect(mocks.guests).toHaveBeenLastCalledWith(organizationId, expect.any(Array), expect.any(Array));
    });

    test('counts only physically seated tables as occupied', () => {
        render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);
        expect(screen.getByText('Table Occupancy 50%')).toBeInTheDocument();
        expect(screen.getByText('Expected Guests 5')).toHaveAttribute('data-description', 'Guest count');
        expect(screen.getByText('Reservations 2')).toHaveAttribute('data-description', 'Active reservations');
    });

    test('excludes event bookings from day-to-day floor occupancy', () => {
        mocks.reservations.mockReturnValue({data: [
            {bookingType: 'service', serviceDate: today, startsAt, tableId: 't', status: 'confirmed', guestsCount: 2},
            {eventId: 'event', tableId: 't2', status: 'checked_in', guestsCount: 3},
        ]});
        render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);
        expect(screen.getByText('Table Occupancy 0%')).toBeInTheDocument();
        expect(screen.getByText('Expected Guests 2')).toBeInTheDocument();
    });

    test('counts guests until somebody frees their table', () => {
        const seated = {bookingType: 'service', serviceDate: today, startsAt: new Date(Date.now() - 5 * 3_600_000).toISOString(),
            tableId: 't', status: 'checked_in', guestsCount: 2};
        mocks.reservations.mockReturnValue({data: [seated]});
        const {rerender} = render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);
        expect(screen.getByText('Table Occupancy 50%')).toBeInTheDocument();

        mocks.reservations.mockReturnValue({data: [{...seated, status: 'completed', tableId: null}]});
        rerender(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);
        expect(screen.getByText('Table Occupancy 0%')).toBeInTheDocument();
    });

    describe('when tonight is not known', () => {
        const retry = vi.fn();
        const show = () => render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);

        beforeEach(() => {
            retry.mockReset();
            mocks.preview = true;
        });

        test.each([
            ['nobody knows whether there is an event', () => { mocks.mode = {error: true, retry}; }, () => { mocks.mode = {}; }],
            ['the guests of the event are missing', () => { mocks.holds = {isError: true, refetch: retry}; }, () => { mocks.holds = {}; }],
        ])('shows no table as free while %s, and the floor again after a retry', async (_, fail, recover) => {
            fail();
            const {rerender} = show();

            expect(screen.getByRole('alert')).toHaveTextContent('nobody can say which tables are free');
            expect(screen.queryByText('Open Floor Map')).not.toBeInTheDocument();
            expect(screen.getByText('Table Occupancy —')).toHaveAttribute('data-description', 'Not known right now');
            expect(screen.getByText('VIP Tables —')).toBeInTheDocument();
            // The bookings of the restaurant itself are complete.
            expect(screen.getByText('Reservations 2')).toBeInTheDocument();
            expect(screen.getByText('Expected Guests 5')).toBeInTheDocument();

            fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
            expect(retry).toHaveBeenCalledOnce();
            // Another failure changes nothing.
            rerender(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);
            expect(screen.queryByText('Open Floor Map')).not.toBeInTheDocument();

            recover();
            rerender(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);
            expect(await screen.findByText('Open Floor Map')).toBeInTheDocument();
            expect(screen.getByText('Table Occupancy 50%')).toBeInTheDocument();
            expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        });

        test('waits for the guests of the event before it shows a floor', () => {
            mocks.holds = {isLoading: true};
            show();

            expect(screen.getByRole('progressbar')).toBeInTheDocument();
            expect(screen.queryByText('Open Floor Map')).not.toBeInTheDocument();
        });

        test('shows no numbers at all without the bookings of the restaurant, and asks for them again', () => {
            mocks.reservations.mockReturnValue({data: undefined, isError: true, refetch: retry});
            show();

            expect(screen.getByRole('alert')).toHaveTextContent('Unable to load the overview');
            expect(screen.queryByText(/Expected Guests/)).not.toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
            expect(retry).toHaveBeenCalledOnce();
        });
    });

    test('counts tables that the event already took', () => {
        mocks.reservations.mockReturnValue({data: []});
        mocks.eventHolds.mockReturnValue([{eventId: 'event', tableId: 't2', status: 'checked_in', guestsCount: 3}]);
        render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);
        expect(screen.getByText('Table Occupancy 50%')).toBeInTheDocument();
    });

    test('tells somebody who lost the permission to see events what helps, not that the event failed', () => {
        mocks.mode = {error: true, retry: vi.fn(), failure: new FirestoreServiceError('permission-denied', 'x')} as typeof mocks.mode;
        render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);

        expect(screen.getByText('The floor is not up to date')).toBeInTheDocument();
        expect(screen.queryByText(/event could not be loaded/)).not.toBeInTheDocument();
    });
});
