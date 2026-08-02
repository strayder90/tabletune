import {useMemo} from 'react';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useEventsByVenue} from '@/hooks/events.hooks';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useFloorMap} from '@/hooks/floorMaps.hooks';
import {useReservationsByEvent} from '@/hooks/reservations.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useTableStatusMap} from '@/hooks/useTableStatusMap';
import type {UseDashboardOverviewResult} from '@modules/dashboard/types';
import {
    buildActivityFeed,
    computeDashboardMetrics,
    DASHBOARD_POLL_INTERVAL_MS,
    selectActiveEvent,
} from '@modules/dashboard/utils/dashboardOverview';

/**
 * Composes every dashboard data source into a single overview result.
 *
 * All hooks are unconditional and self-disable on null ids (mirrors
 * EventFloorPage). Disabled TanStack v5 queries report `isLoading: false`, so
 * OR-ing loading flags stays safe while ids resolve.
 */
export function useDashboardOverview(): UseDashboardOverviewResult {
    const {id: venueId, isLoading: venueLoading} = useActiveVenue();

    const eventsQuery = useEventsByVenue(venueId);
    const activeEvent = useMemo(() => selectActiveEvent(eventsQuery.data), [eventsQuery.data]);
    const snapshotId = activeEvent?.floorMapSnapshotId;

    // floorMapSnapshotId is a floorMaps document ID — fetch directly
    const directFloorMapQuery = useFloorMap(snapshotId);

    // Legacy event floor map snapshot path
    const snapshotQuery = useEventFloorMap(snapshotId);
    const originalFloorMapId = snapshotQuery.data?.originalFloorMapId;
    const snapshotFloorMapQuery = useFloorMap(originalFloorMapId);

    // Standard resolution: snapshot floor map first, then the direct snapshot
    const floorMapId = originalFloorMapId ?? snapshotId;
    const floorMap = snapshotFloorMapQuery.data ?? directFloorMapQuery.data ?? null;

    const reservationsQuery = useReservationsByEvent(activeEvent?.id, {refetchInterval: DASHBOARD_POLL_INTERVAL_MS});
    const tablesQuery = useTablesByFloorMap(floorMapId);
    const statusMap = useTableStatusMap(reservationsQuery.data);

    const isLoading = venueLoading
        || eventsQuery.isLoading
        || directFloorMapQuery.isLoading
        || snapshotQuery.isLoading
        || snapshotFloorMapQuery.isLoading
        || reservationsQuery.isLoading
        || tablesQuery.isLoading;

    // Legacy-path errors are excluded: the dual-path floor resolution always has
    // one guaranteed-miss query, so a permission failure on the legacy
    // eventFloorMaps collection must not surface a permanent error when the
    // direct snapshot path renders fine.
    const isError = eventsQuery.isError
        || directFloorMapQuery.isError
        || tablesQuery.isError
        || reservationsQuery.isError;

    const reservations = useMemo(() => reservationsQuery.data ?? [], [reservationsQuery.data]);
    const tables = useMemo(() => tablesQuery.data ?? [], [tablesQuery.data]);

    const metrics = useMemo(
        () => computeDashboardMetrics(tables, statusMap, reservations),
        [tables, statusMap, reservations]
    );

    const feedItems = useMemo(
        () => buildActivityFeed(reservations, tables),
        [reservations, tables]
    );

    return {
        venueId,
        activeEvent,
        metrics,
        feedItems,
        floorMap,
        tables,
        statusMap,
        isLoading,
        isError,
    };
}
