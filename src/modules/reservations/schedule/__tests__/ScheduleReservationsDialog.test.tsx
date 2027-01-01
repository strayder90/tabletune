import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import ScheduleReservationsDialog from '@modules/reservations/schedule/components/ScheduleReservationsDialog';
import type {GuestProfile, ServiceReservation} from '@/types/firestore';
import {settled} from '@/testing/settled';

const guest = (id: string, firstName: string): GuestProfile => ({
    id, organizationId: 'o', firstName, lastName: 'Lee', phoneNumber: null, email: '', notes: '', tags: [], createdAt: '', updatedAt: '',
});
const booking = (id: string, guestId: string, time: string, more: Partial<ServiceReservation> = {}): ServiceReservation => ({
    id, organizationId: 'o', venueId: 'v', bookingType: 'service', guestId, tableId: 't', status: 'confirmed', guestsCount: 2,
    deposit: 0, depositCurrency: '', notes: '', tag: null, reservedBy: 'u', createdBy: 'u', createdAt: '', updatedAt: '',
    serviceDate: '2026-06-10', startsAt: `2026-06-10T${time}:00Z`, ...more,
});

function renderDialog() {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    render(<ScheduleReservationsDialog dateLabel='Wednesday' timeZone='UTC' onSelect={onSelect} onClose={onClose}
        guests={[guest('ada', 'Ada'), guest('jose', 'José')]} tables={[{id: 't', label: 'T1', capacity: 4}]}
        reservations={[booking('late', 'ada', '19:00', {tableId: null}), booking('early', 'jose', '12:00', {status: 'checked_in'})]} />);

    return {onSelect, onClose};
}

const names = () => screen.getAllByRole('button', {name: /guests, /}).map((row) => row.getAttribute('aria-label'));

describe('ScheduleReservationsDialog', () => {
    test('lists the reservations by arrival and opens the chosen one', () => {
        const {onSelect} = renderDialog();

        expect(names()).toEqual(['José Lee, 2 guests, 12:00', 'Ada Lee, 2 guests, 19:00']);
        expect(screen.getByText('No table')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: /^Ada Lee/}));
        expect(onSelect).toHaveBeenCalledWith('late');
    });

    test('opens the search from its icon, and Escape closes the search but not the dialog', async () => {
        const {onClose} = renderDialog();

        expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Search guests'}));
        const input = screen.getByRole('textbox');
        expect(input).toHaveFocus();
        fireEvent.change(input, {target: {value: 'jose'}});
        expect(names()).toEqual(['José Lee, 2 guests, 12:00']);
        expect(screen.getByRole('status')).toHaveTextContent('1 of 2');
        fireEvent.keyDown(input, {key: 'Escape'});
        expect(names()).toHaveLength(2);
        expect(onClose).not.toHaveBeenCalled();
        await settled();
    });

    test('retracts and clears the search on a click elsewhere, without swallowing that click', async () => {
        const {onSelect} = renderDialog();

        fireEvent.click(screen.getByRole('button', {name: 'Search guests'}));
        // The click-away listener starts listening one tick after it mounts.
        await act(() => new Promise((resolve) => { setTimeout(resolve, 0); }));
        fireEvent.change(screen.getByRole('textbox'), {target: {value: 'jose'}});
        fireEvent.click(screen.getByRole('button', {name: /^José Lee/}));

        expect(onSelect).toHaveBeenCalledWith('early');
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
        expect(names()).toHaveLength(2);
    });

    test('filters by status, offered in the order a booking goes through them', () => {
        renderDialog();
        expect(within(screen.getByRole('group', {name: 'Filter by status'})).getAllByRole('button').map((button) => button.textContent))
            .toEqual(['All 2', 'Reserved 1', 'Checked 1']);
        fireEvent.click(screen.getByRole('button', {name: 'Reserved 1'}));
        expect(names()).toEqual(['Ada Lee, 2 guests, 19:00']);
        fireEvent.click(screen.getByRole('button', {name: 'All 2'}));
        expect(names()).toHaveLength(2);
    });

    test('says why the list is empty: nobody booked, or nobody fits the search', () => {
        const {unmount} = render(<ScheduleReservationsDialog dateLabel='Wednesday' timeZone='UTC' onSelect={vi.fn()} onClose={vi.fn()} guests={[]} tables={[]} reservations={[]} />);

        expect(screen.getByText('No reservations yet')).toBeInTheDocument();
        unmount();
        renderDialog();
        fireEvent.click(screen.getByRole('button', {name: 'Search guests'}));
        fireEvent.change(screen.getByRole('textbox'), {target: {value: 'nobody'}});
        expect(screen.getByText('No matching reservations')).toBeInTheDocument();
    });
});
