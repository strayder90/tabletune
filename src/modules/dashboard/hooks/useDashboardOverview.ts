import {useMemo} from 'react';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useEventsByVenue} from '@/hooks/events.hooks';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useFloorMap} from '@/hooks/floorMaps.hooks';
import {useGuestsByOrganization} from '@/hooks/guests.hooks';
import {useReservationsByEvent} from '@/hooks/reservations.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useTableStatusMap} from '@/hooks/useTableStatusMap';
import {readEventZoneSnapshot} from '@modules/floorEditor/utils/eventZoneSnapshot';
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
 *
 * All overview sources poll on `DASHBOARD_POLL_INTERVAL_MS` so the live status
 * card stays fresh: events, the direct floor map snapshot, the legacy
 * original floor map, reservations, and tables. The legacy `eventFloorMaps`
 * snapshot query (`useEventFloorMap`) is the exception — it is an immutable
 * guaranteed-miss snapshot (legacy path), so it is never polled.
 */
export function useDashboardOverview(): UseDashboardOverviewResult {
    const {id: venueId, organizationId, isLoading: venueLoading, venuesResolved, venuesError, dayToDayBusiness} = useActiveVenue();

    const eventsQuery = useEventsByVenue(venueId, organizationId, {refetchInterval: DASHBOARD_POLL_INTERVAL_MS});
    const activeEvent = useMemo(() => selectActiveEvent(eventsQuery.data), [eventsQuery.data]);
    const snapshotId = activeEvent?.floorMapSnapshotId;

    // floorMapSnapshotId is a floorMaps document ID — fetch directly
    const directFloorMapQuery = useFloorMap(snapshotId, {refetchInterval: DASHBOARD_POLL_INTERVAL_MS});

    // Legacy event floor map snapshot path
    const snapshotQuery = useEventFloorMap(snapshotId);
    const originalFloorMapId = snapshotQuery.data?.originalFloorMapId;
    const snapshotFloorMapQuery = useFloorMap(originalFloorMapId, {refetchInterval: DASHBOARD_POLL_INTERVAL_MS});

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
    const reservationsQuery = useReservationsByEvent(activeEvent?.id, activeEvent?.organizationId, {refetchInterval: DASHBOARD_POLL_INTERVAL_MS});
    const tablesQuery = useTablesByFloorMap(venueId, floorMapId, {refetchInterval: DASHBOARD_POLL_INTERVAL_MS});
    const statusMap = useTableStatusMap(reservationsQuery.data);

    // Guest display names for the activity feed — polled so names stay in sync
    // with the live feed. Self-disables when there is no active event.
    //
    // ACCEPTED COST (MVP): this polls the full org guest collection every
    // DASHBOARD_POLL_INTERVAL_MS — an unbounded read that grows with guest
    // count. Precedent: EventAllTablesPage / useReservationsPage already fetch
    // full org lists, and TanStack Query dedupes the read. Phase-5 fix: embed
    // `guestName` directly on the reservation document at write time so the
    // feed never needs the guest collection (planned denormalization).
    const guestsQuery = useGuestsByOrganization(activeEvent?.organizationId, {refetchInterval: DASHBOARD_POLL_INTERVAL_MS});

    const isLoading = venueLoading || (!venuesResolved && !venuesError) || (Boolean(venueId && organizationId) && eventsQuery.data === undefined && !eventsQuery.isError)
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
    const isError = venuesError || eventsQuery.isError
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

    const feedItems = useMemo(
        () => buildActivityFeed(reservations, tables, guestLookup),
        [reservations, tables, guestLookup]
    );

    return {
        venueId,
        dayToDayBusiness,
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
