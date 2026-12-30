import {fireEvent, render, screen, within} from '@testing-library/react';
import {expect, test, vi} from 'vitest';

import SchedulePhoneDay from '@modules/reservations/schedule/components/SchedulePhoneDay';
import type {GuestProfile, ServiceReservation} from '@/types/firestore';

const booking = (id: string, time: string, status: ServiceReservation['status']) => ({
    id, bookingType: 'service', serviceDate: '2026-06-10', startsAt: `2026-06-10T${time}:00Z`, guestId: id, tableId: 't', guestsCount: 2, status,
}) as ServiceReservation;
const names = () => screen.queryAllByRole('button', {name: /guests, /}).map((row) => row.getAttribute('aria-label')!.split(',')[0]);

function renderDay(now: number, matchedIds?: Set<string>, onOpenUnassigned = vi.fn()) {
    const reservations = [booking('Seated', '18:30', 'checked_in'), {...booking('Missed', '15:00', 'waiting'), tableId: null}, booking('Late', '19:30', 'confirmed'),
        booking('Next', '20:30', 'confirmed'), booking('Waiting', '21:00', 'waiting')];
    render(<SchedulePhoneDay date='2026-06-10' dateLabel='Wednesday' now={now} reservations={reservations} unassignedIds={new Set(['Waiting'])} matchedIds={matchedIds}
        guests={reservations.map(({id}) => ({id, firstName: id, lastName: ''}) as GuestProfile)} tables={[{id: 't', label: 'T1', capacity: 4}]}
        timeZone='UTC' onClearSearch={vi.fn()} onOpen={vi.fn()} onOpenUnassigned={onOpenUnassigned} />);
}

test('starts today with late and coming guests, and shows the others on request', () => {
    renderDay(Date.parse('2026-06-10T20:00:00Z'));
    expect(names()).toEqual(['Late', 'Next']);

    fireEvent.click(screen.getByRole('button', {name: 'Show 2 seated or earlier'}));
    expect(names()).toEqual(['Missed', 'Seated', 'Late', 'Next']);
    expect(screen.getByRole('status')).toHaveTextContent('5 reservations · 10 guests');
    fireEvent.click(screen.getByRole('button', {name: 'Hide earlier'}));
    expect(names()).toEqual(['Late', 'Next']);
});

test('keeps guests without a table folded away in their own list', () => {
    renderDay(NaN);
    expect(names()).not.toContain('Waiting');

    fireEvent.click(screen.getByRole('button', {name: /Needs a table/}));
    expect(within(screen.getByRole('list', {name: 'Reservations without a table'})).getByRole('button', {name: /^Waiting/})).toBeInTheDocument();
});

test('shows everything a search finds right in the list, also earlier guests and those without a table', () => {
    const onOpenUnassigned = vi.fn();
    renderDay(Date.parse('2026-06-10T20:00:00Z'), new Set(['Seated', 'Waiting']), onOpenUnassigned);

    expect(names()).toEqual(['Seated', 'Waiting']);
    expect(screen.getByRole('status')).toHaveTextContent('2 of 5 reservations');
    expect(screen.queryByText('Needs a table')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', {name: /^Waiting/}));
    expect(onOpenUnassigned).toHaveBeenCalledWith('Waiting');
});

test('shows everybody on another day', () => {
    renderDay(NaN);
    expect(names()).toEqual(['Missed', 'Seated', 'Late', 'Next']);
});
