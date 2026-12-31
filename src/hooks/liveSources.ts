import type {LiveSource} from '@/hooks/liveQuery';
import {eventKeys, floorMapKeys, tableKeys} from '@/hooks/queryKeys';
import * as eventService from '@/services/events';
import * as floorMapService from '@/services/floorMaps';
import * as tableService from '@/services/tables';
import type {Event, FloorMap, Table} from '@/types/firestore';

/** The same source for a page and for whoever opens it before the page is there, so that both share one listener. */
type Source<T> = Omit<LiveSource<T>, 'enabled'>;

export function operationalEventsSource(venueId: string, organizationId: string): Source<Event[]> {
    return {
        queryKey: eventKeys.operational(venueId, organizationId),
        read: () => eventService.getOperationalEvents(venueId, organizationId),
        watch: eventService.watchOperationalEvents(venueId, organizationId),
    };
}

export function activeFloorMapSource(venueId: string, organizationId: string): Source<FloorMap | null> {
    return {
        queryKey: floorMapKeys.active(venueId, organizationId),
        read: () => floorMapService.getActiveFloorMap(venueId, organizationId),
        watch: floorMapService.watchActiveFloorMap(venueId, organizationId),
    };
}

export function floorMapTablesSource(venueId: string, floorMapId: string): Source<Table[]> {
    return {
        queryKey: tableKeys.byFloorMap(venueId, floorMapId),
        read: () => tableService.getTablesByFloorMap(venueId, floorMapId),
        watch: tableService.watchTablesByFloorMap(venueId, floorMapId),
    };
}
