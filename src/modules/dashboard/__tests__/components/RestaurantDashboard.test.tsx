import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {beforeEach, describe, expect, it, vi} from 'vitest';

import RestaurantDashboard from '@modules/dashboard/components/RestaurantDashboard';

const today = new Date().toISOString().slice(0, 10);
/** Seated an hour ago for the normal two hours. */
const startsAt = new Date(Date.now() - 3_600_000).toISOString();
const mocks = vi.hoisted(() => ({eventHolds: vi.fn(), reservations: vi.fn(), operatingStatus: vi.fn(), floor: vi.fn(), can: vi.fn(), preview: false}));
vi.mock('@/utils/venue-time', async (importOriginal) => ({
    ...await importOriginal<typeof import('@/utils/venue-time')>(),
    getVenueOperatingStatus: mocks.operatingStatus,
}));
vi.mock('@/hooks/useReservationMode', () => ({useReservationMode: () => ({activeEvent: null, now: Date.now()})}));
vi.mock('@/hooks/useTableHolds', () => ({useEventHolds: () => ({bookings: mocks.eventHolds(), startsAt: null})}));
vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => ({id: 'v', organizationId: 'o'})}));
vi.mock('@/hooks/venues.hooks', () => ({useVenue: () => ({data: {active: true, timeZone: 'UTC'}})}));
vi.mock('@/hooks/floorMaps.hooks', () => ({useActiveFloorMap: () => ({data: mocks.floor()})}));
vi.mock('@/hooks/tables.hooks', () => ({useTablesByFloorMap: () => ({data: [{id: 't'}, {id: 't2'}]})}));
vi.mock('@/hooks/reservations.hooks', () => ({useScheduleReservations: () => mocks.reservations()}));
vi.mock('@/hooks/permissions.hooks', () => ({usePermissionGate: () => ({isReady: true, can: mocks.can, hasCapability: () => mocks.preview})}));
vi.mock('@modules/dashboard/components/EventFloorPreview', () => ({
    default: ({onOpenFloor}: {onOpenFloor: () => void}) => <button onClick={onOpenFloor}>Open Floor Map</button>,
}));
vi.mock('@modules/dashboard/components/DashboardStatCard', () => ({
    default: ({metric}: {metric: {label: string; value: string; description: string; valueColor?: string}}) => (
        <div data-value-color={metric.valueColor} data-description={metric.description}>{metric.label} {metric.value}</div>
    ),
}));

describe('RestaurantDashboard', () => {
    beforeEach(() => {
        mocks.preview = false;
        mocks.eventHolds.mockReturnValue([]);
        mocks.can.mockReturnValue(true);
        mocks.floor.mockReturnValue({id: 'f'});
        mocks.operatingStatus.mockReturnValue('unknown');
        mocks.reservations.mockReturnValue({data: [
            {bookingType: 'service', serviceDate: today, startsAt, tableId: 't', status: 'checked_in', guestsCount: 2},
            {bookingType: 'service', serviceDate: today, startsAt, tableId: 't2', status: 'confirmed', guestsCount: 3},
            {bookingType: 'service', serviceDate: today, startsAt, tableId: null, status: 'cancelled', guestsCount: 4},
        ]});
    });

    it.each([
        ['open', 'Open', 'success.main'],
        ['closed', 'Closed', 'error.main'],
        ['closing_soon', 'Closing soon', 'warning.main'],
        ['unknown', 'Hours not set', null],
    ])('shows %s venue status with the appropriate value color', (status, label, color) => {
        mocks.operatingStatus.mockReturnValue(status);
        render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);

        const card = screen.getByText(`Venue Status ${label}`);
        expect(card.getAttribute('data-value-color')).toBe(color);
    });

    it('replaces the cards with a banner leading to Floors when no floor is active', () => {
        mocks.floor.mockReturnValue(null);
        render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);

        expect(screen.getByRole('alert')).toHaveTextContent('No active floor');
        expect(screen.getByRole('link', {name: 'Floors'})).toHaveAttribute('href', '/floor-maps');
        expect(screen.queryByText(/Expected Guests/)).not.toBeInTheDocument();
    });

    it('hides the Floors button from roles that cannot open Floors', () => {
        mocks.floor.mockReturnValue(null);
        mocks.can.mockImplementation((resource: string) => resource !== 'floors');
        render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);

        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.queryByRole('link', {name: 'Floors'})).not.toBeInTheDocument();
    });

    it('opens the operational restaurant floor from the dashboard', () => {
        mocks.preview = true;
        render(<MemoryRouter><Routes>
            <Route path='/' element={<RestaurantDashboard />} />
            <Route path='/operations/reservations/floor/f' element={<div>Restaurant floor destination</div>} />
        </Routes></MemoryRouter>);
        fireEvent.click(screen.getByText('Open Floor Map'));
        expect(screen.getByText('Restaurant floor destination')).toBeInTheDocument();
    });

    it('counts only physically seated tables as occupied', () => {
        render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);
        expect(screen.getByText('Table Occupancy 50%')).toBeInTheDocument();
        expect(screen.getByText('Expected Guests 5')).toHaveAttribute('data-description', 'Guest count');
        expect(screen.getByText('Reservations 2')).toHaveAttribute('data-description', 'Active reservations');
        expect(screen.getByRole('link', {name: 'Open schedule'})).toHaveAttribute('href', '/operations/schedule');
    });

    it('labels the schedule calendar icon and opens the schedule', async () => {
        render(<MemoryRouter><Routes>
            <Route path='/' element={<RestaurantDashboard />} />
            <Route path='/operations/schedule' element={<div>Schedule destination</div>} />
        </Routes></MemoryRouter>);

        const link = screen.getByRole('link', {name: 'Open schedule'});
        expect(link.querySelector('[data-testid="CalendarMonthOutlinedIcon"]')).toBeInTheDocument();
        fireEvent.mouseOver(link);
        const tooltip = await screen.findByRole('tooltip');
        expect(tooltip).toHaveTextContent('Open schedule');
        expect(tooltip.querySelector('.MuiTooltip-arrow')).toBeInTheDocument();
        fireEvent.click(link);
        expect(screen.getByText('Schedule destination')).toBeInTheDocument();
    });

    it('excludes event bookings from day-to-day floor occupancy', () => {
        mocks.reservations.mockReturnValue({data: [
            {bookingType: 'service', serviceDate: today, startsAt, tableId: 't', status: 'confirmed', guestsCount: 2},
            {eventId: 'event', tableId: 't2', status: 'checked_in', guestsCount: 3},
        ]});
        render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);
        expect(screen.getByText('Table Occupancy 0%')).toBeInTheDocument();
        expect(screen.getByText('Expected Guests 2')).toBeInTheDocument();
    });

    it('gives a table back two hours after the booking started, also when the guests never checked out', () => {
        mocks.reservations.mockReturnValue({data: [
            {bookingType: 'service', serviceDate: today, startsAt: new Date(Date.now() - 2.1 * 3_600_000).toISOString(),
                tableId: 't', status: 'checked_in', guestsCount: 2},
        ]});
        render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);
        expect(screen.getByText('Table Occupancy 0%')).toBeInTheDocument();
    });

    it('counts tables that the event already took', () => {
        mocks.reservations.mockReturnValue({data: []});
        mocks.eventHolds.mockReturnValue([{eventId: 'event', tableId: 't2', status: 'checked_in', guestsCount: 3}]);
        render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);
        expect(screen.getByText('Table Occupancy 50%')).toBeInTheDocument();
    });
});
