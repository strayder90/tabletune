import type {ReactElement} from 'react';
import {act, fireEvent, render as renderPlain, screen, waitFor, within} from '@testing-library/react';
import {MemoryRouter, Route, Routes, useLocation, useNavigate} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {FirestoreServiceError} from '@/services/errors';
import RestaurantSchedulePage from '@modules/reservations/schedule/pages/RestaurantSchedulePage';
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {HideBottomBarContext} from '@modules/dashboard/hooks/useHiddenBottomBar';
import {withoutDrafts} from '@/testing/eventQueries';
import {eventTimes, openEveryDay} from '@/testing/eventTimes';
import {PermissionAction} from '@/utils/permission';
import {ThemeProvider} from '@utils/mui/ThemeProvider';

const render = (ui: ReactElement) => renderPlain(ui, {wrapper: ThemeProvider});

const mocks = vi.hoisted(() => ({askedEvents: vi.fn(), schedule: vi.fn(), update: vi.fn(), updateEvent: vi.fn(), venue: vi.fn(), tables: vi.fn(), guests: vi.fn(), events: vi.fn(), eventFloor: vi.fn(), dayToDay: vi.fn(), floor: vi.fn(), can: vi.fn(),
    hours: undefined as unknown}));
vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => ({id: 'v', organizationId: 'o', ownerId: 'owner', venuesResolved: true, timeZone: 'UTC',
    dayToDayBusiness: mocks.dayToDay(), serviceHours: mocks.hours})}));
vi.mock('@/hooks/venues.hooks', () => ({useVenue: () => mocks.venue()}));
vi.mock('@/hooks/floorMaps.hooks', () => ({useActiveFloorMap: () => mocks.floor(), useFloorMap: () => mocks.floor()}));
vi.mock('@/hooks/tables.hooks', () => ({useTablesByFloorMap: (_venue: string, floor: string | null) => ({data: mocks.tables(floor), refetch: vi.fn()})}));
vi.mock('@/hooks/events.hooks', () => ({
    useCurrentEvents: () => withoutDrafts(mocks.events()),
    useKnownEvents: (_venue: string, _organization: string, ids: string[], options?: {withDrafts?: boolean}) => {
        mocks.askedEvents(ids);

        return options?.withDrafts ? mocks.events() : withoutDrafts(mocks.events());
    },
}));
vi.mock('@/hooks/eventFloorMaps.hooks', () => ({useEventFloorMap: () => mocks.eventFloor()}));
vi.mock('@/hooks/guests.hooks', () => ({useBookingGuests: () => ({data: mocks.guests(), refetch: vi.fn()}), useGuest: () => ({data: null})}));
vi.mock('@/hooks/users.hooks', () => ({useUser: () => ({}), useUsersByOrganization: () => ({data: []})}));
vi.mock('@/hooks/reservations.hooks', async (importOriginal) => ({
    bookedEventIds: (await importOriginal<typeof import('@/hooks/reservations.hooks')>()).bookedEventIds,
    useScheduleReservations: (...args: unknown[]) => mocks.schedule(...args), useUpdateServiceReservation: () => ({mutateAsync: mocks.update}),
    useUpdateReservation: () => ({mutateAsync: mocks.updateEvent}),
}));
vi.mock('@modules/reservations/components/ReservationWorkDate', () => ({default: ({date, onChange}: {date: string; onChange: (date: string) => void}) => <button onClick={() => onChange('2026-06-11')}>{date}</button>}));
vi.mock('@modules/floorEditor/components/ReservationFormDialog', () => ({
    default: ({eventId, initialDate, existingReservation, onClose, onSaved}: {existingReservation?: {id: string}; eventId: string; initialDate: string; onClose: () => void; onSaved: () => void}) => (
        <div role='dialog' aria-label='Event reservation form'>Event {eventId} on {initialDate} {existingReservation?.id}
            <button onClick={onClose}>Cancel event form</button><button onClick={() => { onSaved(); onClose(); }}>Save event form</button>
        </div>
    ),
}));
vi.mock('@/hooks/permissions.hooks', () => ({usePermissionGate: () => ({isReady: true, can: mocks.can, hasCapability: () => true})}));
vi.mock('@redux/hooks', () => ({useAppSelector: () => ({uid: 'u'}), useAppDispatch: () => vi.fn()}));
vi.mock('@modules/reservations/schedule/components/ScheduleToolbar', () => ({
    default: ({onView, onCreate, onFilters, onShift, levels, canCreate}: {canCreate: boolean; levels?: {onChange: (level: number) => void}; onView: (view: string) => void; onCreate: () => void; onShift: (direction: number) => void; onFilters: (filters: {status: string}) => void}) => (
        <>{levels && <button onClick={() => levels.onChange(2)}>Floor 2</button>}<button onClick={() => onView('week')}>Week</button><button disabled={!canCreate} onClick={onCreate}>New</button>
            <button onClick={() => onShift(-1)}>Previous date</button><button onClick={() => onShift(1)}>Next date</button>
            <button onClick={() => onFilters({status: 'free'})}>Free filter</button>
            <button onClick={() => onFilters({status: 'reserved'})}>Reserved filter</button>
            <button onClick={() => onFilters({status: 'occupied'})}>Occupied filter</button></>
    ),
}));
vi.mock('@modules/reservations/schedule/components/ScheduleGrid', () => ({
    default: ({onMove, onEdit, tables, bookings, matchedIds}: {onMove: (move: {id: string; tableId: string; startsAt: number; endsAt: number; arrivalOnly?: boolean}) => void; onEdit?: (id: string) => void;
        tables: {id: string}[]; bookings: {id: string; bookedFor?: string}[]; matchedIds: ReadonlySet<string>}) => (
        <><button onClick={() => onMove({id: 'b', tableId: 't', startsAt: 0, endsAt: 60_000})}>Move</button>
            <button onClick={() => onMove({id: 'b', tableId: 't2', startsAt: Date.parse('2026-06-10T18:30:00Z'), endsAt: Date.parse('2026-06-10T19:00:00Z'), arrivalOnly: true})}>Move event</button>
            {onEdit && <button onClick={() => onEdit('booking')}>Open booking</button>}
            <output data-testid='grid-tables'>{tables.map((table) => table.id).join(',')}</output>
            <output data-testid='grid-bookings'>{bookings.map(({id, bookedFor}) => bookedFor ? `${id} (${bookedFor})` : id).join(',')}</output>
            <output data-testid='grid-matches'>{[...matchedIds].join(',')}</output></>
    ),
}));
vi.mock('@modules/reservations/schedule/components/ScheduleReservationEditor', () => ({
    default: ({onSaved}: {onSaved: () => void}) => (
        <div>Editor open
            <button onClick={onSaved}>Save editor</button>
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
    const location = useLocation();

    return <><RestaurantSchedulePage /><output data-testid='drawer-state'>{String(isDrawerOpen)}</output>
        <output data-testid='schedule-location'>{location.pathname}</output></>;
}

function ScheduleTestApp() {
    return <MemoryRouter><DrawerContextProvider><ScheduleWithDrawerState /></DrawerContextProvider></MemoryRouter>;
}

/** What the page itself last asked for; the tables that day-to-day guests keep during an event are a query of their own. */
function lastScheduleCall() {
    return mocks.schedule.mock.calls.filter(([, , , , options]) => options?.context?.kind !== 'service').at(-1);
}

function asPhone() {
    return vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
        matches: query.includes('max-width'), media: query, onchange: null, addListener: () => {}, removeListener: () => {},
        addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
    }));
}

describe('RestaurantSchedulePage', () => {
    beforeEach(() => {
        mocks.venue.mockReturnValue({data: {id: 'v', name: 'Venue', active: true, timeZone: 'UTC'}});
        mocks.schedule.mockReturnValue({data: []});
        mocks.tables.mockReturnValue([{id: 't', label: 'T1', capacity: 4}]);
        mocks.events.mockReturnValue({data: []});
        mocks.dayToDay.mockReturnValue(true);
        // Always open, so only an event can move the page to the other tab.
        mocks.hours = openEveryDay('00:00', '00:00');
        mocks.floor.mockReturnValue({data: {id: 'f'}});
        mocks.eventFloor.mockReturnValue({data: null});
        mocks.guests.mockReturnValue([]);
        mocks.update.mockReset();
        mocks.updateEvent.mockReset();
        mocks.can.mockReset().mockReturnValue(true);
    });

    test('a phone asks only for the restaurant bookings of the day it lists', () => {
        const media = asPhone();
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));

        try {
            render(<ScheduleTestApp />);
            const asked = mocks.schedule.mock.calls.filter(([, , , , options]) => options.enabled);

            expect(asked.length).toBeGreaterThan(0);

            for (const call of asked) expect(call).toEqual(['o', 'v', '2026-06-10', '2026-06-10', {enabled: true, context: {kind: 'service'}}]);
        } finally {
            clock.mockRestore();
            media.mockRestore();
        }
    });

    test('shows a manager the tables that guests of a draft event have', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T20:00:00Z'));

        try {
            mocks.hours = openEveryDay('08:00', '01:00');
            mocks.events.mockReturnValue({data: [{id: 'draft', name: 'Wedding', venueId: 'v', status: 'draft',
                startDate: '2026-06-10T18:00:00', endDate: '2026-06-10T23:00:00'}]});
            mocks.schedule.mockReturnValue({data: [{id: 'wedding-guest', eventId: 'draft', date: '2026-06-10', time: '18:00', tableId: 't', guestId: 'g',
                guestsCount: 2, status: 'confirmed'}]});
            render(<ScheduleTestApp />);
            expect(screen.getByTestId('grid-bookings').textContent).toBe('wedding-guest (Wedding)');
            // Only the events of these bookings are looked up, not all that the venue ever had.
            expect(mocks.askedEvents).toHaveBeenLastCalledWith(['draft']);
        } finally {
            clock.mockRestore();
        }
    });

    test('switches floor columns without treating reservations on the other level as unassigned', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.floor.mockReturnValue({data: {id: 'f', secondLevel: {canvasWidth: 800, canvasHeight: 600}}});
            mocks.tables.mockReturnValue([{id: 'lower', label: 'T1', capacity: 4}, {id: 'upper', label: 'T2', capacity: 4, level: 2}]);
            mocks.schedule.mockReturnValue({data: [{id: 'b', bookingType: 'service', serviceDate: '2026-06-10',
                startsAt: '2026-06-10T12:00:00Z', tableId: 'upper', guestId: 'g', guestsCount: 2, status: 'checked_in'}]});
            render(<ScheduleTestApp />);
            expect(screen.getByTestId('grid-tables').textContent).toBe('lower');
            expect(screen.queryByText('Assign reservations')).not.toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Floor 2'}));
            expect(screen.getByTestId('grid-tables').textContent).toBe('upper');
            expect(screen.getByTestId('grid-bookings').textContent).toBe('b');
            expect(screen.getByRole('link', {name: /View Floor Plan/})).toHaveAttribute('href', expect.stringContaining('level=2'));
            fireEvent.click(screen.getByText('Week'));
            expect(screen.getByRole('button', {name: /Open 2026-06-10, 1 reservations/})).toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    test('moves from the restaurant to the event bookings when it starts, and to the date of the event', () => {
        vi.useFakeTimers();
        try {
            vi.setSystemTime(Date.parse('2026-06-10T20:59:50Z'));
            const day = {guestsCount: 2, guestId: 'g', status: 'confirmed', tableId: 't'};
            mocks.events.mockReturnValue({data: [{id: 'party', name: 'Party', venueId: 'v', status: 'confirmed', floorMapSnapshotId: 'f',
                startDate: '2026-06-10T21:00:00', endDate: '2026-06-11T03:00:00'}]});
            mocks.schedule.mockReturnValue({data: [
                {...day, id: 'lunch', bookingType: 'service', serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z'},
                {...day, id: 'table-for-party', eventId: 'party', date: '2026-06-10', time: '21:00'},
            ]});
            render(<ScheduleTestApp />);
            expect(screen.getByRole('button', {name: /Day to day/})).toHaveAttribute('aria-pressed', 'true');
            expect(screen.getByTestId('grid-bookings').textContent).toBe('lunch,table-for-party (Party)');
            fireEvent.click(screen.getByText('Next date'));
            expect(lastScheduleCall()).toContain('2026-06-11');

            act(() => vi.advanceTimersByTime(10_000));
            expect(screen.getByRole('button', {name: 'Event'})).toHaveAttribute('aria-pressed', 'true');
            expect(lastScheduleCall()).toEqual(['o', 'v', '2026-06-09', '2026-06-11', expect.anything()]);
            expect(screen.getByTestId('grid-bookings').textContent).toBe('table-for-party');
        } finally {
            vi.useRealTimers();
        }
    });

    test('shows the tables of an event after midnight on the evening before, but no bookings of the next day', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T20:00:00Z'));
        try {
            const booking = {guestsCount: 2, guestId: 'g', status: 'confirmed', tableId: 't'};
            mocks.hours = openEveryDay('08:00', '01:00');
            mocks.events.mockReturnValue({data: [{id: 'party', name: 'Party', venueId: 'v', status: 'confirmed', floorMapSnapshotId: 'f',
                startDate: '2026-06-11T01:00:00', endDate: '2026-06-11T08:00:00'}]});
            mocks.schedule.mockReturnValue({data: [
                {...booking, id: 'dinner', bookingType: 'service', serviceDate: '2026-06-10', startsAt: '2026-06-10T21:00:00Z'},
                {...booking, id: 'tomorrow', bookingType: 'service', serviceDate: '2026-06-11', startsAt: '2026-06-11T12:00:00Z'},
                {...booking, id: 'table-for-party', eventId: 'party', date: '2026-06-11', time: '01:00'},
            ]});
            render(<ScheduleTestApp />);

            expect(screen.getByTestId('grid-bookings').textContent).toBe('dinner,table-for-party (Party)');
        } finally {
            clock.mockRestore();
        }
    });

    test('shows guests who arrive before midnight on the date of an event that starts after midnight', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-11T00:40:00Z'));
        try {
            const booking = {guestsCount: 2, guestId: 'g', status: 'confirmed', tableId: 't', eventId: 'party'};
            mocks.events.mockReturnValue({data: [{id: 'party', name: 'Party', venueId: 'v', status: 'confirmed', floorMapSnapshotId: 'f',
                startDate: '2026-06-11T00:35:00', endDate: '2026-06-11T08:00:00'}]});
            mocks.schedule.mockReturnValue({data: [
                {...booking, id: 'early', date: '2026-06-10', time: '23:55'},
                {...booking, id: 'on-time', date: '2026-06-11', time: '00:45'},
                {...booking, id: 'old-date', date: '2026-05-01', time: '22:00'},
            ]});
            render(<ScheduleTestApp />);

            expect(screen.getByTestId('grid-bookings').textContent).toBe('early,on-time');
            expect(lastScheduleCall()).toEqual(['o', 'v', '2026-06-10', '2026-06-12', expect.anything()]);

            fireEvent.click(screen.getByText('Week'));
            expect(screen.getByRole('button', {name: 'Open 2026-06-11, 2 reservations'})).toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    test('keeps the tabs in place while the event side loads', () => {
        vi.useFakeTimers();
        try {
            vi.setSystemTime(Date.parse('2026-06-10T20:59:50Z'));
            mocks.events.mockReturnValue({data: [{id: 'party', name: 'Party', venueId: 'v', status: 'confirmed', floorMapSnapshotId: 'f',
                startDate: '2026-06-10T21:00:00', endDate: '2026-06-11T03:00:00'}]});
            render(<ScheduleTestApp />);
            const eventTab = screen.getByRole('button', {name: 'Event'});
            mocks.schedule.mockReturnValue({data: undefined, isLoading: true});
            act(() => vi.advanceTimersByTime(10_000));

            expect(screen.getByRole('progressbar')).toBeInTheDocument();
            expect(screen.getByRole('button', {name: 'Event'})).toBe(eventTab);
            expect(eventTab).toHaveAttribute('aria-pressed', 'true');
        } finally {
            vi.useRealTimers();
        }
    });

    test('shows no table beside a running event before its day-to-day guests are known, but lists the bookings on a phone', () => {
        const refetch = vi.fn(), noFetch = {refetch: vi.fn()};
        const answer = (dayToDay: object) => mocks.schedule.mockImplementation((...args: unknown[]) =>
            (args[4] as {context?: {kind: string}})?.context?.kind === 'service' ? {refetch, ...dayToDay} : {data: [], isLoading: false, isError: false, ...noFetch});

        mocks.venue.mockReturnValue({data: {id: 'v', name: 'Venue', active: true, timeZone: 'UTC'}, ...noFetch});
        mocks.floor.mockReturnValue({data: {id: 'f'}, ...noFetch});
        vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T21:30:00Z'));
        mocks.events.mockReturnValue({data: [{id: 'party', name: 'Party', venueId: 'v', status: 'confirmed', floorMapSnapshotId: 'f',
            startDate: '2026-06-10T21:00:00', endDate: '2026-06-11T03:00:00'}], ...noFetch});

        try {
            answer({data: undefined, isLoading: true, isError: false});
            const {unmount, rerender} = render(<ScheduleTestApp />);

            expect(screen.getByRole('progressbar')).toBeInTheDocument();
            answer({data: undefined, isLoading: false, isError: true});
            rerender(<ScheduleTestApp key='failed' />);
            expect(screen.getByRole('alert')).toHaveTextContent('Unable to load the schedule');
            expect(screen.queryByTestId('grid-tables')).not.toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
            expect(refetch).toHaveBeenCalledOnce();
            unmount();

            asPhone();
            render(<ScheduleTestApp />);
            expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
            expect(screen.queryByText('Unable to load the restaurant schedule.')).not.toBeInTheDocument();
        } finally {
            vi.restoreAllMocks();
        }
    });

    test('finishes an open restaurant booking before it moves to the event that just started', () => {
        vi.useFakeTimers();
        try {
            vi.setSystemTime(Date.parse('2026-06-10T20:14:50Z'));
            mocks.events.mockReturnValue({data: [{id: 'party', name: 'Party', venueId: 'v', status: 'confirmed', floorMapSnapshotId: 'f',
                startDate: '2026-06-10T20:15:00', endDate: '2026-06-11T03:00:00'}]});
            render(<ScheduleTestApp />);
            fireEvent.click(screen.getByRole('button', {name: 'New'}));
            act(() => vi.advanceTimersByTime(10_000));
            expect(screen.getByText('Editor open')).toBeInTheDocument();

            fireEvent.click(screen.getByRole('button', {name: 'Save editor'}));
            expect(screen.getByRole('button', {name: 'Event'})).toHaveAttribute('aria-pressed', 'true');
        } finally {
            vi.useRealTimers();
        }
    });

    test('keeps the details of a restaurant booking open when the event starts, and moves on once they are closed', () => {
        vi.useFakeTimers();
        try {
            vi.setSystemTime(Date.parse('2026-06-10T20:14:50Z'));
            mocks.events.mockReturnValue({data: [{id: 'party', name: 'Party', venueId: 'v', status: 'confirmed', floorMapSnapshotId: 'f',
                startDate: '2026-06-10T20:15:00', endDate: '2026-06-11T03:00:00'}]});
            mocks.schedule.mockReturnValue({data: [{id: 'booking', bookingType: 'service', serviceDate: '2026-06-10', startsAt: '2026-06-10T19:00:00Z',
                endsAt: '2026-06-10T21:00:00Z', guestId: 'g', tableId: 't', guestsCount: 2, status: 'confirmed'}]});
            render(<ScheduleTestApp />);
            // The page behind an open dialog is hidden from assistive technology.
            const dayTab = screen.getByRole('button', {name: /^Day to day/});
            fireEvent.click(screen.getByText('Open booking'));
            act(() => vi.advanceTimersByTime(10_000));
            expect(screen.getByRole('dialog', {name: 'Reservation Details'})).toBeInTheDocument();
            expect(dayTab).toHaveAttribute('aria-pressed', 'true');

            fireEvent.click(within(screen.getByRole('dialog', {name: 'Reservation Details'})).getAllByRole('button', {name: /close/i})[0]!);
            act(() => vi.advanceTimersByTime(1_000));
            expect(dayTab).toHaveAttribute('aria-pressed', 'false');
        } finally {
            vi.useRealTimers();
        }
    });

    test('offers no event of another day', () => {
        mocks.events.mockReturnValue({data: [{id: 'party', name: 'Party', venueId: 'v', status: 'confirmed', floorMapSnapshotId: 'f', ...eventTimes(48)}]});
        render(<ScheduleTestApp />);

        expect(screen.getByTestId('grid-bookings')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Event'})).not.toBeInTheDocument();
    });

    test('points a guest search to matches on the other floor and keeps the search when switching', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.floor.mockReturnValue({data: {id: 'f', secondLevel: {canvasWidth: 800, canvasHeight: 600}}});
            mocks.tables.mockReturnValue([{id: 'lower', label: 'T1', capacity: 4}, {id: 'upper', label: 'T2', capacity: 4, level: 2}]);
            mocks.guests.mockReturnValue([{id: 'g', firstName: 'Alex', lastName: 'Lee'}]);
            mocks.schedule.mockReturnValue({data: [{id: 'b', bookingType: 'service', serviceDate: '2026-06-10',
                startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z', tableId: 'upper', guestId: 'g', guestsCount: 2, status: 'confirmed'}]});
            render(<ScheduleTestApp />);
            fireEvent.change(screen.getByPlaceholderText('Search guest name...'), {target: {value: 'alex'}});
            expect(screen.getByText('1 match on Floor 2')).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Show floor 2'}));
            expect(screen.getByTestId('grid-tables').textContent).toBe('upper');
            expect(screen.getByPlaceholderText('Search guest name...')).toHaveValue('alex');
            expect(screen.queryByText(/match on Floor/)).not.toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    test('names the table of an open reservation on the other floor', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.floor.mockReturnValue({data: {id: 'f', secondLevel: {canvasWidth: 800, canvasHeight: 600}}});
            mocks.tables.mockReturnValue([{id: 'lower', label: 'T1', capacity: 4}, {id: 'upper', label: 'Balcony 7', capacity: 4, level: 2}]);
            mocks.schedule.mockReturnValue({data: [{id: 'booking', bookingType: 'service', serviceDate: '2026-06-10',
                startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z', tableId: 'upper', guestId: 'g', guestsCount: 2, status: 'confirmed'}]});
            render(<ScheduleTestApp />);
            fireEvent.click(screen.getByRole('button', {name: 'Open booking'}));
            expect(screen.getByText(/Balcony 7/)).toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    test('never carries checked-in bookings or table status across work dates', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.schedule.mockReturnValue({data: ['2026-06-09', '2026-06-11'].map((serviceDate) => ({
                id: serviceDate, bookingType: 'service', serviceDate, startsAt: `${serviceDate}T12:00:00Z`,
                tableId: 't', guestId: 'g', guestsCount: 2, status: 'checked_in',
            }))});
            render(<ScheduleTestApp />);
            expect(screen.getByTestId('grid-bookings').textContent).toBe('');
            expect(screen.queryByText(/Tables still occupied from another work date/)).not.toBeInTheDocument();
            fireEvent.click(screen.getByText('Free filter'));
            expect(screen.getByTestId('grid-tables').textContent).toBe('t');
            fireEvent.click(screen.getByText('Next date'));
            expect(screen.queryByTestId('grid-tables')).not.toBeInTheDocument();
            fireEvent.click(screen.getByText('Occupied filter'));
            expect(screen.getByTestId('grid-bookings').textContent).toBe('2026-06-11');
            fireEvent.click(screen.getByText('Previous date'));
            expect(screen.queryByTestId('grid-bookings')).not.toBeInTheDocument();
            fireEvent.click(screen.getByText('Previous date'));
            expect(screen.getByTestId('grid-bookings').textContent).toBe('2026-06-09');
            expect(mocks.update).not.toHaveBeenCalled();
        } finally {
            clock.mockRestore();
        }
    });

    test('shows the bookings of the other business next to its own without transferring records', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.events.mockReturnValue({data: [{id: 'event', venueId: 'v', status: 'confirmed', ...eventTimes(), floorMapSnapshotId: 'snapshot'}]});
            mocks.eventFloor.mockReturnValue({data: {originalFloorMapId: 'event-floor'}});
            mocks.tables.mockImplementation((floor: string) => floor === 'event-floor' ? [{id: 'event-table', label: 'T9', capacity: 4}] : [{id: 't', label: 'T1', capacity: 4}]);
            const records = [{id: 'event-booking', bookingType: 'event', eventId: 'event', date: '2026-06-10', time: '12:00',
                tableId: 'event-table', guestId: 'g', guestsCount: 2, status: 'confirmed'},
            {id: 'other-event', bookingType: 'event', eventId: 'other', date: '2026-06-10', time: '12:00',
                tableId: 'event-table', guestId: 'g', guestsCount: 2, status: 'confirmed'},
            {id: 'service-booking', bookingType: 'service', serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z',
                tableId: 't', guestId: 'g', guestsCount: 2, status: 'confirmed'}];
            mocks.schedule.mockReturnValue({data: records});
            const app = render(<ScheduleTestApp />);
            expect(screen.getByTestId('grid-tables')).toHaveTextContent('event-table');
            expect(screen.getByTestId('grid-bookings').textContent).toBe('event-booking,service-booking (Day to day)');
            expect(lastScheduleCall()).toEqual(['o', 'v', '2026-06-09', '2026-06-11',
                expect.objectContaining({context: {kind: 'event', eventId: 'event'}})]);
            expect(screen.queryByText('Event reservations without a visible table or arrival time')).not.toBeInTheDocument();
            mocks.events.mockReturnValue({data: []});
            app.rerender(<ScheduleTestApp />);
            expect(screen.getByTestId('grid-tables').textContent).toBe('t');
            expect(screen.getByTestId('grid-bookings').textContent).toBe('service-booking');
            expect(lastScheduleCall()).toEqual(['o', 'v', '2026-06-10', '2026-06-11', expect.objectContaining({context: undefined})]);
            expect(mocks.update).not.toHaveBeenCalled();
        } finally {
            clock.mockRestore();
            mocks.tables.mockReset();
        }
    });

    test('lets day-to-day guests who stay during an event be opened and moved to another table, without changing their time', async () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.events.mockReturnValue({data: [{id: 'event', venueId: 'v', status: 'confirmed', ...eventTimes(), floorMapSnapshotId: 'snapshot'}]});
            mocks.tables.mockReturnValue([{id: 't', label: 'T1', capacity: 4}, {id: 't2', label: 'T2', capacity: 4}]);
            const guest = {bookingType: 'service', serviceDate: '2026-06-10', startsAt: '2026-06-10T11:00:00Z', guestId: 'g', guestsCount: 2, status: 'checked_in', tableId: 't'};
            mocks.schedule.mockReturnValue({data: [{...guest, id: 'b'}, {...guest, id: 'booking'}]});
            render(<ScheduleTestApp />);

            fireEvent.click(screen.getByText('Move event'));
            expect(await screen.findByText('Reservation updated.')).toBeInTheDocument();
            expect(mocks.update).toHaveBeenCalledWith({reservationId: 'b', data: {tableId: 't2'}});

            fireEvent.click(screen.getByText('Open booking'));
            expect(within(screen.getByRole('dialog')).getByText('Day to day')).toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    test('opens the event form in place and preserves the existing event floor link', () => {
        mocks.dayToDay.mockReturnValue(false);
        mocks.events.mockReturnValue({data: [{id: 'event', status: 'confirmed', ...eventTimes(), floorMapSnapshotId: 'snapshot'}]});
        mocks.eventFloor.mockReturnValue({data: {originalFloorMapId: 'original-floor'}});
        render(<ScheduleTestApp />);

        expect(screen.getByRole('link', {name: /View Floor Plan/})).toHaveAttribute('href', '/operations/events/event/floors/snapshot');
        fireEvent.click(screen.getByText('New'));
        expect(screen.getByRole('dialog', {name: 'Event reservation form'})).toHaveTextContent('Event event');
        expect(screen.getByTestId('schedule-location')).toHaveTextContent('/');
        fireEvent.click(screen.getByText('Save event form'));
        expect(screen.getByText('Reservation created.')).toBeInTheDocument();
        expect(screen.queryByRole('dialog', {name: 'Event reservation form'})).not.toBeInTheDocument();
    });

    test('persists event drags as local date, time and table and displays transaction conflicts', async () => {
        mocks.dayToDay.mockReturnValue(false);
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.events.mockReturnValue({data: [{id: 'event', status: 'confirmed', ...eventTimes(), floorMapSnapshotId: 'snapshot'}]});
            mocks.eventFloor.mockReturnValue({data: {originalFloorMapId: 'original-floor'}});
            mocks.tables.mockReturnValue([{id: 't', label: 'T1', capacity: 4}, {id: 't2', label: 'T2', capacity: 4}]);
            mocks.schedule.mockReturnValue({data: [{id: 'b', bookingType: 'event', eventId: 'event', date: '2026-06-10', time: '12:00',
                tableId: 't', guestId: 'g', guestsCount: 2, status: 'confirmed'}]});
            mocks.updateEvent.mockResolvedValue(undefined);
            render(<ScheduleTestApp />);
            fireEvent.click(screen.getByText('Move event'));
            await waitFor(() => expect(mocks.updateEvent).toHaveBeenCalledWith({reservationId: 'b',
                data: {tableId: 't2', date: '2026-06-10', time: '18:30'}}));
            expect(mocks.update).not.toHaveBeenCalled();
            mocks.updateEvent.mockRejectedValueOnce(new FirestoreServiceError('reservation/table-conflict', 'x'));
            fireEvent.click(screen.getByText('Move event'));
            expect(await screen.findByText('Table already reserved')).toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    test('opens the editor and changes calendar views', () => {
        render(<ScheduleTestApp />);
        expect(screen.getByText('Scheduler')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Go back'})).toBeInTheDocument();
        fireEvent.click(screen.getByText('New'));
        expect(screen.getByText('Editor open')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Week'));
        expect(screen.getAllByRole('button', {name: /Open \d{4}-\d{2}-\d{2}/})).toHaveLength(7);
    });

    test('shows a shared success banner after saving and dismisses it after five seconds', () => {
        vi.useFakeTimers();
        try {
            render(<ScheduleTestApp />);
            fireEvent.click(screen.getByText('New'));
            fireEvent.click(screen.getByText('Save editor'));
            expect(screen.getByText('Reservation created.')).toBeInTheDocument();
            act(() => vi.advanceTimersByTime(5000));
            expect(screen.queryByText('Reservation created.')).not.toBeInTheDocument();
        } finally {
            vi.useRealTimers();
        }
    });

    test('filters tables and bookings by Free, Reserved and Occupied', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.tables.mockReturnValue(['free', 'reserved', 'occupied'].map((id) => ({id, label: id, capacity: 4})));
            const base = {bookingType: 'service', organizationId: 'o', venueId: 'v', serviceDate: '2026-06-10',
                startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z', guestId: 'g', guestsCount: 2};
            mocks.schedule.mockReturnValue({data: [{...base, id: 'r', tableId: 'reserved', status: 'pending'},
                {...base, id: 'o', tableId: 'occupied', status: 'checked_in'}]});
            render(<ScheduleTestApp />);
            for (const [status, bookings] of [['Free', ''], ['Reserved', 'r'], ['Occupied', 'o']]) {
                fireEvent.click(screen.getByRole('button', {name: `${status} filter`}));
                expect(screen.getByTestId('grid-tables')).toHaveTextContent(status.toLowerCase());
                expect(screen.getByTestId('grid-bookings').textContent).toBe(bookings);
            }
        } finally {
            clock.mockRestore();
        }
    });

    test('highlights all guest matches without hiding bookings and lists assignments regardless of filters', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.guests.mockReturnValue([{id: 'g', firstName: 'Alex', lastName: 'Lee'}, {id: 'h', firstName: 'Sam', lastName: 'Lee'}]);
            const base = {bookingType: 'service', organizationId: 'o', venueId: 'v', serviceDate: '2026-06-10',
                startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z', guestsCount: 2, status: 'confirmed'};
            mocks.schedule.mockReturnValue({data: [{...base, id: 'a', guestId: 'g', tableId: 't'},
                {...base, id: 'b', guestId: 'g', tableId: null}, {...base, id: 'c', guestId: 'h', tableId: 'other-floor'}]});
            render(<ScheduleTestApp />);
            fireEvent.change(screen.getByPlaceholderText('Search guest name...'), {target: {value: 'alex'}});
            expect(screen.getByTestId('grid-bookings')).toHaveTextContent('a');
            expect(screen.getByTestId('grid-matches')).toHaveTextContent('a,b');
            expect(screen.getByText(/2 matching reservations/)).toHaveAttribute('role', 'status');
            fireEvent.click(screen.getByRole('button', {name: 'Occupied filter'}));
            fireEvent.click(screen.getByRole('button', {name: 'Assign reservations'}));
            const search = screen.getByRole('textbox', {name: 'Search reservations'});
            fireEvent.change(search, {target: {value: 'Sam'}});
            expect(screen.getByRole('button', {name: /Sam Lee/})).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: /Sam Lee/}));
            expect(screen.getByText('Reservation Details')).toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    test('opens the guests and the reservations of the selected day from the cards, and a reservation from the list', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T08:00:00Z'));
        try {
            const base = {bookingType: 'service', guestId: 'g', tableId: 't', status: 'confirmed', createdAt: '2026-06-01T10:00:00Z'};
            mocks.guests.mockReturnValue([{id: 'g', firstName: 'Alex', lastName: 'Lee'}]);
            mocks.schedule.mockReturnValue({data: [
                {...base, id: 'today', serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z', guestsCount: 5},
                {...base, id: 'other-day', serviceDate: '2026-06-11', startsAt: '2026-06-11T13:00:00Z', guestsCount: 3},
            ]});
            render(<ScheduleTestApp />);

            fireEvent.click(screen.getByRole('button', {name: /^Total Guests/}));
            expect(screen.getByRole('dialog')).toHaveTextContent('12:00 · Alex Lee · 5 guests');
            fireEvent.click(screen.getByRole('button', {name: 'Close guests'}));

            fireEvent.click(screen.getByRole('button', {name: /^Reservations/}));
            expect(screen.queryByRole('button', {name: 'Alex Lee, 3 guests, 13:00'})).not.toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Alex Lee, 5 guests, 12:00'}));
            expect(screen.getByText('Reservation Details')).toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    test('opens details for an unassigned booking and routes its table action to the restaurant floor', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.schedule.mockReturnValue({data: [{id: 'booking', bookingType: 'service', organizationId: 'o', venueId: 'v',
                serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z',
                guestId: 'guest', tableId: null, guestsCount: 2, status: 'waiting', createdAt: '2026-06-01T10:00:00Z'}]});
            render(<MemoryRouter initialEntries={['/operations/schedule']}><DrawerContextProvider>
                <Routes><Route path='/operations/schedule' element={<RestaurantSchedulePage />} />
                    <Route path='/operations/reservations/floor/:floorId' element={<FloorDestination />} /></Routes>
            </DrawerContextProvider></MemoryRouter>);
            expect(screen.getByRole('button', {name: 'Assign reservations'})).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Assign reservations'}));
            fireEvent.change(screen.getByRole('textbox', {name: 'Search reservations'}), {target: {value: 'Guest'}});
            fireEvent.click(screen.getByRole('button', {name: /Guest.*2 guests/}));
            expect(screen.getByText('Reservation Details')).toBeInTheDocument();
            expect(screen.getByText('Waiting')).toBeInTheDocument();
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

    test('does not show released service bookings in the schedule or assignment section', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.schedule.mockReturnValue({data: [{id: 'released', bookingType: 'service', organizationId: 'o', venueId: 'v',
                serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z',
                guestId: 'guest', tableId: null, guestsCount: 2, status: 'completed'}]});
            render(<MemoryRouter><DrawerContextProvider><RestaurantSchedulePage /></DrawerContextProvider></MemoryRouter>);
            expect(screen.queryByRole('button', {name: 'Assign reservations'})).not.toBeInTheDocument();
            expect(screen.queryByRole('button', {name: /Guest · 2 guests/})).not.toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    test('views an assigned table on the active floor from booking details', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.schedule.mockReturnValue({data: [{id: 'booking', bookingType: 'service', organizationId: 'o', venueId: 'v',
                serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z',
                guestId: 'guest', tableId: 't', guestsCount: 2, status: 'confirmed', createdAt: '2026-06-01T10:00:00Z'}]});
            render(<MemoryRouter initialEntries={['/operations/schedule']}><DrawerContextProvider>
                <Routes><Route path='/operations/schedule' element={<RestaurantSchedulePage />} />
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

    test('offers unassigned active-event bookings in the picker and opens the event assignment flow', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.events.mockReturnValue({data: [{id: 'event', status: 'confirmed', ...eventTimes(), floorMapSnapshotId: 'snapshot'}]});
            mocks.schedule.mockReturnValue({data: [
                {id: 'waiting-event', bookingType: 'event', eventId: 'event', organizationId: 'o', venueId: 'v',
                    date: '2026-06-10', time: '12:30', guestId: 'guest', tableId: null, guestsCount: 2, status: 'waiting'},
                {id: 'other-event', bookingType: 'event', eventId: 'other', date: '2026-06-10',
                    time: '13:00', guestId: 'other', tableId: null, guestsCount: 4, status: 'waiting'},
            ]});
            render(<MemoryRouter initialEntries={['/operations/schedule']}><DrawerContextProvider>
                <Routes><Route path='/operations/schedule' element={<RestaurantSchedulePage />} />
                    <Route path='/operations/reservations/assign/:id' element={<FloorDestination />} /></Routes>
            </DrawerContextProvider></MemoryRouter>);
            expect(screen.queryByText(/Event reservations without a visible table or arrival time/)).not.toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Assign reservations'}));
            expect(screen.getAllByRole('button', {name: /2 guests/})).toHaveLength(1);
            expect(screen.queryByRole('button', {name: /4 guests/})).not.toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: /2 guests/}));
            expect(screen.getByText('Reservation Details')).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Assign table'}));
            expect(screen.getByTestId('floor-url')).toHaveTextContent('/operations/reservations/assign/waiting-event');
        } finally {
            clock.mockRestore();
        }
    });

    test('keeps event bookings without a usable time in a notice and out of restaurant assignment', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.events.mockReturnValue({data: [{id: 'event', status: 'confirmed', ...eventTimes(), floorMapSnapshotId: 'f'}]});
            mocks.schedule.mockReturnValue({data: [{id: 'event-booking', bookingType: 'event', eventId: 'event',
                organizationId: 'o', venueId: 'v', date: '2026-06-10', time: 'invalid', guestId: 'guest',
                tableId: 't', guestsCount: 2, status: 'confirmed', createdAt: '2026-06-01T10:00:00Z'}]});
            render(<ScheduleTestApp />);
            expect(screen.getByText(/Event reservations without a visible table or arrival time/)).toBeInTheDocument();
            expect(screen.queryByRole('button', {name: 'Assign reservations'})).not.toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    test('checks in an assigned event booking through the event mutation', async () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.events.mockReturnValue({data: [{id: 'event', status: 'confirmed', ...eventTimes(), floorMapSnapshotId: 'f'}]});
            mocks.schedule.mockReturnValue({data: [{id: 'booking', bookingType: 'event', eventId: 'event',
                date: '2026-06-10', time: '12:00', guestId: 'guest', tableId: 't', guestsCount: 2, status: 'confirmed'}]});
            mocks.updateEvent.mockResolvedValue(undefined);
            render(<ScheduleTestApp />);
            fireEvent.click(screen.getByText('Open booking'));
            fireEvent.click(screen.getByRole('button', {name: 'Check'}));
            await waitFor(() => expect(mocks.updateEvent).toHaveBeenCalledWith({reservationId: 'booking', data: {status: 'checked_in'}}));
            expect(mocks.update).not.toHaveBeenCalled();
        } finally {
            clock.mockRestore();
        }
    });

    test('shows Reserved and checks in an assigned service booking from its details', async () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        try {
            mocks.schedule.mockReturnValue({data: [{id: 'booking', bookingType: 'service', organizationId: 'o', venueId: 'v',
                serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z',
                guestId: 'guest', tableId: 't', guestsCount: 2, status: 'pending', createdAt: '2026-06-01T10:00:00Z'}]});
            mocks.update.mockRejectedValueOnce(new Error('Check-in failed')).mockResolvedValueOnce(undefined);
            render(<ScheduleTestApp />);
            fireEvent.click(screen.getByText('Open booking'));
            expect(screen.getByText('Reserved')).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Check'}));
            expect(await screen.findByText('The guests weren’t checked in')).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Check'}));
            await waitFor(() => expect(mocks.update).toHaveBeenLastCalledWith({reservationId: 'booking', data: {status: 'checked_in'}}));
            expect(await screen.findByText('Reservation checked in.')).toBeInTheDocument();
        } finally {
            clock.mockRestore();
        }
    });

    describe('what each scheduler permission allows', () => {
        const {READ, CREATE, UPDATE} = PermissionAction;
        const renderWith = (actions: number[], booking: Record<string, unknown> = {}) => {
            const serviceDate = new Date().toISOString().slice(0, 10);
            mocks.can.mockImplementation((resource: string, action: number) => resource === 'schedule' && actions.includes(action));
            mocks.guests.mockReturnValue([{id: 'guest', firstName: 'Alex', lastName: 'Lee'}]);
            mocks.schedule.mockReturnValue({data: [{id: 'booking', bookingType: 'service', serviceDate,
                startsAt: `${serviceDate}T12:00:00Z`, endsAt: `${serviceDate}T13:00:00Z`,
                guestId: 'guest', tableId: null, guestsCount: 2, status: 'waiting', ...booking}]});
            render(<MemoryRouter initialEntries={['/operations/schedule']}><DrawerContextProvider><Routes>
                <Route path='/operations/schedule' element={<RestaurantSchedulePage />} />
                <Route path='*' element={<FloorDestination />} />
            </Routes></DrawerContextProvider></MemoryRouter>);
        };
        const assignButton = () => screen.getByRole('button', {name: /Assign reservations/});

        test('view only: everything is readable and nothing can be opened, added, assigned or moved', () => {
            renderWith([READ], {id: 'b'});

            expect(screen.getByRole('button', {name: 'New'})).toBeDisabled();
            expect(assignButton()).toBeDisabled();
            expect(screen.queryByRole('button', {name: 'Open booking'})).not.toBeInTheDocument();
            expect(screen.queryByRole('button', {name: /Total guests/i})).not.toBeInTheDocument();
            expect(screen.queryByRole('button', {name: /^Reservations.*\d/i})).not.toBeInTheDocument();
            fireEvent.click(screen.getByText('Move'));
            expect(mocks.update).not.toHaveBeenCalled();
        });

        test('create: adds, moves and assigns, but does not open a reservation', async () => {
            mocks.update.mockResolvedValue(undefined);
            renderWith([READ, CREATE], {id: 'b'});

            expect(screen.getByRole('button', {name: 'New'})).toBeEnabled();
            expect(screen.queryByRole('button', {name: 'Open booking'})).not.toBeInTheDocument();
            fireEvent.click(screen.getByText('Move'));
            await waitFor(() => expect(mocks.update).toHaveBeenCalled());

            fireEvent.click(assignButton());
            fireEvent.click(await screen.findByText(/Alex Lee/));
            expect(await screen.findByText('Floor destination')).toBeInTheDocument();
            expect(screen.getByTestId('floor-state').textContent).toContain('"reservationId":"b"');
        });

        test('create: explains why a guest who already arrived cannot be assigned', async () => {
            renderWith([READ, CREATE], {status: 'checked_in'});
            fireEvent.click(assignButton());
            fireEvent.click(await screen.findByText(/Alex Lee/));

            const explanation = (await screen.findByText(/already arrived/)).closest('[role="alert"], .MuiPaper-root') as HTMLElement;

            fireEvent.click(within(explanation).getByRole('button', {name: 'Close'}));
            expect(screen.queryByText(/already arrived/)).not.toBeInTheDocument();
            expect(screen.queryByText('Floor destination')).not.toBeInTheDocument();
        });

        test('update: opens a reservation, which is edited and deleted elsewhere', () => {
            renderWith([READ, CREATE, UPDATE, PermissionAction.DELETE], {tableId: 't', status: 'pending'});
            fireEvent.click(screen.getByRole('button', {name: 'Open booking'}));

            expect(screen.getByRole('button', {name: 'Check'})).toBeInTheDocument();
            expect(screen.queryByRole('button', {name: /edit|delete/i})).not.toBeInTheDocument();
        });
    });

    test('lists the day instead of the grid on a phone, and assigns a table from it', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        const viewport = asPhone();
        try {
            const day = {bookingType: 'service', organizationId: 'o', venueId: 'v', serviceDate: '2026-06-10', guestsCount: 2};
            mocks.tables.mockReturnValue([{id: 't', label: 'T1', capacity: 4}, {id: 'upper', label: 'T2', capacity: 2, level: 2}]);
            mocks.guests.mockReturnValue([{id: 'ada', firstName: 'Ada', lastName: 'Lee'}, {id: 'sam', firstName: 'Sam', lastName: 'Roe'}]);
            mocks.schedule.mockReturnValue({data: [
                {...day, id: 'dinner', guestId: 'ada', tableId: 't', status: 'confirmed', startsAt: '2026-06-10T18:00:00Z'},
                {...day, id: 'waiting', guestId: 'sam', tableId: null, status: 'waiting', startsAt: '2026-06-10T19:00:00Z'},
            ]});
            render(<MemoryRouter initialEntries={['/operations/schedule']}><DrawerContextProvider><Routes>
                <Route path='/operations/schedule' element={<RestaurantSchedulePage />} />
                <Route path='*' element={<FloorDestination />} />
            </Routes></DrawerContextProvider></MemoryRouter>);

            expect(screen.queryByTestId('grid-tables')).not.toBeInTheDocument();
            expect(screen.getByRole('button', {name: 'Ada Lee, 2 guests, 18:00'})).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: /Needs a table/}));
            fireEvent.click(screen.getByRole('button', {name: 'Sam Roe, 2 guests, 19:00'}));
            fireEvent.click(screen.getByRole('button', {name: 'Assign table'}));
            expect(screen.getByTestId('floor-state')).toHaveTextContent('"reservationId":"waiting"');
        } finally {
            viewport.mockRestore();
            clock.mockRestore();
        }
    });

    test('opens the booking editor on a phone without needing a grid or a floor map', () => {
        const viewport = asPhone();
        try {
            mocks.floor.mockReturnValue({data: null});
            render(<ScheduleTestApp />);
            fireEvent.click(screen.getByRole('button', {name: 'Add Reservation'}));
            expect(screen.getByText('Editor open')).toBeInTheDocument();
        } finally {
            viewport.mockRestore();
        }
    });

    test('filters the phone list by guest and keeps the filters open while another date loads', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-10T12:00:00Z'));
        const viewport = asPhone();
        try {
            const day = {bookingType: 'service', serviceDate: '2026-06-10', guestsCount: 2, tableId: 't', status: 'confirmed'};
            mocks.guests.mockReturnValue([{id: 'ada', firstName: 'Ada', lastName: 'Lee'}, {id: 'sam', firstName: 'Sam', lastName: 'Roe'}]);
            mocks.schedule.mockImplementation((_org: string, _venue: string, from: string) => from === '2026-06-11' ? {data: undefined, isLoading: true} : {data: [
                {...day, id: 'ada', guestId: 'ada', startsAt: '2026-06-10T18:00:00Z'}, {...day, id: 'sam', guestId: 'sam', startsAt: '2026-06-10T19:00:00Z'},
            ]});
            render(<ScheduleTestApp />);
            fireEvent.click(screen.getByTestId('schedule-filters-open'));
            const sheet = within(screen.getByRole('dialog', {name: 'Scheduler Filters'}));
            fireEvent.change(sheet.getByRole('textbox'), {target: {value: 'sam'}});

            expect(screen.getByText('Sam Roe')).toBeInTheDocument();
            expect(screen.queryByText('Ada Lee')).not.toBeInTheDocument();
            fireEvent.click(screen.getByText('Clear search'));
            expect(screen.getByText('Ada Lee')).toBeInTheDocument();

            fireEvent.click(sheet.getByRole('button', {name: '2026-06-10'}));
            expect(screen.queryByText('Ada Lee')).not.toBeInTheDocument();
            expect(sheet.getByRole('button', {name: '2026-06-11'})).toBeInTheDocument();
        } finally {
            viewport.mockRestore();
            clock.mockRestore();
        }
    });

    test('opens and closes navigation from the header', () => {
        render(<ScheduleTestApp />);
        const menu = screen.getByRole('button', {name: 'Open navigation'});
        fireEvent.click(menu);
        expect(screen.getByTestId('drawer-state')).toHaveTextContent('true');
        fireEvent.click(menu);
        expect(screen.getByTestId('drawer-state')).toHaveTextContent('false');
    });

    test('hides the bottom bar while the reservation form is open so its buttons stay reachable', () => {
        const hideBar = vi.fn();

        mocks.venue.mockReturnValue({data: {id: 'v', active: true, timeZone: 'UTC'}});
        render(<HideBottomBarContext value={hideBar}><ScheduleTestApp /></HideBottomBarContext>);
        expect(hideBar).toHaveBeenLastCalledWith(false);
        fireEvent.click(screen.getByText('New'));
        expect(screen.getByText('Editor open')).toBeInTheDocument();
        expect(hideBar).toHaveBeenLastCalledWith(true);
        fireEvent.click(screen.getByText('Save editor'));
        expect(hideBar).toHaveBeenLastCalledWith(false);
    });

    test('opens the previous service date during an overnight service', () => {
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-06-11T01:00:00Z'));
        try {
            mocks.venue.mockReturnValue({data: {id: 'v', active: true, timeZone: 'UTC',
                serviceHours: {wednesday: [{opens: '18:00', closes: '02:00'}]}}});
            render(<ScheduleTestApp />);
            expect(mocks.schedule).toHaveBeenCalledWith('o', 'v', '2026-06-10', '2026-06-11',
                {enabled: true, context: undefined});
        } finally {
            clock.mockRestore();
        }
    });

    test('reports failed moves and allows bookings with a device timezone warning', async () => {
        const today = new Date().toISOString().slice(0, 10);
        mocks.schedule.mockReturnValue({data: [{id: 'b', bookingType: 'service', serviceDate: today,
            startsAt: `${today}T00:00:00Z`, tableId: 't', status: 'confirmed', guestsCount: 2}]});
        mocks.update.mockRejectedValue(new FirestoreServiceError('reservation/table-conflict', 'x'));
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
