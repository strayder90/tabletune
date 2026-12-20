import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {beforeEach, describe, expect, it, vi} from 'vitest';

import RestaurantSchedulePage from '@modules/reservations/schedule/pages/RestaurantSchedulePage';
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';

const mocks = vi.hoisted(() => ({schedule: vi.fn(), update: vi.fn(), venue: vi.fn()}));
vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => ({id: 'v', organizationId: 'o', ownerId: 'owner'})}));
vi.mock('@/hooks/venues.hooks', () => ({useVenue: () => mocks.venue()}));
vi.mock('@/hooks/floorMaps.hooks', () => ({useActiveFloorMap: () => ({data: {id: 'f'}})}));
vi.mock('@/hooks/tables.hooks', () => ({useTablesByFloorMap: () => ({data: [{id: 't', label: 'T1', capacity: 4}]})}));
vi.mock('@/hooks/guests.hooks', () => ({useGuestsByOrganization: () => ({data: []})}));
vi.mock('@/hooks/users.hooks', () => ({useUser: () => ({}), useUsersByOrganization: () => ({data: []})}));
vi.mock('@/hooks/reservations.hooks', () => ({
    useScheduleReservations: (...args: unknown[]) => mocks.schedule(...args), useUpdateServiceReservation: () => ({mutateAsync: mocks.update}),
}));
vi.mock('@/hooks/permissions.hooks', () => ({usePermissionGate: () => ({can: () => true})}));
vi.mock('@redux/hooks', () => ({useAppSelector: () => ({uid: 'u'})}));
vi.mock('@modules/reservations/schedule/components/ScheduleToolbar', () => ({
    default: ({onView, onCreate}: {onView: (view: string) => void; onCreate: () => void}) => (
        <><button onClick={() => onView('week')}>Week</button><button onClick={onCreate}>New</button></>
    ),
}));
vi.mock('@modules/reservations/schedule/components/ScheduleGrid', () => ({
    default: ({onMove}: {onMove: (move: {id: string; tableId: string; startsAt: number; endsAt: number}) => void}) => (
        <button onClick={() => onMove({id: 'b', tableId: 't', startsAt: 0, endsAt: 60_000})}>Move</button>
    ),
}));
vi.mock('@modules/reservations/schedule/components/ScheduleReservationEditor', () => ({default: () => <div>Editor open</div>}));

function ScheduleWithDrawerState() {
    const {isDrawerOpen} = useDrawer();

    return <><RestaurantSchedulePage /><output data-testid='drawer-state'>{String(isDrawerOpen)}</output></>;
}

function ScheduleTestApp() {
    return <MemoryRouter><DrawerContextProvider><ScheduleWithDrawerState /></DrawerContextProvider></MemoryRouter>;
}

describe('RestaurantSchedulePage', () => {
    beforeEach(() => {
        mocks.venue.mockReturnValue({data: {id: 'v', name: 'Venue', active: true, timeZone: 'UTC'}});
        mocks.schedule.mockReturnValue({data: []});
        mocks.update.mockReset();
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

    it('opens and closes navigation from the header', () => {
        render(<ScheduleTestApp />);
        const menu = screen.getByRole('button', {name: 'Open navigation'});
        fireEvent.click(menu);
        expect(screen.getByTestId('drawer-state')).toHaveTextContent('true');
        fireEvent.click(menu);
        expect(screen.getByTestId('drawer-state')).toHaveTextContent('false');
    });

    it('opens the previous service date during an overnight service', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-11T01:00:00Z'));
        try {
            mocks.venue.mockReturnValue({data: {id: 'v', active: true, timeZone: 'UTC',
                serviceHours: {wednesday: [{opens: '18:00', closes: '02:00'}]}}});
            render(<ScheduleTestApp />);
            expect(mocks.schedule).toHaveBeenCalledWith('o', 'v', '2026-06-10', '2026-06-10', {refetchInterval: 30_000});
        } finally {
            clock.mockRestore();
        }
    });

    it('reports failed moves and allows bookings with a device timezone warning', async () => {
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
