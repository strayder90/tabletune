import type {GuestProfile, ScheduleReservation, Table} from '@/types/firestore';
import {normalizeSearchText} from '@/utils/search';
import {getGuestSearchMatches} from '@modules/reservations/schedule/utils/scheduleData';

/**
 * Tables whose name or guest matches. A full table name wins, so "T1" does not also find T10, and the start of a table name
 * counts only when no guest matches, so the first letter of a guest does not light up every table.
 */
export function findTablesBySearch(tables: Table[], bookings: ScheduleReservation[], guests: GuestProfile[], query: string): Table[] {
    const search = normalizeSearchText(query);

    if (!search) return [];

    const named = tables.filter((table) => normalizeSearchText(table.label) === search);

    if (named.length) return named;

    const matches = getGuestSearchMatches(bookings, guests, query);
    const tableIds = new Set(bookings.filter((item) => matches.has(item.id)).map((item) => item.tableId));
    const booked = tables.filter((table) => tableIds.has(table.id));

    return booked.length ? booked : tables.filter((table) => normalizeSearchText(table.label).startsWith(search));
}
