import {useEffect, useMemo, useState} from 'react';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useFloorMap} from '@/hooks/floorMaps.hooks';
import {useBookingGuests} from '@/hooks/guests.hooks';
import {useReservationsByEvent} from '@/hooks/reservations.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useDayToDayHolds, useHeldReservations} from '@/hooks/useTableHolds';
import {useOperationsTab} from '@/hooks/useOperationsTab';
import {useReservationMode} from '@/hooks/useReservationMode';
import {useStableCallback} from '@/hooks/useStableCallback';
import {useTableStatusMap} from '@/hooks/useTableStatusMap';
import {joinQueries} from '@/utils/react-query/joinQueries';
import type {UseDashboardOverviewResult} from '@modules/dashboard/types';
import {
    ACTIVE_RESERVATION_STATUSES,
    buildActivityFeed,
    computeDashboardMetrics,
    hideUnknown,
} from '@modules/dashboard/utils/dashboardOverview';

// The snapshot validator includes the editor's file schemas. Fetch it only for a saved event layout.
function useSnapshotReader(needed: boolean) {
    const [reader, setReader] = useState<typeof import('@modules/floorEditor/utils/eventZoneSnapshot')>();
    const [failure, setFailure] = useState<{cause: unknown}>();

    useEffect(() => {
        if (!needed || reader) return;
        let active = true;

        void import('@modules/floorEditor/utils/eventZoneSnapshot').then(
            module => { if (active) setReader(module); },
            cause => { if (active) setFailure({cause}); }
        );

        return () => { active = false; };
    }, [needed, reader]);

    if (needed && failure) throw failure.cause;

    return reader;
}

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
    // This page is about now: after working hours only the event is left to look at.
    const showsEvent = operationsTab.isDayClosed || operationsTab.tab === 'event';
    const operations = {...operationsTab, tab: showsEvent ? 'event' as const : 'day' as const};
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
    const canvasData = snapshotQuery.data?.canvasData;
    const reader = useSnapshotReader(Boolean(canvasData));
    const snapshot = useMemo(() => reader?.readEventZoneSnapshot(canvasData, venueId ?? '', floorMapId),
        [reader, canvasData, venueId, floorMapId]);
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
    const {bookings: dayToDayHolds, ...dayToDay} = useDayToDayHolds(activeEvent);
    const heldReservations = useHeldReservations(activeEvent, reservationsQuery.data);
    const statusMap = useTableStatusMap(heldReservations, dayToDayHolds);

    // Guest names for the activity feed and the floor search; a new booking in the live list brings its guest along.
    const guestsQuery = useBookingGuests(activeEvent?.organizationId, reservationsQuery.data, dayToDayHolds);

    const isLoading = venueLoading || (!mode.isResolved && !mode.error)
        || directFloorMapQuery.isLoading
        || snapshotQuery.isLoading
        || (Boolean(canvasData) && !reader)
        || snapshotFloorMapQuery.isLoading
        || reservationsQuery.isLoading
        || dayToDay.isLoading
        || tablesQuery.isLoading;

    // Legacy-path errors are excluded: the dual-path floor resolution always has
    // one guaranteed-miss query, so a permission failure on the legacy
    // eventFloorMaps collection must not surface a permanent error when the
    // direct snapshot path renders fine.
    const isError = mode.error
        || directFloorMapQuery.isError
        || tablesQuery.isError
        || dayToDay.isError
        || reservationsQuery.isError;
    const failure = (mode.error && mode.failure) || joinQueries([directFloorMapQuery, tablesQuery, dayToDay, reservationsQuery]).error;
    // Without all bookings that take a table away, nobody can say which tables are free.
    const unknown = useMemo(() => ({bookings: mode.error || reservationsQuery.isError, tables: isError}), [mode.error, reservationsQuery.isError, isError]);
    const retry = useStableCallback(() => {
        if (mode.error) mode.retry();

        joinQueries([directFloorMapQuery, tablesQuery, dayToDay, reservationsQuery]).refetch();
    });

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
        () => hideUnknown(computeDashboardMetrics(tables, statusMap, reservations, floorMap?.canvasWidth ?? 0, floorMap?.canvasHeight ?? 0, floorMap?.secondLevel), unknown),
        [tables, statusMap, reservations, floorMap, unknown]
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
        failure,
        unknown,
        retry,
    };
}
