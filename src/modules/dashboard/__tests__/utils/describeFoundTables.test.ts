import {describe, expect, test} from 'vitest';

import type {BookingGuest, ScheduleReservation, Table} from '@/types/firestore';
import {describeFoundTables} from '@modules/dashboard/utils/describeFoundTables';

const table = (id: string, level?: 1 | 2) => ({id, label: `T${id}`, level} as Table);
const bookings = [{tableId: '1', guestId: 'ada'}, {tableId: '2', guestId: 'ben'}] as ScheduleReservation[];
const guests = [{id: 'ada', firstName: 'Ada', lastName: 'Lovelace'}, {id: 'ben', firstName: 'Ben', lastName: 'Nevis'}] as BookingGuest[];
const floor = {statusMap: {1: 'occupied'} as const, bookings, guests};

describe('what a search on the floor preview says it found', () => {
    test('names one table with its own guests and its state', () => {
        expect(describeFoundTables([table('1')], floor)).toBe('T1 · Ada Lovelace · Occupied');
    });

    test('says on which floor the table is, and that one without a state is free', () => {
        expect(describeFoundTables([table('3', 2)], {...floor, level: 1})).toBe('T3 · Free · Floor 2');
        expect(describeFoundTables([table('3')], {...floor, level: 1})).toBe('T3 · Free · Floor 1');
    });

    test.each([
        ['and how many of them are on the floor that is not on the screen', 1, '3 tables found · 1 on Floor 2'],
        ['also when somebody looks at the second floor', 2, '3 tables found · 2 on Floor 1'],
        ['and no floor on a map that has only one', undefined, '3 tables found'],
    ] as const)('counts several tables, %s', (_, level, text) => {
        expect(describeFoundTables([table('1'), table('2', 1), table('3', 2)], {...floor, level})).toBe(text);
    });

    test('says so when nothing matches', () => {
        expect(describeFoundTables([], floor)).toBe('No table or guest found');
    });
});
