import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {beforeEach, describe, expect, it, vi} from 'vitest';

import RestaurantDashboard from '@modules/dashboard/components/RestaurantDashboard';

const mocks = vi.hoisted(() => ({reservations: vi.fn(), preview: false}));
vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => ({id: 'v', organizationId: 'o'})}));
vi.mock('@/hooks/venues.hooks', () => ({useVenue: () => ({data: {active: true, timeZone: 'UTC'}})}));
vi.mock('@/hooks/floorMaps.hooks', () => ({useActiveFloorMap: () => ({data: {id: 'f'}})}));
vi.mock('@/hooks/tables.hooks', () => ({useTablesByFloorMap: () => ({data: [{id: 't'}, {id: 't2'}]})}));
vi.mock('@/hooks/reservations.hooks', () => ({useScheduleReservations: () => mocks.reservations()}));
vi.mock('@/hooks/permissions.hooks', () => ({usePermissionGate: () => ({can: () => true, hasCapability: () => mocks.preview})}));
vi.mock('@modules/dashboard/components/EventFloorPreview', () => ({
    default: ({onOpenFloor}: {onOpenFloor: () => void}) => <button onClick={onOpenFloor}>Open Floor Map</button>,
}));
vi.mock('@modules/dashboard/components/DashboardStatCard', () => ({
    default: ({metric}: {metric: {label: string; value: string}}) => <div>{metric.label} {metric.value}</div>,
}));

describe('RestaurantDashboard', () => {
    beforeEach(() => {
        mocks.preview = false;
        mocks.reservations.mockReturnValue({data: [
            {bookingType: 'service', tableId: 't', status: 'checked_in', guestsCount: 2},
            {bookingType: 'service', tableId: 't2', status: 'confirmed', guestsCount: 3},
            {bookingType: 'service', tableId: null, status: 'cancelled', guestsCount: 4},
        ]});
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
        expect(screen.getByText('Expected Guests 5')).toBeInTheDocument();
        expect(screen.getByRole('link', {name: 'Open schedule'})).toHaveAttribute('href', '/operations/reservations/schedule');
    });

    it('includes seated event bookings in the shared floor occupancy', () => {
        mocks.reservations.mockReturnValue({data: [
            {bookingType: 'service', tableId: 't', status: 'confirmed', guestsCount: 2},
            {eventId: 'event', tableId: 't2', status: 'checked_in', guestsCount: 3},
        ]});
        render(<MemoryRouter><RestaurantDashboard /></MemoryRouter>);
        expect(screen.getByText('Table Occupancy 50%')).toBeInTheDocument();
        expect(screen.getByText('Expected Guests 2')).toBeInTheDocument();
    });
});
