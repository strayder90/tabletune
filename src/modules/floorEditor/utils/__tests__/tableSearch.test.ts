import {describe, expect, test} from 'vitest';

import type {GuestProfile, ScheduleReservation, Table} from '@/types/firestore';
import {findTablesBySearch} from '@modules/floorEditor/utils/tableSearch';

const tables = ['T1', 'T2', 'T10', 'VIP 1'].map((label) => ({id: label, label}) as Table);
const guests = [{id: 'g1', firstName: 'Teodora', lastName: 'Šarić'}, {id: 'g2', firstName: 'Ana', lastName: 'Lee'}] as GuestProfile[];
const bookings = [{id: 'b1', guestId: 'g1', tableId: 'T2'}, {id: 'b2', guestId: 'g2', tableId: null}] as ScheduleReservation[];

describe('findTablesBySearch', () => {
    test.each([
        ['a full table name, without the longer ones', 't1', ['T1']],
        ['the start of a table name', 'vip', ['VIP 1']],
        ['a guest, before tables that start with the same letter', 't', ['T2']],
        ['a guest without accents', 'saric', ['T2']],
        ['nothing for a guest without a table', 'ana', []],
        ['nothing for spaces', '  ', []],
    ])('finds %s', (_, query, labels) => {
        expect(findTablesBySearch(tables, bookings, guests, query).map((table) => table.label)).toEqual(labels);
    });
});
