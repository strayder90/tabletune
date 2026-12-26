import {useMemo} from 'react';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useFloorMap} from '@/hooks/floorMaps.hooks';
import {useBookingGuests} from '@/hooks/guests.hooks';
import {useReservationsByEvent} from '@/hooks/reservations.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useDayToDayHolds, useHeldReservations} from '@/hooks/useTableHolds';
import {useOperationsTab} from '@/hooks/useOperationsTab';
import {useReservationMode} from '@/hooks/useReservationMode';
import {useTableStatusMap} from '@/hooks/useTableStatusMap';
import type {Event} from '@/types/firestore';
import {isEventOnWorkDay} from '@/utils/operations';
import {readEventZoneSnapshot} from '@modules/floorEditor/utils/eventZoneSnapshot';
import type {UseDashboardOverviewResult} from '@modules/dashboard/types';
import {
    ACTIVE_RESERVATION_STATUSES,
    buildActivityFeed,
    computeDashboardMetrics,
} from '@modules/dashboard/utils/dashboardOverview';

/**
 * Composes every dashboard data source into a single overview result.
 *
 * All hooks are unconditional and self-disable on null ids (mirrors
 * EventFloorPage). Disabled TanStack v5 queries report `isLoading: false`, so
 * OR-ing loading flags stays safe while ids resolve.
 *
 * Events, floor maps, reservations and tables are live, so a change by anybody
 * shows at once. The legacy `eventFloorMaps` snapshot query (`useEventFloorMap`)
 * is the exception: a snapshot never changes.
 */
export function useDashboardOverview(): UseDashboardOverviewResult {
    const {id: venueId, isLoading: venueLoading, dayToDayBusiness} = useActiveVenue();
    const mode = useReservationMode();
    const operationsTab = useOperationsTab(mode);
    // This page is about now: beside day to day there is only an event of the same working day, after working hours that event
    // is all there is left to look at, and a later event does not stand in for a cancelled one.
    const isToday = (event: Event | null) => event !== null && isEventOnWorkDay(event, mode.hours, mode.now);
    const hasEventToday = !mode.hasDayToDay || isToday(operationsTab.event);
    const isDayClosed = operationsTab.isDayClosed && hasEventToday;
    const showsEvent = isDayClosed || (hasEventToday && operationsTab.tab === 'event' && !operationsTab.cancelledEvent);
    const operations = {
        ...operationsTab, isDayClosed, tab: showsEvent ? 'event' as const : 'day' as const,
        showTabs: operationsTab.showTabs && (hasEventToday || isToday(operationsTab.cancelledEvent)),
    };
    // Without an event on screen none of the event queries below run.
    const activeEvent = showsEvent ? operationsTab.event : null;
    const snapshotId = activeEvent?.floorMapSnapshotId;

    // floorMapSnapshotId is a floorMaps document ID — fetch directly
    const directFloorMapQuery = useFloorMap(snapshotId);

    // Legacy event floor map snapshot path
    const snapshotQuery = useEventFloorMap(snapshotId);
    const originalFloorMapId = snapshotQuery.data?.originalFloorMapId;
    const snapshotFloorMapQuery = useFloorMap(originalFloorMapId);

    // Standard resolution: snapshot floor map first, then the direct snapshot
    const floorMapId = originalFloorMapId ?? snapshotId;
    const liveMap = snapshotFloorMapQuery.data ?? directFloorMapQuery.data ?? null;
    const snapshot = useMemo(() => readEventZoneSnapshot(snapshotQuery.data?.canvasData, venueId ?? '', floorMapId),
        [snapshotQuery.data?.canvasData, venueId, floorMapId]);
    const floorMap = useMemo(() => {
        if (!snapshot) return liveMap;
        const source = snapshotQuery.data;

        if (!source || !activeEvent) return liveMap;

        return {...(liveMap ?? {id: source.originalFloorMapId, venueId: source.venueId, organizationId: source.organizationId,
            name: activeEvent.floorMapName ?? activeEvent.name, activeMap: false, createdAt: source.createdAt, updatedAt: null}), ...snapshot};
    }, [liveMap, snapshot, snapshotQuery.data, activeEvent]);

    // Reservation / table queries are org- and venue-scoped (rules contract).
    // The event's own organizationId is the authoritative scope for
    // reservations; venueId scopes the tables-by-floor-map query.
    const reservationsQuery = useReservationsByEvent(activeEvent?.id, activeEvent?.organizationId);
    const tablesQuery = useTablesByFloorMap(venueId, floorMapId);
    const dayToDayHolds = useDayToDayHolds(activeEvent);
    const heldReservations = useHeldReservations(activeEvent, reservationsQuery.data);
    const statusMap = useTableStatusMap(heldReservations, dayToDayHolds);

    // Guest names for the activity feed and the floor search; a new booking in the live list brings its guest along.
    const guestsQuery = useBookingGuests(activeEvent?.organizationId, [...(reservationsQuery.data ?? []), ...dayToDayHolds]);

    const isLoading = venueLoading || (!mode.isResolved && !mode.error)
        || directFloorMapQuery.isLoading
        || snapshotQuery.isLoading
        || snapshotFloorMapQuery.isLoading
        || reservationsQuery.isLoading
        || tablesQuery.isLoading;

    // Legacy-path errors are excluded: the dual-path floor resolution always has
    // one guaranteed-miss query, so a permission failure on the legacy
    // eventFloorMaps collection must not surface a permanent error when the
    // direct snapshot path renders fine.
    const isError = mode.error
        || directFloorMapQuery.isError
        || tablesQuery.isError
        || reservationsQuery.isError;

    const reservations = useMemo(() => reservationsQuery.data ?? [], [reservationsQuery.data]);
    const tables = useMemo(() => snapshot?.tables ?? tablesQuery.data ?? [], [snapshot, tablesQuery.data]);

    // CRITICAL isolation: guestsQuery.isLoading / guestsQuery.isError must NOT
    // OR into the returned isLoading / isError. A slow or failed guest fetch
    // must never block (or error) the dashboard shell — missing profiles just
    // degrade to "Unknown" in the activity feed.
    const guestLookup = useMemo(
        () => new Map((guestsQuery.data ?? []).map((guest) => [guest.id, `${guest.firstName} ${guest.lastName}`])),
        [guestsQuery.data]
    );

    const metrics = useMemo(
        () => computeDashboardMetrics(tables, statusMap, reservations, floorMap?.canvasWidth ?? 0, floorMap?.canvasHeight ?? 0, floorMap?.secondLevel),
        [tables, statusMap, reservations, floorMap]
    );

    const bookings = useMemo(
        () => [...heldReservations.filter(({status}) => ACTIVE_RESERVATION_STATUSES.includes(status)), ...dayToDayHolds],
        [heldReservations, dayToDayHolds]
    );

    const feedItems = useMemo(
        () => buildActivityFeed(reservations, tables, guestLookup),
        [reservations, tables, guestLookup]
    );

    return {
        venueId,
        dayToDayBusiness,
        mode,
        operations,
        activeEvent,
        metrics,
        feedItems,
        floorMap,
        tables,
        statusMap,
        bookings,
        guests: guestsQuery.data ?? [],
        isLoading,
        isError,
    };
}
