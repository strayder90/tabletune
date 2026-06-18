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

export const userKeys = {
    all: ['users'] as const,
    byOrganization: (orgId: string) => [...userKeys.all, 'organization', orgId] as const,
    detail: (userId: string) => [...userKeys.all, userId] as const,
};

export const eventKeys = {
    all: ['events'] as const,
    byVenue: (venueId: string) => [...eventKeys.all, 'venue', venueId] as const,
    byVenueWithStatus: (venueId: string, status: string) => [...eventKeys.byVenue(venueId), status] as const,
    byOrganization: (orgId: string) => [...eventKeys.all, 'org', orgId] as const,
    detail: (eventId: string) => [...eventKeys.all, eventId] as const,
};

export const eventFloorMapKeys = {
    all: ['event_floor_maps'] as const,
    byEvent: (eventId: string) => [...eventFloorMapKeys.all, 'event', eventId] as const,
    detail: (snapshotId: string) => [...eventFloorMapKeys.all, snapshotId] as const,
};

export const guestKeys = {
    all: ['guest_profiles'] as const,
    byOrganization: (orgId: string) => [...guestKeys.all, 'organization', orgId] as const,
    byOrganizationWithPhone: (orgId: string, phone: string) => [...guestKeys.byOrganization(orgId), 'phone', phone] as const,
    detail: (guestId: string) => [...guestKeys.all, guestId] as const,
};

export const reservationKeys = {
    all: ['reservations'] as const,
    byVenue: (venueId: string) => [...reservationKeys.all, 'venue', venueId] as const,
    byEvent: (eventId: string) => [...reservationKeys.all, 'event', eventId] as const,
    byEventWithStatus: (eventId: string, status: string) => [...reservationKeys.byEvent(eventId), status] as const,
    detail: (reservationId: string) => [...reservationKeys.all, reservationId] as const,
};

export const activityLogKeys = {
    all: ['activity_logs'] as const,
    byVenue: (venueId: string) => [...activityLogKeys.all, 'venue', venueId] as const,
    byVenueOrdered: (venueId: string) => [...activityLogKeys.byVenue(venueId), 'ordered'] as const,
    byOrganization: (orgId: string) => [...activityLogKeys.all, 'org', orgId] as const,
    detail: (logId: string) => [...activityLogKeys.all, logId] as const,
};
