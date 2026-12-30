import {useMemo, useState} from 'react';

import {useStableCallback} from '@/hooks/useStableCallback';
import type {BookingGuest, ScheduleReservation, Table} from '@/types/firestore';
import {tablesAtLevel, type FloorLevel} from '@/utils/floorLevels';
import {findTablesBySearch} from '@modules/floorEditor/utils/tableSearch';

interface TableSearchOptions {
    tables: Table[];
    bookings: ScheduleReservation[];
    guests: BookingGuest[];
    level: FloorLevel;
    onLevelChange: (level: FloorLevel) => void;
    /** Shows the whole map: a match can be outside the part that is zoomed in on. */
    fitToScreen: () => void;
}

/** Finds tables on a floor by guest or table name, and goes to the other floor when the matches are only there. */
export function useTableSearch({tables, bookings, guests, level, onLevelChange, fitToScreen}: TableSearchOptions) {
    const [query, setQuery] = useState('');
    // Nothing at all without a search, so that new bookings do not make the canvas draw its highlights again.
    const foundTableIds = useMemo(
        () => query.trim() ? findTablesBySearch(tables, bookings, guests, query).map(({id}) => id) : undefined,
        [tables, bookings, guests, query]
    );

    const search = useStableCallback((next: string) => {
        setQuery(next);
        const found = findTablesBySearch(tables, bookings, guests, next);

        if (!found.length) return;

        if (!tablesAtLevel(found, level).length) onLevelChange(level === 1 ? 2 : 1);

        fitToScreen();
    });

    return {query, search, foundTableIds};
}
