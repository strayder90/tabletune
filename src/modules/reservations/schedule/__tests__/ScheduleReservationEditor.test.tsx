import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';

import ScheduleReservationEditor from '@modules/reservations/schedule/components/ScheduleReservationEditor';
import type {ServiceReservation} from '@/types/firestore';

const mocks = vi.hoisted(() => ({create: vi.fn(), update: vi.fn(), guest: vi.fn()}));
vi.mock('@/hooks/reservations.hooks', () => ({
    useCreateServiceReservation: () => ({mutateAsync: mocks.create, isPending: false}),
    useUpdateServiceReservation: () => ({mutateAsync: mocks.update, isPending: false}),
}));
vi.mock('@/hooks/guests.hooks', () => ({
    useFindOrCreateGuest: () => ({mutateAsync: mocks.guest, isPending: false}),
}));

const existing: ServiceReservation = {
    id: 'b', organizationId: 'o', venueId: 'v', bookingType: 'service', guestId: 'g', tableId: 't',
    status: 'confirmed', guestsCount: 2, deposit: 0, depositCurrency: '', notes: '', tag: null,
    reservedBy: 'u', createdBy: 'u', createdAt: '', updatedAt: '', serviceDate: '2026-06-10',
    startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z',
};
const props = {
    organizationId: 'o', venueId: 'v', userId: 'u', serviceDate: '2026-06-10', timeZone: 'UTC', defaultTime: '12:00',
    tables: [{id: 't', label: 'T1', capacity: 4}], guests: [], operators: [{id: 'u', label: 'Operator'}],
};

describe('ScheduleReservationEditor', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.update.mockResolvedValue(undefined);
        mocks.create.mockResolvedValue('new');
    });

    it('saves the table selected on the restaurant floor', async () => {
        const close = vi.fn();
        render(<ScheduleReservationEditor {...props} initialTableId='t' guests={[{id: 'g', firstName: 'Alex', lastName: 'Smith'} as never]} onClose={close} />);
        fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Guest'}));
        fireEvent.click(screen.getByRole('option', {name: 'Alex Smith'}));
        fireEvent.click(screen.getByRole('button', {name: 'Save reservation'}));
        await waitFor(() => expect(close).toHaveBeenCalledOnce());
        expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({tableId: 't', guestId: 'g'}));
    });

    it('uses the shared guest contact fields when creating a guest', async () => {
        mocks.guest.mockResolvedValue('new-guest');
        const close = vi.fn();
        render(<ScheduleReservationEditor {...props} initialTableId='t' onClose={close} />);
        fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Guest'}));
        fireEvent.click(screen.getByRole('option', {name: 'Add a new guest'}));
        fireEvent.change(screen.getByLabelText(/First Name/), {target: {value: 'Ada'}});
        fireEvent.change(screen.getByLabelText(/Last Name/), {target: {value: 'Lovelace'}});
        fireEvent.change(screen.getByLabelText('Phone Number'), {target: {value: '+15551234567'}});
        fireEvent.change(screen.getByLabelText('Email'), {target: {value: 'ada@example.com'}});
        fireEvent.click(screen.getByRole('button', {name: 'Save reservation'}));
        await waitFor(() => expect(close).toHaveBeenCalledOnce());
        expect(mocks.guest).toHaveBeenCalledWith({organizationId: 'o', firstName: 'Ada', lastName: 'Lovelace',
            phoneNumber: '+15551234567', email: 'ada@example.com'});
    });

    it('saves edits with venue-local times', async () => {
        const close = vi.fn();
        render(<ScheduleReservationEditor {...props} reservation={existing} onClose={close} />);
        fireEvent.change(screen.getByLabelText('Guests'), {target: {value: '3'}});
        fireEvent.click(screen.getByRole('button', {name: 'Save reservation'}));
        await waitFor(() => expect(close).toHaveBeenCalledOnce());
        expect(mocks.update).toHaveBeenCalledWith({reservationId: 'b', data: expect.objectContaining({
            guestsCount: 3, reservedBy: 'u', startsAt: '2026-06-10T12:00:00.000Z',
        })});
    });

    it('keeps the editor open when capacity or availability fails', async () => {
        const close = vi.fn();
        render(<ScheduleReservationEditor {...props} reservation={existing} onClose={close} />);
        fireEvent.change(screen.getByLabelText('Guests'), {target: {value: '5'}});
        fireEvent.click(screen.getByRole('button', {name: 'Save reservation'}));
        expect(await screen.findByText(/cannot accommodate/)).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Guests'), {target: {value: '2'}});
        mocks.update.mockRejectedValue(new Error('Table already reserved'));
        fireEvent.click(screen.getByRole('button', {name: 'Save reservation'}));
        expect(await screen.findByText('Table already reserved')).toBeInTheDocument();
        expect(close).not.toHaveBeenCalled();
    });

    it('requires a guest for new bookings and cancels without saving', async () => {
        const close = vi.fn();
        render(<ScheduleReservationEditor {...props} onClose={close} />);
        fireEvent.click(screen.getByRole('button', {name: 'Save reservation'}));
        expect(await screen.findByText('Select or add a guest.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
        expect(close).toHaveBeenCalledOnce();
    });
});
