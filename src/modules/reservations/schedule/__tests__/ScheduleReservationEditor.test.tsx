import {fireEvent, render as renderComponent, screen, waitFor} from '@testing-library/react';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';
import {beforeEach, describe, expect, it, vi} from 'vitest';

import ScheduleReservationEditor from '@modules/reservations/schedule/components/ScheduleReservationEditor';
import type {ServiceReservation} from '@/types/firestore';
import type {RestaurantEditorDraft} from '@modules/reservations/schedule/types';

function render(component: React.ReactElement) {
    return renderComponent(component, {wrapper: ({children}) => <LocalizationProvider dateAdapter={AdapterDayjs}>{children}</LocalizationProvider>});
}

const mocks = vi.hoisted(() => ({create: vi.fn(), update: vi.fn(), guest: vi.fn(), updateGuest: vi.fn(), scheduled: [] as ServiceReservation[]}));
vi.mock('@/hooks/reservations.hooks', () => ({
    useCreateServiceReservation: () => ({mutateAsync: mocks.create, isPending: false}),
    useUpdateServiceReservation: () => ({mutateAsync: mocks.update, isPending: false}),
    useServiceReservations: () => ({data: mocks.scheduled, isLoading: false, isError: false}),
}));
vi.mock('@/hooks/guests.hooks', () => ({
    useFindOrCreateGuest: () => ({mutateAsync: mocks.guest, isPending: false}),
    useUpdateGuest: () => ({mutateAsync: mocks.updateGuest, isPending: false}),
}));
vi.mock('@modules/app/components/FormTimePicker', () => ({
    default: ({label, value, onChange}: {label: string; value: string; onChange: (value: string) => void}) => (
        <input aria-label={label} type='time' value={value} onChange={(event) => onChange(event.target.value)} />
    ),
}));
vi.mock('@mui/x-date-pickers/DatePicker', () => ({
    DatePicker: ({label, value, onChange}: {label: string; value: {format: (format: string) => string} | null;
        onChange: (value: {isValid: () => boolean; format: () => string} | null) => void}) => (
        <input aria-label={label} type='date' value={value?.format('YYYY-MM-DD') ?? ''} onChange={(event) => {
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
const props = {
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
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.scheduled = [];
        mocks.update.mockResolvedValue(undefined);
        mocks.updateGuest.mockResolvedValue(undefined);
        mocks.create.mockResolvedValue('new');
        mocks.guest.mockResolvedValue('new-guest');
    });

    it('creates an unassigned schedule booking with visible contact fields', async () => {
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

    it('assigns the selected scheduled booking without creating another', async () => {
        mocks.scheduled = [existing, {...existing, id: 'floor', bookingSource: 'floor'}, {...existing, id: 'assigned', tableId: 'other'}];
        const close = vi.fn();

        render(<ScheduleReservationEditor {...props} initialTableId='t' onClose={close} />);
        expect(screen.getByText('Table —')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('switch', {name: 'Add scheduled reservation'}));
        expect(screen.getByRole('button', {name: 'Create'})).toBeDisabled();
        expect(screen.queryByLabelText(/First Name/)).not.toBeInTheDocument();
        fireEvent.change(screen.getByRole('combobox', {name: 'Guest name'}), {target: {value: 'Alex'}});
        expect(await screen.findAllByRole('option')).toHaveLength(1);
        fireEvent.click(screen.getByRole('option', {name: /Alex Smith/}));
        expect(screen.queryByLabelText(/First Name/)).not.toBeInTheDocument();
        expect(screen.getByLabelText('Phone Number')).toHaveValue('+15551234567');
        expect(screen.getByRole('button', {name: 'Create'})).toBeEnabled();
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        await waitFor(() => expect(close).toHaveBeenCalledOnce());
        expect(mocks.create).not.toHaveBeenCalled();
        expect(mocks.guest).not.toHaveBeenCalled();
        expect(mocks.update).toHaveBeenCalledWith({reservationId: 'b', assignScheduled: {organizationId: 'o', venueId: 'v'},
            data: expect.objectContaining({tableId: 't', serviceDate: '2026-06-10'})});
    });

    it('requires an eligible scheduled booking even after the selection changes availability', () => {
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

    it('restores the manual draft when scheduled selection is turned off', () => {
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

    it('does not update guest details when assigning the booking fails', async () => {
        mocks.scheduled = [existing];
        mocks.update.mockRejectedValue(new Error('Already assigned'));
        render(<ScheduleReservationEditor {...props} initialTableId='t' onClose={vi.fn()} />);
        fireEvent.click(screen.getByRole('switch', {name: 'Add scheduled reservation'}));
        fireEvent.change(screen.getByRole('combobox', {name: 'Guest name'}), {target: {value: 'Alex'}});
        fireEvent.click(screen.getByRole('option', {name: /Alex Smith/}));
        fireEvent.change(screen.getByLabelText('Phone Number'), {target: {value: '+15550000000'}});
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        expect(await screen.findByText('Already assigned')).toBeInTheDocument();
        expect(mocks.updateGuest).not.toHaveBeenCalled();
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('can retry guest details after assignment removes the booking from the eligible list', async () => {
        mocks.scheduled = [existing];
        mocks.updateGuest.mockRejectedValueOnce(new Error('Guest update failed'));
        const close = vi.fn();
        const view = render(<ScheduleReservationEditor {...props} initialTableId='t' onClose={close} />);

        fireEvent.click(screen.getByRole('switch', {name: 'Add scheduled reservation'}));
        fireEvent.change(screen.getByRole('combobox', {name: 'Guest name'}), {target: {value: 'Alex'}});
        fireEvent.click(screen.getByRole('option', {name: /Alex Smith/}));
        fireEvent.change(screen.getByLabelText('Phone Number'), {target: {value: '+15550000000'}});
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        expect(await screen.findByText(/Reservation saved, but guest details/)).toBeInTheDocument();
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

    it('prefills edits and preserves a hidden assigned table', async () => {
        const close = vi.fn();

        render(<ScheduleReservationEditor {...props} reservation={{...existing, tableId: 't'}} onClose={close} />);
        expect(screen.getByLabelText(/First Name/)).toHaveValue('Alex');
        expect(screen.getByLabelText('Email')).toHaveValue('alex@example.com');
        expect(screen.queryByRole('combobox', {name: 'Table'})).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText(/Last Name/), {target: {value: 'Jones'}});
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        await waitFor(() => expect(close).toHaveBeenCalledOnce());
        expect(mocks.updateGuest).toHaveBeenCalledWith({guestId: 'g', data: expect.objectContaining({lastName: 'Jones'})});
        expect(mocks.update).toHaveBeenCalledWith({reservationId: 'b', data: expect.objectContaining({tableId: 't'})});
    });

    it.each([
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

    it('keeps Save disabled for invalid fields even when another field changed', () => {
        render(<ScheduleReservationEditor {...props} reservation={{...existing, tableId: 't'}} onClose={vi.fn()} />);
        fireEvent.change(screen.getByLabelText('Notes'), {target: {value: 'Changed'}});
        fireEvent.change(screen.getByLabelText(/First Name/), {target: {value: ''}});
        expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
        fireEvent.change(screen.getByLabelText(/First Name/), {target: {value: 'Alex'}});
        expect(screen.getByRole('button', {name: 'Save'})).toBeEnabled();
        fireEvent.change(screen.getByLabelText('Guests'), {target: {value: '0'}});
        expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
    });

    it('tracks status and reserved-by changes and their reversal', () => {
        render(<ScheduleReservationEditor {...props} operators={[...props.operators, {id: 'other', label: 'Other'}]}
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

    it('shows only table statuses and requires contact information', () => {
        const close = vi.fn();

        render(<ScheduleReservationEditor {...props} initialTableId='t' onClose={close} />);
        fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Status'}));
        expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Free', 'Reserved', 'Occupied']);
        fireEvent.click(screen.getByRole('option', {name: 'Reserved'}));
        expect(screen.getByRole('button', {name: 'Create'})).toBeDisabled();
        expect(close).not.toHaveBeenCalled();
    });

    it('does not allow a new reservation to be created as Free', () => {
        render(<ScheduleReservationEditor {...props} onClose={vi.fn()} />);
        fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Status'}));
        expect(screen.getByRole('option', {name: 'Free'})).toHaveAttribute('aria-disabled', 'true');
    });

    it.each([['Free', 'completed', 'confirmed'], ['Occupied', 'checked_in', 'confirmed'], ['Reserved', 'confirmed', 'checked_in']] as const)(
        'saves %s using the existing reservation lifecycle', async (label, status, initialStatus) => {
            render(<ScheduleReservationEditor {...props} reservation={{...existing, tableId: 't', status: initialStatus}} onClose={vi.fn()} />);
            fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Status'}));
            fireEvent.click(screen.getByRole('option', {name: label}));
            fireEvent.click(screen.getByRole('button', {name: 'Save'}));
            await waitFor(() => expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({
                reservationId: existing.id, data: expect.objectContaining({status, tableId: label === 'Free' ? null : 't'}),
            })));
        }
    );

    it('preserves a legacy status when the displayed choice is reverted', () => {
        render(<ScheduleReservationEditor {...props} reservation={{...existing, tableId: 't', status: 'waiting'}} onClose={vi.fn()} />);
        const status = screen.getByRole('combobox', {name: 'Status'});
        expect(status).toHaveTextContent('Reserved');
        fireEvent.mouseDown(status);
        fireEvent.click(screen.getByRole('option', {name: 'Occupied'}));
        fireEvent.mouseDown(status);
        fireEvent.click(screen.getByRole('option', {name: 'Reserved'}));
        expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
    });

    it('hides the floor map action for new reservations', () => {
        const pick = vi.fn();
        const common = {...props, canSelectTable: true, floorMap: {id: 'floor'} as never, onPickTable: pick,
            onClose: vi.fn()};
        render(<ScheduleReservationEditor {...common} />);
        expect(screen.queryByRole('button', {name: 'Assign table'})).not.toBeInTheDocument();
        expect(pick).not.toHaveBeenCalled();
    });

    it('tracks table changes in edit mode and preserves the draft on cancel', async () => {
        const pick = vi.fn();
        const common = {...props, canSelectTable: true, floorMap: {id: 'floor'} as never, onPickTable: pick,
            tables: [...props.tables, {id: 't2', label: 'T2', capacity: 4}],
            reservation: {...existing, tableId: 't'}, onClose: vi.fn()};
        const view = render(<ScheduleReservationEditor {...common} />);
        fireEvent.click(screen.getByRole('button', {name: 'Assign table'}));
        const draft = pick.mock.calls[0]![0] as RestaurantEditorDraft;
        view.rerender(<ScheduleReservationEditor {...common} key='cancelled' restoredDraft={draft} />);
        expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
        fireEvent.click(screen.getByRole('button', {name: 'Assign table'}));
        view.rerender(<ScheduleReservationEditor {...common} key='assigned' restoredDraft={{...draft, tableId: 't2'}} />);
        const save = screen.getByRole('button', {name: 'Save'});
        expect(save).toBeEnabled();
        fireEvent.click(save);
        await waitFor(() => expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({
            reservationId: existing.id, data: expect.objectContaining({tableId: 't2'}),
        })));
    });

    it('hides table selection without permission and disables it without a floor', () => {
        const view = render(<ScheduleReservationEditor {...props} floorMap={{id: 'floor'} as never} onPickTable={vi.fn()} onClose={vi.fn()} />);
        expect(screen.queryByRole('button', {name: 'Assign table'})).not.toBeInTheDocument();
        view.rerender(<ScheduleReservationEditor {...props} reservation={existing} canSelectTable onPickTable={vi.fn()} onClose={vi.fn()} />);
        expect(screen.getByRole('button', {name: 'Assign table'})).toBeDisabled();
    });

    it('prevents duplicate submissions while creating a booking', async () => {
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

    it('sets Ends one hour after Starts across midnight and preserves a manual override', async () => {
        render(<ScheduleReservationEditor {...props} onClose={vi.fn()} />);
        enterGuest();
        fireEvent.change(screen.getByLabelText('Starts'), {target: {value: '23:30'}});
        expect(screen.getByLabelText('Ends')).toHaveValue('00:30');
        fireEvent.change(screen.getByLabelText('Ends'), {target: {value: '01:15'}});
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
            startsAt: '2026-06-10T23:30:00.000Z', endsAt: '2026-06-11T01:15:00.000Z',
        })));
    });

    it('keeps the automatic end instant through a daylight-saving overlap', async () => {
        render(<ScheduleReservationEditor {...props} serviceDate='2026-11-01' timeZone='America/New_York' onClose={vi.fn()} />);
        enterGuest();
        fireEvent.change(screen.getByLabelText('Starts'), {target: {value: '00:30'}});
        expect(screen.getByLabelText('Ends')).toHaveValue('01:30');
        expect(screen.getByRole('button', {name: 'Create'})).toBeEnabled();
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));
        await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
            startsAt: '2026-11-01T04:30:00.000Z', endsAt: '2026-11-01T05:30:00.000Z',
        })));
    });

    it('disables submission when the date, times or guest count are cleared or invalid', () => {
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
        expect(screen.getByLabelText('Ends')).toHaveValue('19:00');
        expect(submit).toBeEnabled();
        fireEvent.change(screen.getByLabelText('Ends'), {target: {value: ''}});
        expect(submit).toBeDisabled();
        fireEvent.change(screen.getByLabelText('Ends'), {target: {value: '19:30'}});
        fireEvent.change(screen.getByLabelText('Guests'), {target: {value: '0'}});
        expect(submit).toBeDisabled();
    });

    it('keeps the editor open when assignment fails', async () => {
        const close = vi.fn();

        mocks.update.mockRejectedValue(new Error('Table already reserved'));
        render(<ScheduleReservationEditor {...props} reservation={{...existing, tableId: 't'}} onClose={close} />);
        fireEvent.change(screen.getByLabelText('Notes'), {target: {value: 'Changed'}});
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        expect(await screen.findByText('Table already reserved')).toBeInTheDocument();
        expect(close).not.toHaveBeenCalled();
    });

    it('shows table conflicts in a dismissible error banner', async () => {
        mocks.update.mockRejectedValue(new Error('This table is already reserved during that time.'));
        render(<ScheduleReservationEditor {...props} reservation={{...existing, tableId: 't'}} onClose={vi.fn()} />);
        fireEvent.change(screen.getByLabelText('Notes'), {target: {value: 'Changed'}});
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        const banner = await screen.findByRole('alert');

        expect(banner).toHaveTextContent('This table is already reserved during that time.');
        expect(window.getComputedStyle(banner).borderLeftWidth).toBe('4px');
        fireEvent.click(screen.getByRole('button', {name: 'Close'}));
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});
