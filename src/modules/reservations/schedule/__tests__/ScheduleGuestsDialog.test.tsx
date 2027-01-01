import {render, screen, within} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import ScheduleGuestsDialog from '@modules/reservations/schedule/components/ScheduleGuestsDialog';
import type {ScheduleReservation} from '@/types/firestore';

const shared = {
    organizationId: 'o', venueId: 'v', guestId: 'ada', deposit: 0, depositCurrency: '', notes: '', tag: null, guestsCount: 2, tableId: 't', status: 'confirmed' as const,
    reservedBy: 'u', createdBy: 'u', createdAt: '', updatedAt: '',
};
const service = (id: string, time: string, more: object = {}) => ({
    ...shared, id, bookingType: 'service' as const, serviceDate: '2026-06-10', startsAt: `2026-06-10T${time}:00Z`, endsAt: null, ...more,
});
const ofEvent = (id: string, more: object = {}) => ({...shared, id, eventId: 'gala', date: '2026-06-10', time: '20:00', ...more});

function open(reservations: ScheduleReservation[], now = '09:00') {
    render(<ScheduleGuestsDialog dateLabel='Wednesday' reservations={reservations} guests={[{id: 'ada', firstName: 'Ada', lastName: 'Kos'}]} timeZone='UTC'
        now={Date.parse(`2026-06-10T${now}:00Z`)} onClose={vi.fn()} />);
}

const row = (label: string) => screen.getByText(label).parentElement!.parentElement!;

describe('the guests of a day', () => {
    test('says so when nobody is expected, without empty figures', () => {
        open([service('a', '10:00', {status: 'cancelled'})]);

        expect(screen.getByText('No guests yet')).toBeInTheDocument();
        expect(screen.queryByText('Average party')).not.toBeInTheDocument();
    });

    test('names who comes next, who has no table yet and who is on the wait list', () => {
        open([
            service('a', '10:00', {status: 'checked_in', guestsCount: 5}), service('b', '12:30', {guestsCount: 1, tableId: null}),
            ofEvent('c', {status: 'waiting', tableId: null, guestsCount: 4}),
        ]);

        expect(row('Next arrival')).toHaveTextContent('12:30 · Ada Kos · 1 guest');
        expect(row('Largest party')).toHaveTextContent('5 guests');
        expect(row('Wait list')).toHaveTextContent('4 guests');
        expect(row('Without a table')).toHaveTextContent('1 guest');
        expect(screen.getByText('50% of guests are checked in')).toBeInTheDocument();
    });

    test('leaves out what does not apply once everybody has come', () => {
        open([service('a', '10:00', {status: 'checked_in'})], '11:00');

        expect(screen.queryByText('Next arrival')).not.toBeInTheDocument();
        expect(screen.queryByText('Wait list')).not.toBeInTheDocument();
        expect(screen.queryByText('Without a table')).not.toBeInTheDocument();
        expect(screen.queryByText('Reservation tags')).not.toBeInTheDocument();
    });

    test('shows what to prepare for, with how often', () => {
        open([service('a', '10:00', {tag: 'Birthday'}), service('b', '11:00', {tag: 'VIP'}), service('c', '12:00', {tag: 'VIP'})]);
        const dialog = within(screen.getByRole('dialog'));

        expect(dialog.getByText('VIP × 2')).toBeInTheDocument();
        expect(dialog.getByText('Birthday')).toBeInTheDocument();
    });

    test('counts a tag that this version does not know too', () => {
        open([service('a', '10:00', {tag: 'Regular'}), service('b', '11:00', {tag: 'Regular'})]);

        expect(screen.getByText('Regular × 2')).toBeInTheDocument();
    });
});
