/** When a list may forget a booking that was saved on this device, because the database has told of it. */
import {describe, expect, test} from 'vitest';

import {isKnown, isReported, withSavedBooking} from '@/hooks/savedBookings';
import type {ScheduleReservation} from '@/types/firestore';

type Save = Parameters<typeof isReported>[0];

const [before, now, later] = ['2030-06-10T10:00:00Z', '2030-06-10T11:00:00Z', '2030-06-10T12:00:00Z'];
const booking = (id: string, updatedAt?: string, tableId = 't1') => ({id, updatedAt, tableId, startsAt: id}) as unknown as ScheduleReservation;
const ofTable = {holds: ({tableId}: ScheduleReservation) => tableId === 't1', position: ({id}: ScheduleReservation) => id};
const save = (changes: Partial<Save> = {}): Save => ({id: 'b', booking: booking('b', now), replaced: before, ...changes}) as Save;

describe('a booking that was changed here', () => {
    test('is known once the answer is newer than what it replaced', () => {
        expect(isKnown(save(), [booking('b', before)])).toBe(false);
        expect(isKnown(save(), [booking('b', now)])).toBe(true);
        expect(isKnown(save(), [booking('b', later)])).toBe(true);
    });

    test('is not known from an answer without a time, or without the booking', () => {
        expect(isKnown(save(), [booking('b')])).toBe(false);
        expect(isKnown(save(), [booking('a', later)])).toBe(false);
        expect(isKnown(save(), null)).toBe(false);
    });

    test('is missing because a colleague moved or deleted it, when the list had it before', () => {
        expect(isReported(save(), ofTable, [], [booking('b', before)])).toBe(true);
        expect(isReported(save(), ofTable, [], [])).toBe(false);
    });

    test('with no times at all counts as reported once it has left the list', () => {
        expect(isReported(save({replaced: null}), ofTable, [], [booking('b')])).toBe(true);
    });
});

test('a booking that moved to another table is not expected back, unless an earlier save is still on its way', () => {
    const moved = save({booking: booking('b', now, 't2')});

    expect(isReported(moved, ofTable, [])).toBe(true);
    expect(isReported({...moved, isAwaited: true}, ofTable, [])).toBe(false);
    expect(isReported({...moved, isAwaited: true, isChecked: true}, ofTable, [])).toBe(true);
});

describe('showing it at once', () => {
    const [first, last] = [booking('a', now), booking('c', now)];

    test('puts it in its place and leaves the others the same objects', () => {
        const shown = withSavedBooking(save(), ofTable, [first, last]) as ScheduleReservation[];

        expect(shown.map(({id}) => id)).toEqual(['a', 'b', 'c']);
        expect([shown[0], shown[2]]).toEqual([first, last]);
        expect(shown[0]).toBe(first);
    });

    test('takes it out where it no longer belongs, and hands back the same list when it was never there', () => {
        const list = [first, last];

        expect(withSavedBooking(save({booking: null}), ofTable, [first, booking('b', before)])).toEqual([first]);
        expect(withSavedBooking(save({booking: null}), ofTable, list)).toBe(list);
    });

    test('one booking on its own is replaced, or gone once it is deleted', () => {
        expect(withSavedBooking(save(), ofTable, booking('b', before))).toMatchObject({updatedAt: now});
        expect(withSavedBooking(save({booking: null}), ofTable, booking('b', before))).toBeNull();
    });
});
