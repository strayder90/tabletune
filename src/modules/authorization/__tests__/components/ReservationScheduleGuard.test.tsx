import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {eventTimes} from '@/testing/eventTimes';
import ReservationScheduleGuard from '@modules/authorization/components/ReservationScheduleGuard';

const mocks = vi.hoisted(() => ({venue: vi.fn(), events: vi.fn(), retry: vi.fn(), can: vi.fn()}));
vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => mocks.venue()}));
vi.mock('@/hooks/permissions.hooks', () => ({usePermissionGate: () => ({can: mocks.can})}));
vi.mock('@/hooks/events.hooks', () => ({useOperationalEvents: () => mocks.events()}));

function TestRoutes({path = '/schedule'}: {path?: string}) {
    return <MemoryRouter initialEntries={[path]}><Routes>
        <Route element={<ReservationScheduleGuard />}><Route path='/schedule' element={<div>Schedule</div>} />
            <Route path='/operations/schedule' element={<div>Event schedule</div>} />
            <Route path='/operations/reservations/floor/:id' element={<div>Restaurant floor</div>} /></Route>
        <Route path='/operations/reservations' element={<div>Reservations</div>} />
        <Route path='/dashboard' element={<div>Dashboard</div>} />
    </Routes></MemoryRouter>;
}

const currentEvent = {id: 'event', status: 'confirmed', ...eventTimes()};

describe('ReservationScheduleGuard', () => {
    beforeEach(() => {
        mocks.venue.mockReturnValue({id: 'venue', organizationId: 'org', venuesResolved: true, dayToDayBusiness: false, timeZone: 'UTC', refetchVenues: mocks.retry});
        mocks.events.mockReturnValue({data: [], refetch: mocks.retry});
        mocks.retry.mockReset();
        mocks.can.mockReset().mockReturnValue(true);
    });

    test('allows the schedule for an active event even when day-to-day operations are off', () => {
        mocks.events.mockReturnValue({data: [currentEvent]});
        render(<TestRoutes />);
        expect(screen.getByText('Schedule')).toBeInTheDocument();
    });

    test('keeps the restaurant floor open while an event runs at a day-to-day venue', () => {
        mocks.venue.mockReturnValue({id: 'venue', organizationId: 'org', venuesResolved: true, dayToDayBusiness: true, timeZone: 'UTC'});
        mocks.events.mockReturnValue({data: [currentEvent]});
        render(<TestRoutes path='/operations/reservations/floor/floor' />);
        expect(screen.getByText('Restaurant floor')).toBeInTheDocument();
    });

    test('redirects a restaurant floor link to the schedule when day-to-day operations are off', () => {
        mocks.events.mockReturnValue({data: [currentEvent]});
        render(<TestRoutes path='/operations/reservations/floor/floor' />);
        expect(screen.getByText('Event schedule')).toBeInTheDocument();
        expect(screen.queryByText('Restaurant floor')).not.toBeInTheDocument();
    });

    test('sends people only to a page their permissions open', () => {
        mocks.can.mockImplementation((resource: string) => resource === 'schedule');
        const {unmount} = render(<TestRoutes />);
        expect(screen.getByText('Dashboard')).toBeInTheDocument();
        unmount();

        mocks.can.mockImplementation((resource: string) => resource === 'reservations');
        mocks.events.mockReturnValue({data: [currentEvent]});
        render(<TestRoutes path='/operations/reservations/floor/floor' />);
        expect(screen.getByText('Reservations')).toBeInTheDocument();
    });

    test('allows day-to-day scheduling only when enabled if there is no active event', () => {
        mocks.venue.mockReturnValue({id: 'venue', organizationId: 'org', venuesResolved: true, dayToDayBusiness: true});
        render(<TestRoutes />);
        expect(screen.getByText('Schedule')).toBeInTheDocument();
    });

    test('redirects legacy venues with no active event to event reservations', () => {
        mocks.venue.mockReturnValue({id: 'venue', organizationId: 'org', venuesResolved: true});
        render(<TestRoutes />);
        expect(screen.getByText('Reservations')).toBeInTheDocument();
    });

    test('opens the schedule of a venue with day-to-day business before its events are known', () => {
        mocks.venue.mockReturnValue({id: 'venue', organizationId: 'org', venuesResolved: true, dayToDayBusiness: true});
        mocks.events.mockReturnValue({data: undefined});
        render(<TestRoutes />);
        expect(screen.getByText('Schedule')).toBeInTheDocument();
    });

    test('waits for venue and event resolution before deciding', () => {
        mocks.venue.mockReturnValue({id: 'venue', venuesResolved: false, dayToDayBusiness: true});
        mocks.events.mockReturnValue({data: undefined});
        render(<TestRoutes />);
        expect(screen.queryByText('Schedule')).not.toBeInTheDocument();
        expect(screen.queryByText('Reservations')).not.toBeInTheDocument();
    });

    test('offers retry on a failed event lookup without showing either context', () => {
        mocks.events.mockReturnValue({isError: true, refetch: mocks.retry});
        render(<TestRoutes />);
        fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
        expect(mocks.retry).toHaveBeenCalledOnce();
        expect(screen.queryByText('Schedule')).not.toBeInTheDocument();
    });
});
