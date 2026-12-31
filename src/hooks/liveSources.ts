import type {LiveSource} from '@/hooks/liveQuery';
import {eventKeys, floorMapKeys, tableKeys} from '@/hooks/queryKeys';
import * as eventService from '@/services/events';
import * as floorMapService from '@/services/floorMaps';
import * as tableService from '@/services/tables';
import type {Event, FloorMap, Table} from '@/types/firestore';

/** The same source for a page and for whoever opens it before the page is there, so that both share one listener. */
type Source<T> = Omit<LiveSource<T>, 'enabled'>;

export function currentEventsSource(organizationId: string): Source<Event[]> {
    return {
        queryKey: eventKeys.current(organizationId),
        read: () => eventService.getCurrentEvents(organizationId),
        watch: eventService.watchCurrentEvents(organizationId),
    };
}

export function eventSource(eventId: string): Source<Event | null> {
    return {
        queryKey: eventKeys.detail(eventId),
        read: () => eventService.getEvent(eventId),
        watch: eventService.watchEvent(eventId),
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
