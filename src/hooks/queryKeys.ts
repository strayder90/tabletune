import type {SupportTopic, VenueDays} from '@/types/firestore';

export const tableKeys = {
    all: ['tables'] as const,
    byVenue: (venueId: string) => [...tableKeys.all, 'venue', venueId] as const,
    byFloorMap: (venueId: string, floorMapId: string) => [...tableKeys.all, 'venue', venueId, 'floorMap', floorMapId] as const,
    detail: (tableId: string) => [...tableKeys.all, tableId] as const,
};

export const floorMapKeys = {
    all: ['floorMaps'] as const,
    byVenue: (venueId: string, organizationId: string) => [...floorMapKeys.all, 'venue', venueId, organizationId] as const,
    active: (venueId: string, organizationId: string) => [...floorMapKeys.byVenue(venueId, organizationId), 'active'] as const,
    detail: (mapId: string) => [...floorMapKeys.all, mapId] as const,
};

export const userKeys = {
    all: ['users'] as const,
    owners: ['users', 'owners'] as const,
    byOrganization: (orgId: string) => [...userKeys.all, 'organization', orgId] as const,
    byIds: (orgId: string, userIds: readonly string[]) => [...userKeys.byOrganization(orgId), 'ids', userIds] as const,
    detail: (userId: string) => [...userKeys.all, userId] as const,
};

/** Not a query: when the last password email went to this address. */
export const passwordEmailKeys = {
    sentTo: (email: string) => ['passwordEmails', email] as const,
};

export const paymentKeys = {
    all: ['payments'] as const,
    /** What every customer paid, in one answer. */
    list: ['payments', 'list'] as const,
    summary: ['payments', 'summary'] as const,
    ofCustomer: (organizationId: string) => [...paymentKeys.all, 'customer', organizationId] as const,
};

export const supportMessageKeys = {
    all: ['supportMessages'] as const,
    list: (topic: SupportTopic | null, count: number) => [...supportMessageKeys.all, 'list', topic, count] as const,
    detail: (messageId: string) => [...supportMessageKeys.all, 'detail', messageId] as const,
    latest: ['supportMessages', 'latest'] as const,
    /** Counted again for every new message. */
    counts: (latestId: string | null) => [...supportMessageKeys.all, 'counts', latestId] as const,
};

export const eventKeys = {
    all: ['events'] as const,
    byVenue: (venueId: string, organizationId: string) => [...eventKeys.all, 'venue', venueId, organizationId] as const,
    byVenueWithStatus: (venueId: string, status: string, organizationId: string) => [...eventKeys.byVenue(venueId, organizationId), status] as const,
    byOrganization: (orgId: string) => [...eventKeys.all, 'org', orgId] as const,
    current: (orgId: string) => [...eventKeys.byOrganization(orgId), 'current'] as const,
    active: (venueId: string, organizationId: string) => [...eventKeys.byVenue(venueId, organizationId), 'active'] as const,
    detail: (eventId: string) => [...eventKeys.all, eventId] as const,
};

export const eventFloorMapKeys = {
    all: ['eventFloorMaps'] as const,
    byVenue: (venueId: string, organizationId: string) => [...eventFloorMapKeys.all, 'venue', venueId, organizationId] as const,
    byEvent: (eventId: string, organizationId: string) => [...eventFloorMapKeys.all, 'event', eventId, organizationId] as const,
    detail: (snapshotId: string) => [...eventFloorMapKeys.all, snapshotId] as const,
};

export const guestKeys = {
    all: ['guest_profiles'] as const,
    lists: ['guest_profiles', 'organization'] as const,
    byOrganization: (orgId: string) => [...guestKeys.lists, orgId] as const,
    byIds: (orgId: string, guestIds: readonly string[]) => [...guestKeys.byOrganization(orgId), 'ids', guestIds] as const,
    byOrganizationWithPhone: (orgId: string, phoneNumber: string) => [...guestKeys.byOrganization(orgId), 'phoneNumber', phoneNumber] as const,
    detail: (guestId: string) => [...guestKeys.all, guestId] as const,
};

export const reservationKeys = {
    all: ['reservations'] as const,
    byVenue: (venueId: string, organizationId: string, created: VenueDays) =>
        [...reservationKeys.all, 'venue', venueId, organizationId, created.start, created.end, created.timeZone ?? null] as const,
    byVenueMonth: (venueId: string, organizationId: string, month: VenueDays) =>
        [...reservationKeys.byVenue(venueId, organizationId, month), 'month'] as const,
    service: (organizationId: string, venueId: string, from: string, through: string) =>
        [...reservationKeys.all, 'service', organizationId, venueId, from, through] as const,
    schedule: (organizationId: string, venueId: string, from: string, through: string) =>
        [...reservationKeys.all, 'schedule', organizationId, venueId, from, through] as const,
    byEvent: (eventId: string, organizationId: string) => [...reservationKeys.all, 'event', eventId, organizationId] as const,
    byEventWithStatus: (eventId: string, status: string, organizationId: string) => [...reservationKeys.byEvent(eventId, organizationId), status] as const,
    detail: (reservationId: string) => [...reservationKeys.all, reservationId] as const,
};

export const activityLogKeys = {
    all: ['activity_logs'] as const,
    byVenue: (venueId: string) => [...activityLogKeys.all, 'venue', venueId] as const,
    byVenueOrdered: (venueId: string) => [...activityLogKeys.byVenue(venueId), 'ordered'] as const,
    byOrganization: (orgId: string) => [...activityLogKeys.all, 'org', orgId] as const,
    detail: (logId: string) => [...activityLogKeys.all, logId] as const,
};

export const roleKeys = {
    all: ['roles'] as const,
    byOrganization: (orgId: string) => ['roles', 'organization', orgId] as const,
    list: (orgId: string) => ['roles', 'list', orgId] as const,
    detail: (roleId: string) => ['roles', roleId] as const,
};

export const permissionKeys = {
    all: ['permissions'] as const,
    detail: (permissionId: string) => ['permissions', permissionId] as const,
};

export const organizationKeys = {
    all: ['organizations'] as const,
    list: ['organizations', 'list'] as const,
    detail: (organizationId: string) => [...organizationKeys.all, organizationId] as const,
    usage: (organizationId: string) => [...organizationKeys.all, organizationId, 'usage'] as const,
};

export const registrationRequestKeys = {
    pending: ['registrationRequests', 'pending'] as const,
};

export const venueKeys = {
    all: ['venues'] as const,
    byOwner: (ownerId: string) => [...venueKeys.all, 'owner', ownerId] as const,
    byIds: (venueIds: string[]) => [...venueKeys.all, 'ids', venueIds] as const,
    detail: (venueId: string) => [...venueKeys.all, venueId] as const,
};
