import {describe, expect, test} from 'vitest';

import type {ServiceReservation} from '@/types/firestore';
import {buildScheduleRows, isStillExpected} from '@modules/reservations/schedule/utils/scheduleRows';

const booking = (id: string, more: Partial<ServiceReservation> = {}): ServiceReservation => ({
    id, organizationId: 'o', venueId: 'v', bookingType: 'service', guestId: 'ada', tableId: 't', status: 'confirmed', guestsCount: 2, deposit: 0, depositCurrency: '',
    notes: '', tag: null, reservedBy: 'u', createdBy: 'u', createdAt: '', updatedAt: '', serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z', endsAt: null, ...more,
});
const rows = (reservations: ServiceReservation[]) => buildScheduleRows(reservations, [{id: 'ada', firstName: 'Ada', lastName: 'Kos'}], [{id: 't', label: 'T1', capacity: 4}], 'UTC');

describe('the list of a day', () => {
    test('is in the order of arrival, with a booking without a usable time at the end', () => {
        const list = rows([booking('broken', {startsAt: 'not a time'}), booking('late', {startsAt: '2026-06-10T20:00:00Z'}), booking('early')]);

        expect(list.map(({reservation, time}) => [reservation.id, time])).toEqual([['early', '12:00'], ['late', '20:00'], ['broken', '—']]);
    });

    test('names a table of another floor map, and a guest whose profile is gone', () => {
        const [row] = rows([booking('a', {tableId: 'elsewhere', guestId: 'gone'})]);

        expect(row).toMatchObject({guestName: 'Guest', tableLabel: 'Other floor map'});
        expect(rows([booking('b', {tableId: null})])[0]?.tableLabel).toBeUndefined();
    });
});

describe('guests still to come', () => {
    const noon = Date.parse('2026-06-10T12:00:00Z');
    const isExpected = (more: Partial<ServiceReservation>, minutes: number) => isStillExpected(rows([booking(`x${minutes}${JSON.stringify(more)}`, more)])[0]!, noon + minutes * 60_000);

    test.each([
        ['later today', {}, -30, true],
        ['late, with a table that waits for them', {}, 90, true],
        ['late by less than an hour, without a table', {tableId: null}, 59, true],
        ['late by an hour, without a table', {tableId: null}, 60, false],
        ['who already sit', {status: 'checked_in' as const}, 10, false],
        ['without a usable time', {startsAt: 'not a time'}, 90, true],
    ])('%s', (_, more, minutes, expected) => {
        expect(isExpected(more, minutes)).toBe(expected);
    });
});
