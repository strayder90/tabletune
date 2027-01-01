import {act, fireEvent, render as renderComponent, screen, waitFor} from '@testing-library/react';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {createWrapper} from '@/hooks/__tests__/testUtils';
import {SLOW_SAVE_MS} from '@/hooks/useLeavableSave';
import {ChangedMeanwhileError, FirestoreServiceError} from '@/services/errors';
import {UnconfirmedReservationError} from '@/services/reservation-transactions';
import ScheduleReservationEditor from '@modules/reservations/schedule/components/ScheduleReservationEditor';
import type {Event, GuestProfile, Reservation, ServiceReservation, VenueServiceHours} from '@/types/firestore';

function render(component: React.ReactElement) {
    const QueryWrapper = createWrapper();

    return renderComponent(component, {wrapper: ({children}) => <QueryWrapper><LocalizationProvider dateAdapter={AdapterDayjs}>{children}</LocalizationProvider></QueryWrapper>});
}

const mocks = vi.hoisted(() => ({create: vi.fn(), update: vi.fn(), remove: vi.fn(), guest: vi.fn(), updateGuest: vi.fn(), scheduled: [] as ServiceReservation[], scheduledFailed: false,
    isCreating: false, find: vi.fn(), updateEvent: vi.fn(), eventGuests: [] as Reservation[], canUpdate: true,
    bookingGuests: {data: undefined as GuestProfile[] | undefined, isLoading: false, isPlaceholderData: false}}));
vi.mock('@/hooks/useReservationAccess', () => ({useReservationAccess: () => ({canUpdate: mocks.canUpdate})}));
vi.mock('@/hooks/reservations.hooks', () => ({
    useCreateServiceReservation: () => ({mutateAsync: mocks.create, isPending: mocks.isCreating}),
    useDeleteServiceReservation: () => ({mutateAsync: mocks.remove, isPending: false}),
    useUpdateServiceReservation: () => ({mutateAsync: mocks.update, isPending: false}),
    useUpdateReservation: () => ({mutateAsync: mocks.updateEvent, isPending: false}),
    useReservationsByEvent: (eventId: string | null) => ({data: eventId ? mocks.eventGuests : undefined, isLoading: false, isError: false}),
    useServiceReservations: () => ({data: mocks.scheduled, isLoading: false, isError: mocks.scheduledFailed}),
}));
vi.mock('@/services/reservation-transactions', async (original) => ({
    ...await original<typeof import('@/services/reservation-transactions')>(), findUnconfirmedReservation: mocks.find,
}));
vi.mock('@/hooks/guests.hooks', () => ({
    useFindOrCreateGuest: () => ({mutateAsync: mocks.guest, isPending: false}),
    useUpdateGuest: () => ({mutateAsync: mocks.updateGuest, isPending: false}),
    useGuestProfiles: () => mocks.bookingGuests,
}));
vi.mock('@modules/app/components/FormTimePicker', () => ({
    default: ({label, value, onChange, options}: {label: string; value: string; onChange: (value: string) => void; options: {helperText?: string}}) => (
        <>
            <input aria-label={label} type='time' value={value} onChange={(event) => onChange(event.target.value)} />
            {options.helperText && <p>{label}: {options.helperText}</p>}
        </>
    ),
}));
vi.mock('@mui/x-date-pickers/DatePicker', () => ({
    DatePicker: ({label, value, onChange, format}: {label: string; format: string; value: {format: (format: string) => string} | null;
        onChange: (value: {isValid: () => boolean; format: () => string} | null) => void}) => (
        <input aria-label={label} data-format={format} type='date' value={value?.format('YYYY-MM-DD') ?? ''} onChange={(event) => {
            const date = event.target.value;

            onChange(date ? {isValid: () => true, format: () => date} : null);
        }} />
    ),
}));

const existing: ServiceReservation = {
    id: 'b', organizationId: 'o', venueId: 'v', bookingType: 'service', bookingSource: 'schedule', guestId: 'g', tableId: null,
    status: 'confirmed', guestsCount: 2, deposit: 0, depositCurrency: '', notes: '', tag: null,
    reservedBy: 'u', createdBy: 'u', createdAt: '', updatedAt: '', serviceDate: '2026-06-10',
    startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z',
};
function openDaily(opens: string, closes: string): VenueServiceHours {
    const day = [{opens, closes}];

    return {monday: day, tuesday: day, wednesday: day, thursday: day, friday: day, saturday: day, sunday: day};
}

const props = {
    serviceHours: openDaily('08:00', '04:00'),
    organizationId: 'o', venueId: 'v', userId: 'u', serviceDate: '2026-06-10', timeZone: 'UTC', defaultTime: '12:00',
    tables: [{id: 't', label: 'T1', capacity: 4}],
    guests: [{id: 'g', firstName: 'Alex', lastName: 'Smith', phoneNumber: '+15551234567', email: 'alex@example.com'} as never],
    operators: [{id: 'u', label: 'Operator'}],
};

function enterGuest() {
    fireEvent.change(screen.getByLabelText(/First Name/), {target: {value: 'Ada'}});
    fireEvent.change(screen.getByLabelText(/Last Name/), {target: {value: 'Lovelace'}});
    fireEvent.change(screen.getByLabelText('Phone Number'), {target: {value: '+15559876543'}});
    fireEvent.change(screen.getByLabelText('Email'), {target: {value: 'ada@example.com'}});
}

describe('ScheduleReservationEditor', () => {
    test('confirms deletion from edit and keeps the editor open on failure', async () => {
        const close = vi.fn();
        mocks.remove.mockRejectedValueOnce(new Error('Delete failed')).mockResolvedValueOnce(undefined);
        render(<ScheduleReservationEditor {...props} bookingSource='list' reservation={existing} canDelete onClose={close} />);
        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
        expect(screen.getByText('Delete Reservation?')).toBeInTheDocument();
        const confirm = screen.getByRole('button', {name: 'Delete'});
        fireEvent.click(confirm);
        await screen.findByText('The reservation wasn’t deleted');
        expect(close).not.toHaveBeenCalled();
        fireEvent.click(confirm);
        await waitFor(() => expect(close).toHaveBeenCalled());
        expect(mocks.remove).toHaveBeenCalledWith(existing.id);
    });

    test('displays the work date in day/month/year format and retains the ISO value', () => {
        render(<ScheduleReservationEditor {...props} onClose={vi.fn()} />);
        const date = screen.getByLabelText('Work date');

        expect(date).toHaveAttribute('data-format', expect.stringMatching(/^DD\/MM/));
        expect(date).toHaveValue('2026-06-10');
        fireEvent.change(date, {target: {value: '2026-12-31'}});
        expect(date).toHaveValue('2026-12-31');
    });

    test('saves the selected schedule tag with the default waiting status', async () => {
        render(<ScheduleReservationEditor {...props} onClose={vi.fn()} />);
        expect(screen.getByText('Add to Wait List')).toBeInTheDocument();
        expect(screen.getByText('Wait List — No table assigned')).toBeInTheDocument();
        enterGuest();
        expect(screen.queryByRole('combobox', {name: 'Status'})).not.toBeInTheDocument();
        fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Tag'}));
        fireEvent.click(screen.getByRole('option', {name: 'VIP'}));
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({tag: 'VIP', status: 'waiting'})));
    });

    test('shows one tag in place of status and saves new restaurant list bookings as waiting', async () => {
        render(<ScheduleReservationEditor {...props} bookingSource='list' onClose={vi.fn()} />);
        expect(screen.getByText('Add to Wait List')).toBeInTheDocument();
        expect(screen.getByText('Wait List — No table assigned')).toBeInTheDocument();
        enterGuest();
        const tag = screen.getByRole('combobox', {name: 'Tag'});
        expect(screen.getAllByRole('combobox', {name: 'Tag'})).toHaveLength(1);
        expect(screen.queryByRole('combobox', {name: 'Status'})).not.toBeInTheDocument();
        expect(tag.compareDocumentPosition(screen.getByRole('combobox', {name: 'Reserved by'})) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        fireEvent.mouseDown(tag);
        fireEvent.click(screen.getByRole('option', {name: 'Birthday'}));
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({tag: 'Birthday', status: 'waiting', tableId: null, bookingSource: 'list'})));
    });

    test('saves a tag from the floor add form above the status and reserved-by controls', async () => {
        render(<ScheduleReservationEditor {...props} bookingSource='floor' initialTableId='t' onClose={vi.fn()} />);
        enterGuest();
        const tag = screen.getByRole('combobox', {name: 'Tag'});

        expect(tag.compareDocumentPosition(screen.getByRole('combobox', {name: 'Status'})) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(tag.compareDocumentPosition(screen.getByRole('combobox', {name: 'Reserved by'})) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        fireEvent.mouseDown(tag);
        fireEvent.click(screen.getByRole('option', {name: 'Celebration'}));
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
            tag: 'Celebration', tableId: 't', status: 'pending', bookingSource: 'floor',
        })));
    });

    test.each([['No tag', null], ['Birthday', 'Birthday']] as const)('preselects and saves %s in the floor edit form', async (label, value) => {
        render(<ScheduleReservationEditor {...props} bookingSource='floor' initialTableId='t'
            reservation={{...existing, tableId: 't', tag: 'VIP'}} onClose={vi.fn()} />);
        const tag = screen.getByRole('combobox', {name: 'Tag'});
        const save = screen.getByRole('button', {name: 'Save'});

        expect(screen.getByText('Edit Reservation')).toBeInTheDocument();
        expect(screen.queryByText('Wait List — No table assigned')).not.toBeInTheDocument();
        expect(tag).toHaveTextContent('VIP');
        expect(save).toBeDisabled();
        fireEvent.mouseDown(tag);
        fireEvent.click(screen.getByRole('option', {name: 'No tag'}));
        expect(save).toBeEnabled();
        fireEvent.mouseDown(tag);
        fireEvent.click(screen.getByRole('option', {name: 'VIP'}));
        expect(save).toBeDisabled();
        fireEvent.mouseDown(tag);
        fireEvent.click(screen.getByRole('option', {name: label}));
        fireEvent.click(save);
        await waitFor(() => expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({
            reservationId: existing.id, data: expect.objectContaining({tag: value, status: 'confirmed', tableId: 't'}),
        })));
    });

    test.each([['No tag', null], ['Birthday', 'Birthday']] as const)('preselects and saves %s in the restaurant list edit form', async (label, value) => {
        render(<ScheduleReservationEditor {...props} bookingSource='list'
            reservation={{...existing, tableId: 't', status: 'checked_in', tag: 'VIP'}} onClose={vi.fn()} />);
        const tag = screen.getByRole('combobox', {name: 'Tag'});
        const save = screen.getByRole('button', {name: 'Save'});

        expect(tag).toHaveTextContent('VIP');
        expect(screen.getAllByRole('combobox', {name: 'Tag'})).toHaveLength(1);
        expect(screen.queryByRole('combobox', {name: 'Status'})).not.toBeInTheDocument();
        expect(tag.compareDocumentPosition(screen.getByRole('combobox', {name: 'Reserved by'})) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(save).toBeDisabled();
        fireEvent.mouseDown(tag);
        fireEvent.click(screen.getByRole('option', {name: label}));
        expect(save).toBeEnabled();
        fireEvent.mouseDown(tag);
        fireEvent.click(screen.getByRole('option', {name: 'VIP'}));
        expect(save).toBeDisabled();
        fireEvent.mouseDown(tag);
        fireEvent.click(screen.getByRole('option', {name: label}));
        fireEvent.click(save);
        await waitFor(() => expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({
            reservationId: existing.id, data: expect.objectContaining({tag: value, status: 'checked_in', tableId: 't'}),
        })));
    });

    test('preserves an existing overnight booking without a following-day control', async () => {
        render(<ScheduleReservationEditor {...props} reservation={{...existing, startsAt: '2026-06-11T00:30:00Z',
            endsAt: '2026-06-11T01:30:00Z'}} onClose={vi.fn()} />);
        expect(screen.queryByText('Starts the following day')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Notes'), {target: {value: 'Late service'}});
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        await waitFor(() => expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({data: expect.objectContaining({
            startsAt: '2026-06-11T00:30:00.000Z', endsAt: '2026-06-11T01:30:00.000Z',
        })})));
    });

    test('retains the status control and existing tag when editing a schedule booking', async () => {
        render(<ScheduleReservationEditor {...props} reservation={{...existing, tag: 'VIP', status: 'checked_in'}} onClose={vi.fn()} />);
        const save = screen.getByRole('button', {name: 'Save'});
        const status = screen.getByRole('combobox', {name: 'Status'});

        expect(save).toBeDisabled();
        expect(screen.queryByRole('combobox', {name: 'Tag'})).not.toBeInTheDocument();
        fireEvent.mouseDown(status);
        fireEvent.click(screen.getByRole('option', {name: 'Free'}));
        fireEvent.click(save);
        await waitFor(() => expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({
            reservationId: existing.id, data: expect.objectContaining({tag: 'VIP', status: 'completed', tableId: null}),
        })));
    });
    afterEach(() => { vi.useRealTimers(); });
    beforeEach(() => {
        vi.useFakeTimers({toFake: ['Date'], now: Date.parse('2026-06-10T11:30:00Z')});
        vi.resetAllMocks();
        mocks.scheduled = [];
        mocks.bookingGuests = {data: props.guests, isLoading: false, isPlaceholderData: false};
        mocks.scheduledFailed = false;
        mocks.update.mockResolvedValue(undefined);
        mocks.updateGuest.mockResolvedValue(undefined);
        mocks.create.mockResolvedValue('new');
        mocks.guest.mockResolvedValue('new-guest');
    });

    test.each([
        ['at first', {data: undefined, isLoading: true, isPlaceholderData: false}],
        ['when a colleague adds a guest', {data: [], isLoading: false, isPlaceholderData: true}],
    ])('lets nobody be chosen from the wait list before the names are loaded, %s', (_when, known) => {
        mocks.scheduled = [{...existing, status: 'waiting'}];
        mocks.bookingGuests = known;
        const editor = () => <ScheduleReservationEditor {...props} guests={[]} bookingSource='floor' initialTableId='t' onClose={vi.fn()} />;
        const {rerender} = render(editor());

        fireEvent.click(screen.getByRole('switch'));
        fireEvent.change(screen.getByRole('combobox', {name: 'Guest name'}), {target: {value: 'A'}});
        expect(screen.queryByRole('option')).not.toBeInTheDocument();

        mocks.bookingGuests = {data: props.guests, isLoading: false, isPlaceholderData: false};
        rerender(editor());
        expect(screen.getByRole('option', {name: /^Alex/})).toBeInTheDocument();
    });

    test('keeps the phone and email of a guest whose profile arrives only after they were chosen', async () => {
        const close = vi.fn();
        const editor = () => <ScheduleReservationEditor {...props} initialTableId='t' onClose={close} />;

        mocks.scheduled = [{...existing, status: 'waiting'}];
        mocks.bookingGuests = {data: undefined, isLoading: false, isPlaceholderData: false};
        const {rerender} = render(editor());

        fireEvent.click(screen.getByRole('switch'));
        fireEvent.change(screen.getByRole('combobox', {name: 'Guest name'}), {target: {value: 'Guest'}});
        fireEvent.click(screen.getByRole('option', {name: /^Guest/}));
        mocks.bookingGuests = {data: props.guests, isLoading: false, isPlaceholderData: false};
        rerender(editor());
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));

        await waitFor(() => expect(close).toHaveBeenCalledOnce());
        expect(mocks.update).toHaveBeenCalled();
        expect(mocks.updateGuest).not.toHaveBeenCalled();
    });

    test('creates an unassigned schedule booking with visible contact fields', async () => {
        const close = vi.fn();

        render(<ScheduleReservationEditor {...props} onClose={close} />);
        expect(screen.queryByRole('combobox', {name: 'Table'})).not.toBeInTheDocument();
        expect(screen.queryByRole('combobox', {name: 'Guest name'})).not.toBeInTheDocument();
        enterGuest();
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        await waitFor(() => expect(close).toHaveBeenCalledOnce());
        expect(mocks.guest).toHaveBeenCalledWith({organizationId: 'o', firstName: 'Ada', lastName: 'Lovelace', phoneNumber: '+15559876543', email: 'ada@example.com'});
        expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({guestId: 'new-guest', tableId: null, bookingSource: 'schedule'}));
    });

    test('offers scheduled reservations only when one still needs a table that day', () => {
        const switchControl = () => screen.queryByRole('switch', {name: 'Add scheduled reservation'});
        const open = () => render(<ScheduleReservationEditor {...props} initialTableId='t' onClose={vi.fn()} />);

        const none = open();
        expect(switchControl()).not.toBeInTheDocument();
        none.unmount();

        mocks.scheduled = [{...existing, tableId: 'other'}, {...existing, id: 'gone', status: 'completed'}, {...existing, id: 'tomorrow', serviceDate: '2026-06-11'}];
        const seated = open();
        expect(switchControl()).not.toBeInTheDocument();
        seated.unmount();

        mocks.scheduled = [{...existing, status: 'waiting'}];
        const waiting = open();
        expect(switchControl()).toBeInTheDocument();
        waiting.unmount();

        mocks.scheduled = [];
        mocks.scheduledFailed = true;
        open();
        fireEvent.click(switchControl()!);
        expect(screen.getByText('Unable to load scheduled reservations.')).toBeInTheDocument();
    });

    test('leaves out day-to-day guests an hour after they were due, but keeps the one who is being seated', () => {
        const due = (id: string, time: string) => ({...existing, id, startsAt: `2026-06-10T${time}:00Z`});

        vi.setSystemTime(Date.parse('2026-06-10T12:59:45Z'));
        mocks.scheduled = [due('gone', '11:59'), due('late', '12:00'), due('soon', '14:00')];
        const editor = () => <ScheduleReservationEditor {...props} initialTableId='t' onClose={vi.fn()} />;
        const view = render(editor());
        const offered = () => {
            fireEvent.mouseDown(screen.getByRole('combobox', {name: /Guest name/}));

            return screen.getAllByRole('option').map((option) => option.textContent?.match(/\d\d:\d\d/)?.[0]);
        };

        fireEvent.click(screen.getByRole('switch', {name: 'Add scheduled reservation'}));
        expect(offered()).toEqual(['12:00', '14:00']);
        fireEvent.click(screen.getByRole('option', {name: /12:00/}));
        vi.setSystemTime(Date.parse('2026-06-10T13:00:00Z'));
        act(() => { document.dispatchEvent(new Event('visibilitychange')); });
        expect(screen.getByRole('button', {name: 'Create'})).toBeEnabled();

        // Whoever opens the form now is not offered them any more.
        view.unmount();
        render(editor());
        fireEvent.click(screen.getByRole('switch', {name: 'Add scheduled reservation'}));
        expect(offered()).toEqual(['14:00']);
    });

    test('assigns the selected scheduled booking without creating another', async () => {
        mocks.scheduled = [{...existing, id: 'list', bookingSource: 'list', startsAt: '2026-06-10T12:30:00Z', guestsCount: 3}, {...existing, status: 'waiting'}, {...existing, id: 'assigned', tableId: 'other'}];
        const close = vi.fn();

        render(<ScheduleReservationEditor {...props} initialTableId='t' onClose={close} />);
        expect(screen.getByText('Table —')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('switch', {name: 'Add scheduled reservation'}));
        expect(screen.getByRole('button', {name: 'Create'})).toBeDisabled();
        expect(screen.queryByLabelText(/First Name/)).not.toBeInTheDocument();
        fireEvent.change(screen.getByRole('combobox', {name: 'Guest name'}), {target: {value: 'Alex'}});
        expect((await screen.findAllByRole('option')).map((option) => option.textContent))
            .toEqual(['Alex Smith12:00 · 2 guests', 'Alex Smith12:30 · 3 guests']);
        fireEvent.click(screen.getByRole('option', {name: /^Alex Smith.*12:00/}));
        expect(screen.queryByLabelText(/First Name/)).not.toBeInTheDocument();
        expect(screen.getByLabelText('Phone Number')).toHaveValue('+15551234567');
        expect(screen.getByRole('button', {name: 'Create'})).toBeEnabled();
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        await waitFor(() => expect(close).toHaveBeenCalledOnce());
        expect(mocks.create).not.toHaveBeenCalled();
        expect(mocks.guest).not.toHaveBeenCalled();
        expect(mocks.update).toHaveBeenCalledWith({seen: expect.objectContaining({id: 'b'}), reservationId: 'b', assignScheduled: {organizationId: 'o', venueId: 'v'},
            data: expect.objectContaining({tableId: 't', serviceDate: '2026-06-10', status: 'confirmed'})});
    });

    describe('with an event on the same day', () => {
        const party = {id: 'party', name: 'Party Night', startDate: '2026-06-10T21:00:00', endDate: ''} as Event;
        const eventGuest = {
            id: 'e1', organizationId: 'o', venueId: 'v', eventId: 'party', guestId: 'g', tableId: null, status: 'waiting', guestsCount: 6,
            notes: 'Bar side', tag: null, reservedBy: 'u', createdBy: 'u', createdAt: '', date: '2026-06-10', time: '21:30',
        } as unknown as Reservation;
        const openList = () => {
            fireEvent.click(screen.getByRole('switch', {name: 'Add scheduled reservation'}));
            fireEvent.change(screen.getByRole('combobox', {name: 'Guest name'}), {target: {value: 'Alex'}});
        };

        beforeEach(() => {
            mocks.updateEvent.mockReset();
            mocks.scheduled = [{...existing, status: 'waiting'}];
            mocks.eventGuests = [eventGuest, {...eventGuest, id: 'seated', tableId: 'other'}];
        });

        test('lists the guests of both and seats an event guest as a guest of the event', async () => {
            const close = vi.fn();
            render(<ScheduleReservationEditor {...props} initialTableId='t' seatableEvent={party} seatableEventDate='2026-06-10' onClose={close} />);
            openList();

            expect(screen.getAllByRole('option').map((option) => option.textContent))
                .toEqual(['Alex Smith12:00 · 2 guests', 'Alex Smith21:30 · 6 guests']);
            expect(screen.getByText('Day to day')).toBeInTheDocument();
            expect(screen.getByText('Event')).toBeInTheDocument();

            fireEvent.click(screen.getByRole('option', {name: /21:30/}));
            expect(screen.queryByLabelText('Ends')).not.toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Create'}));

            await waitFor(() => expect(close).toHaveBeenCalledOnce());
            expect(mocks.updateEvent).toHaveBeenCalledWith({
                seen: expect.objectContaining({id: 'e1'}),
                reservationId: 'e1',
                data: {tableId: 't', status: 'confirmed', guestsCount: 6, notes: 'Bar side', reservedBy: 'u', date: '2026-06-10', time: '21:30'},
                assignScheduled: {organizationId: 'o', venueId: 'v', eventId: 'party'},
            });
            expect(mocks.update).not.toHaveBeenCalled();
            expect(mocks.create).not.toHaveBeenCalled();
        });

        test('a guest of an event keeps what is changed while they are seated: time, tag and a booking from before there were notes', async () => {
            mocks.eventGuests = [{...eventGuest, notes: undefined as unknown as string}];
            render(<ScheduleReservationEditor {...props} initialTableId='t' seatableEvent={party} seatableEventDate='2026-06-10' onClose={vi.fn()} />);
            openList();
            fireEvent.click(screen.getByRole('option', {name: /21:30/}));
            fireEvent.change(screen.getByLabelText('Time'), {target: {value: '22:15'}});
            fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Tag'}));
            fireEvent.click(screen.getByRole('option', {name: 'VIP'}));
            fireEvent.click(screen.getByRole('button', {name: 'Create'}));
            await waitFor(() => expect(mocks.updateEvent).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({date: '2026-06-10', time: '22:15', tag: 'VIP', notes: ''}),
            })));
        });

        test('seats a guest of an event after midnight on the work date before', async () => {
            mocks.eventGuests = [{...eventGuest, date: '2026-06-11', time: '01:30'}];
            render(<ScheduleReservationEditor {...props} initialTableId='t' seatableEventDate='2026-06-10' onClose={vi.fn()}
                seatableEvent={{...party, startDate: '2026-06-11T01:00:00', endDate: '2026-06-11T08:00:00'}} />);
            openList();
            fireEvent.click(screen.getByRole('option', {name: /01:30/}));
            fireEvent.click(screen.getByRole('button', {name: 'Create'}));

            await waitFor(() => expect(mocks.updateEvent).toHaveBeenCalledWith(expect.objectContaining({
                reservationId: 'e1', data: expect.objectContaining({date: '2026-06-11', time: '01:30'}),
            })));
        });

        test('leaves event guests out on another day', () => {
            render(<ScheduleReservationEditor {...props} initialTableId='t' seatableEvent={party} seatableEventDate='2026-06-11' onClose={vi.fn()} />);
            openList();

            expect(screen.getAllByRole('option')).toHaveLength(1);
        });

        test('offers nobody without the right to change reservations', () => {
            mocks.canUpdate = false;
            render(<ScheduleReservationEditor {...props} initialTableId='t' seatableEvent={party} seatableEventDate='2026-06-10' onClose={vi.fn()} />);
            mocks.canUpdate = true;

            expect(screen.queryByRole('switch', {name: 'Add scheduled reservation'})).not.toBeInTheDocument();
        });
    });

    test('requires an eligible scheduled booking even after the selection changes availability', () => {
        mocks.scheduled = [existing, {...existing, id: 'foreign', venueId: 'other'}, {...existing, id: 'closed', status: 'cancelled'}];
        const view = render(<ScheduleReservationEditor {...props} initialTableId='t' onClose={vi.fn()} />);

        fireEvent.click(screen.getByRole('switch', {name: 'Add scheduled reservation'}));
        const guest = screen.getByRole('combobox', {name: 'Guest name'});
        const submit = screen.getByRole('button', {name: 'Create'});

        expect(guest).toBeRequired();
        expect(submit).toBeDisabled();
        fireEvent.change(guest, {target: {value: 'Alex'}});
        expect(screen.getAllByRole('option')).toHaveLength(1);
        fireEvent.click(screen.getByRole('option', {name: /Alex Smith/}));
        expect(submit).toBeEnabled();
        mocks.scheduled = [{...existing, tableId: 'other'}];
        view.rerender(<ScheduleReservationEditor {...props} initialTableId='t' onClose={vi.fn()} />);
        expect(submit).toBeDisabled();
    });

    test('restores the manual draft when scheduled selection is turned off', () => {
        mocks.scheduled = [existing];
        render(<ScheduleReservationEditor {...props} initialTableId='t' onClose={vi.fn()} />);
        enterGuest();
        fireEvent.click(screen.getByRole('switch', {name: 'Add scheduled reservation'}));
        fireEvent.change(screen.getByRole('combobox', {name: 'Guest name'}), {target: {value: 'Alex'}});
        fireEvent.click(screen.getByRole('option', {name: /Alex Smith/}));
        fireEvent.click(screen.getByRole('switch', {name: 'Add scheduled reservation'}));
        expect(screen.getByLabelText(/First Name/)).toHaveValue('Ada');
        expect(screen.getByLabelText('Email')).toHaveValue('ada@example.com');
        expect(screen.queryByRole('combobox', {name: 'Guest name'})).not.toBeInTheDocument();
        expect(screen.queryByRole('combobox', {name: 'Table'})).not.toBeInTheDocument();
    });

    test('does not update guest details when assigning the booking fails', async () => {
        mocks.scheduled = [existing];
        mocks.update.mockRejectedValue(new Error('Already assigned'));
        render(<ScheduleReservationEditor {...props} initialTableId='t' onClose={vi.fn()} />);
        fireEvent.click(screen.getByRole('switch', {name: 'Add scheduled reservation'}));
        fireEvent.change(screen.getByRole('combobox', {name: 'Guest name'}), {target: {value: 'Alex'}});
        fireEvent.click(screen.getByRole('option', {name: /Alex Smith/}));
        fireEvent.change(screen.getByLabelText('Phone Number'), {target: {value: '+15550000000'}});
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        expect(await screen.findByText('The table wasn’t assigned')).toBeInTheDocument();
        expect(mocks.updateGuest).not.toHaveBeenCalled();
        expect(mocks.create).not.toHaveBeenCalled();
    });

    test('can retry guest details after assignment removes the booking from the eligible list', async () => {
        mocks.scheduled = [existing];
        mocks.updateGuest.mockRejectedValueOnce(new Error('Guest update failed'));
        const close = vi.fn();
        const view = render(<ScheduleReservationEditor {...props} initialTableId='t' onClose={close} />);

        fireEvent.click(screen.getByRole('switch', {name: 'Add scheduled reservation'}));
        fireEvent.change(screen.getByRole('combobox', {name: 'Guest name'}), {target: {value: 'Alex'}});
        fireEvent.click(screen.getByRole('option', {name: /Alex Smith/}));
        fireEvent.change(screen.getByLabelText('Phone Number'), {target: {value: '+15550000000'}});
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        expect(await screen.findByText('Guest details weren’t saved')).toBeInTheDocument();
        mocks.scheduled = [];
        view.rerender(<ScheduleReservationEditor {...props} initialTableId='t' onClose={close} />);
        expect(screen.getByRole('switch', {name: 'Add scheduled reservation'})).toBeDisabled();
        expect(screen.getByRole('button', {name: 'Create'})).toBeEnabled();
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        await waitFor(() => expect(close).toHaveBeenCalledOnce());
        expect(mocks.update).toHaveBeenCalledTimes(2);
        expect(mocks.update.mock.calls[1]?.[0]).not.toHaveProperty('assignScheduled');
        expect(mocks.create).not.toHaveBeenCalled();
    });

    test('tells the page that the reservation is being saved, and takes it back only when it was not saved', async () => {
        const onSavingChange = vi.fn();
        const close = vi.fn();
        mocks.update.mockRejectedValueOnce(new Error('Offline')).mockResolvedValue(undefined);
        mocks.updateGuest.mockRejectedValueOnce(new Error('Offline')).mockResolvedValue(undefined);
        render(<ScheduleReservationEditor {...props} reservation={{...existing, tableId: 't'}} onClose={close} onSavingChange={onSavingChange} />);
        fireEvent.change(screen.getByLabelText(/Last Name/), {target: {value: 'Jones'}});
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        expect(await screen.findByText('The reservation wasn’t saved')).toBeInTheDocument();
        expect(onSavingChange.mock.calls).toEqual([[true], [false]]);

        // The reservation is stored now; the form stays for another try with the guest details.
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        expect(await screen.findByText('Guest details weren’t saved')).toBeInTheDocument();
        expect(onSavingChange).toHaveBeenLastCalledWith(true);
        expect(close).not.toHaveBeenCalled();
    });

    test('prefills edits and preserves a hidden assigned table', async () => {
        const close = vi.fn();

        render(<ScheduleReservationEditor {...props} reservation={{...existing, tableId: 't'}} onClose={close} />);
        expect(screen.getByLabelText(/First Name/)).toHaveValue('Alex');
        expect(screen.getByLabelText('Email')).toHaveValue('alex@example.com');
        expect(screen.queryByRole('combobox', {name: 'Table'})).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText(/Last Name/), {target: {value: 'Jones'}});
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        await waitFor(() => expect(close).toHaveBeenCalledOnce());
        expect(mocks.updateGuest).toHaveBeenCalledWith({guestId: 'g', editedBookingId: 'b', data: {lastName: 'Jones'}, seen: expect.objectContaining({id: 'g'})});
        expect(mocks.update).toHaveBeenCalledWith({reservationId: 'b', seen: expect.objectContaining({id: 'b'}),
            data: expect.objectContaining({tableId: 't', guestName: {firstName: 'Alex', lastName: 'Jones'}})});
    });

    test.each([
        [/First Name/, 'Alex', 'Robin'], [/Last Name/, 'Smith', 'Jones'], ['Phone Number', '+15551234567', '+15550000000'],
        ['Email', 'alex@example.com', 'other@example.com'], ['Guests', '2', '3'], ['Notes', '', 'Window seat'],
        ['Work date', '2026-06-10', '2026-06-11'], ['Starts', '12:00', '13:00'], ['Ends', '13:00', '14:00'],
    ])('enables Save for a changed %s and disables it after reverting', (label, original, changed) => {
        render(<ScheduleReservationEditor {...props} reservation={{...existing, tableId: 't'}} onClose={vi.fn()} />);
        const save = screen.getByRole('button', {name: 'Save'});
        const field = screen.getByLabelText(label);

        expect(save).toBeDisabled();
        fireEvent.change(field, {target: {value: changed}});
        expect(save).toBeEnabled();
        fireEvent.change(field, {target: {value: original}});
        expect(save).toBeDisabled();
    });

    test('keeps Save disabled for invalid fields even when another field changed', () => {
        render(<ScheduleReservationEditor {...props} reservation={{...existing, tableId: 't'}} onClose={vi.fn()} />);
        fireEvent.change(screen.getByLabelText('Notes'), {target: {value: 'Changed'}});
        fireEvent.change(screen.getByLabelText(/First Name/), {target: {value: ''}});
        expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
        fireEvent.change(screen.getByLabelText(/First Name/), {target: {value: 'Alex'}});
        expect(screen.getByRole('button', {name: 'Save'})).toBeEnabled();
        fireEvent.change(screen.getByLabelText('Guests'), {target: {value: '0'}});
        expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
    });

    test('tracks status and reserved-by changes and their reversal', () => {
        render(<ScheduleReservationEditor {...props} bookingSource='schedule' operators={[...props.operators, {id: 'other', label: 'Other'}]}
            reservation={{...existing, tableId: 't'}} onClose={vi.fn()} />);
        const save = screen.getByRole('button', {name: 'Save'});

        fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Status'}));
        fireEvent.click(screen.getByRole('option', {name: 'Occupied'}));
        expect(save).toBeEnabled();
        fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Status'}));
        fireEvent.click(screen.getByRole('option', {name: 'Reserved'}));
        expect(save).toBeDisabled();
        fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Reserved by'}));
        fireEvent.click(screen.getByRole('option', {name: 'Other'}));
        expect(save).toBeEnabled();
        fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Reserved by'}));
        fireEvent.click(screen.getByRole('option', {name: 'Operator'}));
        expect(save).toBeDisabled();
    });

    test('shows only table statuses and requires contact information', () => {
        const close = vi.fn();

        render(<ScheduleReservationEditor {...props} initialTableId='t' onClose={close} />);
        fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Status'}));
        expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Free', 'Reserved', 'Occupied']);
        fireEvent.click(screen.getByRole('option', {name: 'Reserved'}));
        expect(screen.getByRole('button', {name: 'Create'})).toBeDisabled();
        expect(close).not.toHaveBeenCalled();
    });

    test('does not allow a new reservation to be created as Free', () => {
        render(<ScheduleReservationEditor {...props} bookingSource='floor' initialTableId='t' onClose={vi.fn()} />);
        fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Status'}));
        expect(screen.getByRole('option', {name: 'Free'})).toHaveAttribute('aria-disabled', 'true');
    });

    test.each([['Free', 'completed', 'checked_in'], ['Free', 'waiting', 'confirmed'], ['Occupied', 'checked_in', 'confirmed'], ['Reserved', 'confirmed', 'checked_in']] as const)(
        'saves %s using the existing reservation lifecycle', async (label, status, initialStatus) => {
            render(<ScheduleReservationEditor {...props} bookingSource='schedule' reservation={{...existing, tableId: 't', status: initialStatus}} onClose={vi.fn()} />);
            fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Status'}));
            fireEvent.click(screen.getByRole('option', {name: label}));
            fireEvent.click(screen.getByRole('button', {name: 'Save'}));
            await waitFor(() => expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({
                reservationId: existing.id, data: expect.objectContaining({status, tableId: label === 'Free' ? null : 't'}),
            })));
        }
    );

    test('preserves a legacy status when the displayed choice is reverted', () => {
        render(<ScheduleReservationEditor {...props} bookingSource='schedule' reservation={{...existing, tableId: 't', status: 'waiting'}} onClose={vi.fn()} />);
        const status = screen.getByRole('combobox', {name: 'Status'});
        expect(status).toHaveTextContent('Reserved');
        fireEvent.mouseDown(status);
        fireEvent.click(screen.getByRole('option', {name: 'Occupied'}));
        fireEvent.mouseDown(status);
        fireEvent.click(screen.getByRole('option', {name: 'Reserved'}));
        expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
    });

    test('prevents duplicate submissions while creating a booking', async () => {
        let finish!: (id: string) => void;
        const close = vi.fn();

        mocks.create.mockReturnValue(new Promise<string>((resolve) => { finish = resolve; }));
        render(<ScheduleReservationEditor {...props} initialTableId='t' onClose={close} />);
        enterGuest();
        const submit = screen.getByRole('button', {name: 'Create'});

        fireEvent.click(submit);
        fireEvent.click(submit);
        await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
        finish('created');
        await waitFor(() => expect(close).toHaveBeenCalledOnce());
    });

    test('books two hours by default and keeps the length when only the start moves, also across midnight', async () => {
        render(<ScheduleReservationEditor {...props} onClose={vi.fn()} />);
        enterGuest();
        expect(screen.getByLabelText('Ends')).toHaveValue('14:00');
        fireEvent.change(screen.getByLabelText('Ends'), {target: {value: '13:00'}});
        fireEvent.change(screen.getByLabelText('Starts'), {target: {value: '23:30'}});
        expect(screen.getByLabelText('Ends')).toHaveValue('00:30');
        fireEvent.change(screen.getByLabelText('Ends'), {target: {value: '01:15'}});
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
            startsAt: '2026-06-10T23:30:00.000Z', endsAt: '2026-06-11T01:15:00.000Z',
        })));
    });

    test('suggests the next gap between the bookings of the table, and stays in it when the start moves', () => {
        const span = (start: string, end: string) => ({start: Date.parse(`2026-06-10T${start}:00Z`), end: Date.parse(`2026-06-10T${end}:00Z`)});
        vi.setSystemTime(Date.parse('2026-06-10T12:03:00Z'));

        try {
            // The guests there now sat down at 12:02, so the two minutes before them are no gap.
            render(<ScheduleReservationEditor {...props} initialTableId='t' takenTimes={[span('12:02', '14:00'), span('15:30', '23:00')]} onClose={vi.fn()} />);
            expect(screen.getByLabelText('Starts')).toHaveValue('14:00');
            expect(screen.getByLabelText('Ends')).toHaveValue('15:30');
            fireEvent.change(screen.getByLabelText('Starts'), {target: {value: '14:30'}});
            expect(screen.getByLabelText('Ends')).toHaveValue('15:30');
        } finally {
            vi.useRealTimers();
        }
    });

    test('keeps the automatic end instant through a daylight-saving overlap', async () => {
        render(<ScheduleReservationEditor {...props} serviceHours={openDaily('00:00', '23:00')} serviceDate='2026-11-01' timeZone='America/New_York' onClose={vi.fn()} />);
        enterGuest();
        fireEvent.change(screen.getByLabelText('Ends'), {target: {value: '13:00'}});
        fireEvent.change(screen.getByLabelText('Starts'), {target: {value: '00:30'}});
        expect(screen.getByLabelText('Ends')).toHaveValue('01:30');
        expect(screen.getByRole('button', {name: 'Create'})).toBeEnabled();
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
            startsAt: '2026-11-01T04:30:00.000Z', endsAt: '2026-11-01T05:30:00.000Z',
        })));
    });

    test('allows an arrival without a planned end and requires date, start and positive guest count', () => {
        render(<ScheduleReservationEditor {...props} onClose={vi.fn()} />);
        enterGuest();
        const submit = screen.getByRole('button', {name: 'Create'});

        expect(submit).toBeEnabled();
        fireEvent.change(screen.getByLabelText('Work date'), {target: {value: ''}});
        expect(submit).toBeDisabled();
        fireEvent.change(screen.getByLabelText('Work date'), {target: {value: '2026-06-11'}});
        expect(submit).toBeEnabled();
        fireEvent.change(screen.getByLabelText('Starts'), {target: {value: ''}});
        expect(submit).toBeDisabled();
        fireEvent.change(screen.getByLabelText('Starts'), {target: {value: '18:00'}});
        // Clearing the start on the way to a new one keeps the length of the booking.
        expect(screen.getByLabelText('Ends')).toHaveValue('20:00');
        expect(submit).toBeEnabled();
        fireEvent.change(screen.getByLabelText('Ends'), {target: {value: ''}});
        expect(submit).toBeEnabled();
        fireEvent.change(screen.getByLabelText('Ends'), {target: {value: '19:30'}});
        fireEvent.change(screen.getByLabelText('Guests'), {target: {value: '0'}});
        expect(submit).toBeDisabled();
    });

    test('keeps the editor open when assignment fails', async () => {
        const close = vi.fn();

        mocks.update.mockRejectedValue(new FirestoreServiceError('reservation/table-conflict', 'x'));
        render(<ScheduleReservationEditor {...props} reservation={{...existing, tableId: 't'}} onClose={close} />);
        fireEvent.change(screen.getByLabelText('Notes'), {target: {value: 'Changed'}});
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        expect(await screen.findByText('Table already reserved')).toBeInTheDocument();
        expect(close).not.toHaveBeenCalled();
    });

    test('shows table conflicts in a dismissible error banner', async () => {
        mocks.update.mockRejectedValue(new FirestoreServiceError('reservation/table-conflict', 'x'));
        render(<ScheduleReservationEditor {...props} reservation={{...existing, tableId: 't'}} onClose={vi.fn()} />);
        fireEvent.change(screen.getByLabelText('Notes'), {target: {value: 'Changed'}});
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        const banner = await screen.findByRole('alert');

        expect(banner).toHaveTextContent('Table already reserved');
        expect(window.getComputedStyle(banner).borderLeftWidth).toBe('4px');
        fireEvent.click(screen.getByRole('button', {name: 'Close'}));
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    test.each([
        ['more guests than the table has seats', 'Guests', '5', 'The selected table cannot accommodate this party.'],
        ['an email address with a mistake', 'Email', 'ada@', 'Enter a valid email address.'],
    ])('refuses %s without saving anything', async (_, field, value, reason) => {
        mocks.create.mockReset();
        mocks.guest.mockReset();
        render(<ScheduleReservationEditor {...props} bookingSource='floor' initialTableId='t' onClose={vi.fn()} />);
        enterGuest();
        fireEvent.change(screen.getByLabelText(field), {target: {value}});
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        expect(await screen.findByRole('alert')).toHaveTextContent(reason);
        expect(mocks.guest).not.toHaveBeenCalled();
        expect(mocks.create).not.toHaveBeenCalled();
    });

    test('says what a colleague changed, keeps the own entry, and uses it when saved again', async () => {
        const close = vi.fn();

        mocks.update.mockReset().mockRejectedValueOnce(new ChangedMeanwhileError({guestsCount: 4, tableId: 't', reservedBy: 'u'})).mockResolvedValue(undefined);
        render(<ScheduleReservationEditor {...props} reservation={existing} onClose={close} />);
        fireEvent.change(screen.getByLabelText('Guests'), {target: {value: '3'}});
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'A colleague changed the number of guests to 4, moved the guests to table T1 and changed “Reserved by” to Operator. Save again to use your version instead.'
        );
        expect(screen.getByLabelText('Guests')).toHaveValue(3);
        expect(mocks.update.mock.calls[0]?.[0]).toMatchObject({data: {guestsCount: 3}, seen: {guestsCount: existing.guestsCount}});

        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        await waitFor(() => expect(close).toHaveBeenCalledOnce());
        expect(mocks.update.mock.calls[1]?.[0]).toMatchObject({data: {guestsCount: 3}, seen: {guestsCount: 4}});
    });

    test('sends only the contact details that were changed here, and asks when a colleague changed the same', async () => {
        const close = vi.fn();

        mocks.update.mockReset().mockResolvedValue(undefined);
        mocks.updateGuest.mockReset().mockRejectedValueOnce(new ChangedMeanwhileError({phoneNumber: '+1999'})).mockResolvedValue(undefined);
        render(<ScheduleReservationEditor {...props} reservation={existing} onClose={close} />);
        fireEvent.change(screen.getByLabelText('Phone Number'), {target: {value: '+1000'}});
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));

        expect(await screen.findByRole('alert')).toHaveTextContent('A colleague changed the phone number to +1999.');
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        await waitFor(() => expect(close).toHaveBeenCalledOnce());
        expect(mocks.updateGuest.mock.calls.map(([call]) => [call.data, call.seen.phoneNumber]))
            .toEqual([[{phoneNumber: '+1000'}, '+15551234567'], [{phoneNumber: '+1000'}, '+1999']]);
    });

    test('keeps an open end open when the start moves', async () => {
        mocks.update.mockReset().mockResolvedValue(undefined);
        render(<ScheduleReservationEditor {...props} reservation={{...existing, endsAt: null}} onClose={vi.fn()} />);
        fireEvent.change(screen.getByLabelText('Starts'), {target: {value: '15:00'}});
        expect(screen.getByLabelText('Ends')).toHaveValue('');
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        await waitFor(() => expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({
            data: expect.objectContaining({startsAt: '2026-06-10T15:00:00.000Z', endsAt: null}),
        })));
    });

    test('books a time after midnight on the next day while the venue is still open', async () => {
        mocks.create.mockReset().mockResolvedValue('new');
        render(<ScheduleReservationEditor {...props} defaultTime='01:00' onClose={vi.fn()} />);
        enterGuest();
        fireEvent.change(screen.getByLabelText('Starts'), {target: {value: '02:30'}});
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
            serviceDate: '2026-06-10', startsAt: '2026-06-11T02:30:00.000Z', endsAt: '2026-06-11T04:00:00.000Z',
        })));
    });

    describe('at closing time', () => {
        const hours = openDaily('08:00', '23:00');
        const late = {...existing, startsAt: '2026-06-10T22:00:00Z', endsAt: '2026-06-11T00:00:00Z'};
        const field = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), {target: {value}});

        test('a stay ends when the venue closes, and is as long as before once it starts early enough', async () => {
            mocks.create.mockReset().mockResolvedValue('new');
            render(<ScheduleReservationEditor {...props} serviceHours={hours} defaultTime='22:44' onClose={vi.fn()} />);
            enterGuest();
            expect(screen.getByLabelText('Ends')).toHaveValue('23:00');
            field('Starts', '19:00');
            expect(screen.getByLabelText('Ends')).toHaveValue('21:00');
            field('Starts', '22:00');
            expect(screen.getByLabelText('Ends')).toHaveValue('23:00');
            fireEvent.click(screen.getByRole('button', {name: 'Create'}));
            await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
                startsAt: '2026-06-10T22:00:00.000Z', endsAt: '2026-06-10T23:00:00.000Z',
            })));
        });

        test.each([['Starts', '23:00'], ['Starts', '23:30'], ['Ends', '00:44']])('%s at %s is refused with the reason', (label, value) => {
            render(<ScheduleReservationEditor {...props} serviceHours={hours} defaultTime='20:00' onClose={vi.fn()} />);
            enterGuest();
            field(label, value);
            expect(screen.getByText(`${label}: The venue closes at 23:00.`)).toBeInTheDocument();
            expect(screen.getByRole('button', {name: 'Create'})).toBeDisabled();
        });

        test('choosing the closing hour ends at closing time, whatever the minutes were', () => {
            render(<ScheduleReservationEditor {...props} serviceHours={hours} defaultTime='18:44' onClose={vi.fn()} />);
            field('Ends', '23:44');
            expect(screen.getByLabelText('Ends')).toHaveValue('23:00');
        });

        test('a day that closes earlier cuts the stay', () => {
            render(<ScheduleReservationEditor {...props} serviceHours={{...hours, dateOverrides: {'2026-06-11': [{opens: '08:00', closes: '21:00'}]}}}
                defaultTime='20:00' onClose={vi.fn()} />);
            expect(screen.getByLabelText('Ends')).toHaveValue('22:00');
            field('Work date', '2026-06-11');
            expect(screen.getByLabelText('Ends')).toHaveValue('21:00');
        });

        test('a booking from before the hours changed can be saved until its times are changed', () => {
            render(<ScheduleReservationEditor {...props} serviceHours={hours} reservation={late} onClose={vi.fn()} />);
            field('Notes', 'Window');
            expect(screen.getByRole('button', {name: 'Save'})).toBeEnabled();
            field('Ends', '00:30');
            expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
            field('Starts', '21:30');
            expect(screen.getByLabelText('Ends')).toHaveValue('23:00');
            expect(screen.getByRole('button', {name: 'Save'})).toBeEnabled();
        });
    });

    test('deletes nothing when the question is cancelled, and keeps a colleague who left as the assignee', async () => {
        mocks.remove.mockReset();
        render(<ScheduleReservationEditor {...props} hint='Booked for a party from 21:00.' reservation={{...existing, reservedBy: 'gone'}} canDelete onClose={vi.fn()} />);
        expect(screen.getByText('Booked for a party from 21:00.')).toBeInTheDocument();
        expect(screen.getByRole('combobox', {name: 'Reserved by'})).toHaveTextContent('Current assignee');
        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
        await waitFor(() => expect(screen.queryByText('Delete Reservation?')).not.toBeInTheDocument());
        expect(mocks.remove).not.toHaveBeenCalled();
    });

    test('guests cannot be checked in without a table', async () => {
        const close = vi.fn();
        render(<ScheduleReservationEditor {...props} reservation={{...existing, status: 'checked_in'}} onClose={close} />);
        fireEvent.change(screen.getByLabelText('Notes'), {target: {value: 'By the window'}});
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));

        expect(await screen.findByText('Assign a table before checking in.')).toBeInTheDocument();
        expect(mocks.update).not.toHaveBeenCalled();
        expect(close).not.toHaveBeenCalled();
    });

    test('a failure without a reason still says what did not work', async () => {
        mocks.create.mockRejectedValueOnce('offline');
        render(<ScheduleReservationEditor {...props} onClose={vi.fn()} />);
        enterGuest();
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        expect(await screen.findByText('The reservation wasn’t saved')).toBeInTheDocument();
        expect(screen.getByLabelText(/First Name/)).toHaveValue('Ada');
    });

    test('a deletion that fails without a reason says so', async () => {
        mocks.remove.mockRejectedValueOnce('offline');
        render(<ScheduleReservationEditor {...props} reservation={existing} canDelete onClose={vi.fn()} />);
        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
        expect(await screen.findByText('The reservation wasn’t deleted')).toBeInTheDocument();
    });

    test('closes on Cancel without saving', () => {
        const close = vi.fn();
        render(<ScheduleReservationEditor {...props} onClose={close} />);
        enterGuest();
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
        expect(close).toHaveBeenCalledOnce();
        expect(mocks.create).not.toHaveBeenCalled();
    });

    test('a cleared start also clears the end, and a new start brings back the length of the stay', () => {
        render(<ScheduleReservationEditor {...props} onClose={vi.fn()} />);
        enterGuest();
        fireEvent.change(screen.getByLabelText('Starts'), {target: {value: ''}});
        expect(screen.getByLabelText('Ends')).toHaveValue('');
        expect(screen.getByRole('button', {name: 'Create'})).toBeDisabled();
        fireEvent.change(screen.getByLabelText('Starts'), {target: {value: '18:00'}});
        expect(screen.getByLabelText('Ends')).toHaveValue('20:00');
        expect(screen.getByRole('button', {name: 'Create'})).toBeEnabled();
    });

    test('a time the clocks skip has no end and cannot be saved', () => {
        // In Paris the clocks go from 02:00 to 03:00 on 29 March 2026.
        render(<ScheduleReservationEditor {...props} timeZone='Europe/Paris' serviceDate='2026-03-29' serviceHours={openDaily('00:00', '23:00')} onClose={vi.fn()} />);
        enterGuest();
        fireEvent.change(screen.getByLabelText('Starts'), {target: {value: '02:30'}});
        expect(screen.getByLabelText('Ends')).toHaveValue('');
        expect(screen.getByRole('button', {name: 'Create'})).toBeDisabled();
    });

    test('the day cleared and chosen again keeps the time of the guests', () => {
        render(<ScheduleReservationEditor {...props} onClose={vi.fn()} />);
        enterGuest();
        fireEvent.change(screen.getByLabelText('Work date'), {target: {value: ''}});
        expect(screen.getByRole('button', {name: 'Create'})).toBeDisabled();
        fireEvent.change(screen.getByLabelText('Starts'), {target: {value: '17:00'}});
        fireEvent.change(screen.getByLabelText('Work date'), {target: {value: '2026-06-12'}});
        expect(screen.getByLabelText('Starts')).toHaveValue('17:00');
        expect(screen.getByRole('button', {name: 'Create'})).toBeEnabled();
    });

    test('on a day without opening hours a stay keeps its full length', async () => {
        const closed: VenueServiceHours = {monday: [], tuesday: [], wednesday: [], thursday: [], friday: [], saturday: [], sunday: []};
        render(<ScheduleReservationEditor {...props} serviceHours={closed} onClose={vi.fn()} />);
        enterGuest();
        fireEvent.change(screen.getByLabelText('Starts'), {target: {value: '23:00'}});
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
            startsAt: '2026-06-10T23:00:00.000Z', endsAt: '2026-06-11T01:00:00.000Z',
        })));
    });

    test('a scheduled booking brings along who took it, or the person who seats the guests', async () => {
        mocks.scheduled = [{...existing, status: 'waiting', reservedBy: '', tag: 'VIP', notes: ''}];
        render(<ScheduleReservationEditor {...props} initialTableId='t' operators={[]} onClose={vi.fn()} />);
        fireEvent.click(screen.getByRole('switch', {name: 'Add scheduled reservation'}));
        fireEvent.change(screen.getByRole('combobox', {name: 'Guest name'}), {target: {value: 'Alex'}});
        fireEvent.click(screen.getByRole('option', {name: /Alex Smith/}));
        expect(screen.getByRole('combobox', {name: 'Reserved by'})).toHaveTextContent('Me');
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        await waitFor(() => expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({data: expect.objectContaining({reservedBy: 'u', tag: 'VIP', notes: ''})})));
    });

    test('the switch can be turned on and off without choosing anybody, and a chosen guest can be cleared', () => {
        mocks.scheduled = [existing];
        render(<ScheduleReservationEditor {...props} initialTableId='t' onClose={vi.fn()} />);
        enterGuest();
        const choice = screen.getByRole('switch', {name: 'Add scheduled reservation'});

        fireEvent.click(choice);
        fireEvent.click(choice);
        expect(screen.getByLabelText(/First Name/)).toHaveValue('Ada');

        fireEvent.click(choice);
        const guest = screen.getByRole('combobox', {name: 'Guest name'});

        fireEvent.change(guest, {target: {value: 'Alex'}});
        fireEvent.click(screen.getByRole('option', {name: /Alex Smith/}));
        fireEvent.change(guest, {target: {value: ''}});
        expect(screen.getByRole('button', {name: 'Create'})).toBeDisabled();
        expect(screen.getByLabelText('Phone Number')).toHaveValue('+15559876543');
    });

    test('a save that takes too long can be left, and closes nothing else once it is through', async () => {
        vi.useFakeTimers();

        try {
            const close = vi.fn();
            let answer = () => undefined as void;

            mocks.guest.mockReset().mockResolvedValue('g');
            mocks.create.mockReset().mockReturnValue(new Promise<void>((resolve) => { answer = resolve; }));
            const view = render(<ScheduleReservationEditor {...props} onClose={close} />);

            enterGuest();
            await act(async () => { fireEvent.click(screen.getByRole('button', {name: 'Create'})); });
            mocks.isCreating = true;
            view.rerender(<ScheduleReservationEditor {...props} onClose={close} />);
            fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
            expect(close).not.toHaveBeenCalled();

            act(() => { vi.advanceTimersByTime(SLOW_SAVE_MS); });
            expect(screen.getByText(/Still waiting for the connection/)).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
            expect(close).toHaveBeenCalledOnce();
            await act(async () => answer());
            expect(close).toHaveBeenCalledOnce();
        } finally {
            mocks.isCreating = false;
            vi.useRealTimers();
        }
    });

    test('a booking without an answer is looked up, and can be saved again only once it is known to be missing', async () => {
        mocks.guest.mockReset().mockResolvedValue('g');
        mocks.create.mockReset().mockRejectedValue(new UnconfirmedReservationError('lost'));
        mocks.find.mockResolvedValue(false);
        render(<ScheduleReservationEditor {...props} onClose={vi.fn()} />);
        enterGuest();
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        fireEvent.click(await screen.findByRole('button', {name: 'Check reservation'}));
        expect(await screen.findByText('The reservation was not saved. You can save it now.')).toBeInTheDocument();
        expect(mocks.find).toHaveBeenCalledWith('lost');
        expect(screen.getByLabelText(/First Name/)).toHaveValue('Ada');
    });

    test('a booking whose end was stored before its start gets the usual two hours once the start moves', () => {
        render(<ScheduleReservationEditor {...props} reservation={{...existing, endsAt: '2026-06-10T11:00:00Z'}} onClose={vi.fn()} />);
        fireEvent.change(screen.getByLabelText('Starts'), {target: {value: '15:00'}});
        expect(screen.getByLabelText('Ends')).toHaveValue('17:00');
    });

    test('the same day cleared and chosen again changes nothing that could be saved', () => {
        render(<ScheduleReservationEditor {...props} reservation={existing} onClose={vi.fn()} />);
        fireEvent.change(screen.getByLabelText('Work date'), {target: {value: ''}});
        fireEvent.change(screen.getByLabelText('Work date'), {target: {value: '2026-06-10'}});
        expect(screen.getByLabelText('Starts')).toHaveValue('12:00');
        expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
    });
});
