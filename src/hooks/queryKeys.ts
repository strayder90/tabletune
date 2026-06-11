import type {TableStatus} from '@/types/firestore';

export const tableKeys = {
    all: ['tables'] as const,
    byVenue: (venueId: string) => [...tableKeys.all, 'venue', venueId] as const,
    byVenueWithStatus: (venueId: string, status: TableStatus) =>
        [...tableKeys.byVenue(venueId), status] as const,
    byFloorMap: (floorMapId: string) => [...tableKeys.all, 'floorMap', floorMapId] as const,
    detail: (tableId: string) => [...tableKeys.all, tableId] as const,
};

export const floorMapKeys = {
    all: ['floor_maps'] as const,
    byVenue: (venueId: string) => [...floorMapKeys.all, 'venue', venueId] as const,
    active: (venueId: string) => [...floorMapKeys.byVenue(venueId), 'active'] as const,
    detail: (mapId: string) => [...floorMapKeys.all, mapId] as const,
};
