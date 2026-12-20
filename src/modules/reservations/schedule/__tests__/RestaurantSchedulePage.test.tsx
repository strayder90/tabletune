import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {MemoryRouter, Route, Routes, useLocation, useNavigate} from 'react-router-dom';
import {beforeEach, describe, expect, it, vi} from 'vitest';

import RestaurantSchedulePage from '@modules/reservations/schedule/pages/RestaurantSchedulePage';
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';
import type {RestaurantEditorDraft} from '@modules/reservations/schedule/types';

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
    default: ({onMove, onEdit}: {onMove: (move: {id: string; tableId: string; startsAt: number; endsAt: number}) => void; onEdit: (id: string) => void}) => (
        <><button onClick={() => onMove({id: 'b', tableId: 't', startsAt: 0, endsAt: 60_000})}>Move</button>
            <button onClick={() => onEdit('booking')}>Open booking</button></>
    ),
}));
vi.mock('@modules/reservations/schedule/components/ScheduleReservationEditor', () => ({
    default: ({onPickTable, restoredDraft}: {onPickTable: (draft: RestaurantEditorDraft, start: string, end: string) => void; restoredDraft?: RestaurantEditorDraft}) => (
        <div>Editor open {restoredDraft?.notes}
            <button onClick={() => onPickTable({date: '2026-06-10', notes: 'Window'} as RestaurantEditorDraft,
                '2026-06-10T12:00:00Z', '2026-06-10T13:00:00Z')}>Pick table</button>
        </div>
    ),
}));

function FloorDestination() {
    const location = useLocation();
    const navigate = useNavigate();

    return <><div>Floor destination</div><output data-testid='floor-state'>{JSON.stringify(location.state)}</output>
        <output data-testid='floor-url'>{location.pathname}{location.search}</output>
        <button onClick={() => navigate(-1)}>Browser back</button></>;
}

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

    it('opens the existing floor and restores the draft on browser Back', () => {
        render(<MemoryRouter initialEntries={['/operations/reservations/schedule']}><DrawerContextProvider>
            <Routes><Route path='/operations/reservations/schedule' element={<RestaurantSchedulePage />} />
                <Route path='/operations/reservations/floor/:floorId' element={<FloorDestination />} /></Routes>
        </DrawerContextProvider></MemoryRouter>);
        fireEvent.click(screen.getByText('New'));
        fireEvent.click(screen.getByText('Pick table'));
        expect(screen.getByText('Floor destination')).toBeInTheDocument();
        expect(screen.getByTestId('floor-state')).toHaveTextContent('"notes":"Window"');
        fireEvent.click(screen.getByText('Browser back'));
        expect(screen.getByText(/Editor open Window/)).toBeInTheDocument();
    });

    it('opens details for an unassigned booking and routes its table action to the restaurant floor', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.schedule.mockReturnValue({data: [{id: 'booking', bookingType: 'service', organizationId: 'o', venueId: 'v',
                serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z',
                guestId: 'guest', tableId: null, guestsCount: 2, status: 'waiting', createdAt: '2026-06-01T10:00:00Z'}]});
            render(<MemoryRouter initialEntries={['/operations/reservations/schedule']}><DrawerContextProvider>
                <Routes><Route path='/operations/reservations/schedule' element={<RestaurantSchedulePage />} />
                    <Route path='/operations/reservations/floor/:floorId' element={<FloorDestination />} /></Routes>
            </DrawerContextProvider></MemoryRouter>);
            fireEvent.click(screen.getByRole('button', {name: /Guest · 2 guests/}));
            expect(screen.getByText('Reservation Details')).toBeInTheDocument();
            expect(screen.getByText('Reserved')).toBeInTheDocument();
            expect(screen.queryByRole('button', {name: 'Check'})).not.toBeInTheDocument();
            expect(screen.queryByText('Assign a table before checking in.')).not.toBeInTheDocument();
            expect(screen.queryByText('Editor open')).not.toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Assign table'}));
            expect(screen.getByText('Floor destination')).toBeInTheDocument();
            expect(screen.getByTestId('floor-state')).toHaveTextContent('"reservationId":"booking"');
            expect(screen.getByTestId('floor-state')).toHaveTextContent('"originalTableId":null');
        } finally {
            clock.mockRestore();
        }
    });

    it('views an assigned table on the active floor from booking details', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.schedule.mockReturnValue({data: [{id: 'booking', bookingType: 'service', organizationId: 'o', venueId: 'v',
                serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z',
                guestId: 'guest', tableId: 't', guestsCount: 2, status: 'confirmed', createdAt: '2026-06-01T10:00:00Z'}]});
            render(<MemoryRouter initialEntries={['/operations/reservations/schedule']}><DrawerContextProvider>
                <Routes><Route path='/operations/reservations/schedule' element={<RestaurantSchedulePage />} />
                    <Route path='/operations/reservations/floor/:floorId' element={<FloorDestination />} /></Routes>
            </DrawerContextProvider></MemoryRouter>);
            fireEvent.click(screen.getByText('Open booking'));
            expect(screen.getByText('Reservation Details')).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'View table on floor'}));
            expect(screen.getByText('Floor destination')).toBeInTheDocument();
            expect(screen.getByTestId('floor-state')).toHaveTextContent('"fromRestaurantSchedule":true');
            expect(screen.getByTestId('floor-url')).toHaveTextContent('/operations/reservations/floor/f?date=2026-06-10&highlight=t');
        } finally {
            clock.mockRestore();
        }
    });

    it('shows Reserved and checks in an assigned service booking without an Edit action', async () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.schedule.mockReturnValue({data: [{id: 'booking', bookingType: 'service', organizationId: 'o', venueId: 'v',
                serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z',
                guestId: 'guest', tableId: 't', guestsCount: 2, status: 'pending', createdAt: '2026-06-01T10:00:00Z'}]});
            mocks.update.mockRejectedValueOnce(new Error('Check-in failed')).mockResolvedValueOnce(undefined);
            render(<ScheduleTestApp />);
            fireEvent.click(screen.getByText('Open booking'));
            expect(screen.getByText('Reserved')).toBeInTheDocument();
            expect(screen.queryByLabelText('Edit reservation')).not.toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Check'}));
            expect(await screen.findByText('Check-in failed')).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Check'}));
            await waitFor(() => expect(mocks.update).toHaveBeenLastCalledWith({reservationId: 'booking', data: {status: 'checked_in'}}));
            expect(await screen.findByText('Reservation checked in.')).toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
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
