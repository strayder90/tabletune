import type {GuestProfile, ScheduleReservation, Table, TableStatus} from '@/types/firestore';
import type {FloorLevel} from '@/utils/floorLevels';
import {TABLE_STATUS_LABELS} from '@modules/dashboard/utils/dashboardOverview';
import {guestDisplayName} from '@modules/reservations/schedule/utils/scheduleData';

interface FloorState {
    statusMap: Record<string, TableStatus>;
    bookings: ScheduleReservation[];
    guests: GuestProfile[];
    /** The floor on screen, or nothing when the map has only one. */
    level?: FloorLevel;
}

/** What a search on the floor preview found, in words: one table with its guests, or how many there are. */
export function describeFoundTables(found: Table[], {statusMap, bookings, guests, level}: FloorState): string {
    if (!found.length) return 'No table or guest found';

    if (found.length > 1) {
        const elsewhere = level ? found.filter((table) => (table.level ?? 1) !== level).length : 0;

        return [`${found.length} tables found`, elsewhere && `${elsewhere} on Floor ${level === 1 ? 2 : 1}`].filter(Boolean).join(' · ');
    }

    const [table] = found;
    const guestIds = new Set(bookings.filter(({tableId}) => tableId === table.id).map(({guestId}) => guestId));
    const names = guests.filter(({id}) => guestIds.has(id)).map(guestDisplayName).join(', ');

    return [table.label, names, TABLE_STATUS_LABELS[statusMap[table.id] ?? 'free'], level && `Floor ${table.level ?? 1}`].filter(Boolean).join(' · ');
}
