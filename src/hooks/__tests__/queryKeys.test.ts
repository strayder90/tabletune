import {describe, expect, test} from 'vitest';

import {
    activityLogKeys,
    eventFloorMapKeys,
    eventKeys,
    floorMapKeys,
    guestKeys,
    organizationKeys,
    permissionKeys,
    reservationKeys,
    roleKeys,
    tableKeys,
    userKeys,
} from '@/hooks/queryKeys';

describe('queryKeys — tableKeys', () => {
    test('all', () => {
        expect(tableKeys.all).toEqual(['tables']);
    });

    test('byVenue', () => {
        expect(tableKeys.byVenue('venue-1')).toEqual(['tables', 'venue', 'venue-1']);
    });

    test('byFloorMap', () => {
        expect(tableKeys.byFloorMap('venue-1', 'map-1')).toEqual([
            'tables', 'venue', 'venue-1', 'floorMap', 'map-1',
        ]);
    });

    test('detail', () => {
        expect(tableKeys.detail('table-1')).toEqual(['tables', 'table-1']);
    });
});

describe('queryKeys — floorMapKeys', () => {
    test('all', () => {
        expect(floorMapKeys.all).toEqual(['floorMaps']);
    });

    test('byVenue', () => {
        expect(floorMapKeys.byVenue('venue-1', 'org-1')).toEqual([
            'floorMaps', 'venue', 'venue-1', 'org-1',
        ]);
    });

    test('active', () => {
        expect(floorMapKeys.active('venue-1', 'org-1')).toEqual([
            'floorMaps', 'venue', 'venue-1', 'org-1', 'active',
        ]);
    });

    test('detail', () => {
        expect(floorMapKeys.detail('map-1')).toEqual(['floorMaps', 'map-1']);
    });
});

describe('queryKeys — userKeys', () => {
    test('all', () => {
        expect(userKeys.all).toEqual(['users']);
    });

    test('byOrganization', () => {
        expect(userKeys.byOrganization('org-1')).toEqual(['users', 'organization', 'org-1']);
    });

    test('detail', () => {
        expect(userKeys.detail('user-1')).toEqual(['users', 'user-1']);
    });
});

describe('queryKeys — eventKeys', () => {
    test('all', () => {
        expect(eventKeys.all).toEqual(['events']);
    });

    test('byVenue', () => {
        expect(eventKeys.byVenue('venue-1', 'org-1')).toEqual([
            'events', 'venue', 'venue-1', 'org-1',
        ]);
    });

    test('byVenueWithStatus', () => {
        expect(eventKeys.byVenueWithStatus('venue-1', 'live', 'org-1')).toEqual([
            'events', 'venue', 'venue-1', 'org-1', 'live',
        ]);
    });

    test('byOrganization', () => {
        expect(eventKeys.byOrganization('org-1')).toEqual(['events', 'org', 'org-1']);
    });

    test('active', () => {
        expect(eventKeys.active('venue-1', 'org-1')).toEqual([
            'events', 'venue', 'venue-1', 'org-1', 'active',
        ]);
    });

    test('detail', () => {
        expect(eventKeys.detail('event-1')).toEqual(['events', 'event-1']);
    });
});

describe('queryKeys — eventFloorMapKeys', () => {
    test('all', () => {
        expect(eventFloorMapKeys.all).toEqual(['eventFloorMaps']);
    });

    test('byVenue', () => {
        expect(eventFloorMapKeys.byVenue('venue-1', 'org-1')).toEqual([
            'eventFloorMaps', 'venue', 'venue-1', 'org-1',
        ]);
    });

    test('byEvent', () => {
        expect(eventFloorMapKeys.byEvent('event-1', 'org-1')).toEqual([
            'eventFloorMaps', 'event', 'event-1', 'org-1',
        ]);
    });

    test('detail', () => {
        expect(eventFloorMapKeys.detail('snap-1')).toEqual(['eventFloorMaps', 'snap-1']);
    });
});

describe('queryKeys — guestKeys', () => {
    test('all', () => {
        expect(guestKeys.all).toEqual(['guest_profiles']);
    });

    test('byOrganization', () => {
        expect(guestKeys.byOrganization('org-1')).toEqual([
            'guest_profiles', 'organization', 'org-1',
        ]);
    });

    test('byOrganizationWithPhone', () => {
        expect(guestKeys.byOrganizationWithPhone('org-1', '+123')).toEqual([
            'guest_profiles', 'organization', 'org-1', 'phoneNumber', '+123',
        ]);
    });

    test('detail', () => {
        expect(guestKeys.detail('guest-1')).toEqual(['guest_profiles', 'guest-1']);
    });
});

describe('queryKeys — reservationKeys', () => {
    test('all', () => {
        expect(reservationKeys.all).toEqual(['reservations']);
    });

    test('byVenue', () => {
        expect(reservationKeys.byVenue('venue-1', 'org-1', {start: '2026-06-01', end: '2026-06-30', timeZone: 'Europe/Paris'})).toEqual([
            'reservations', 'venue', 'venue-1', 'org-1', '2026-06-01', '2026-06-30', 'Europe/Paris',
        ]);
    });

    test('byEvent', () => {
        expect(reservationKeys.byEvent('event-1', 'org-1')).toEqual([
            'reservations', 'event', 'event-1', 'org-1',
        ]);
    });

    test('byEventWithStatus', () => {
        expect(reservationKeys.byEventWithStatus('event-1', 'confirmed', 'org-1')).toEqual([
            'reservations', 'event', 'event-1', 'org-1', 'confirmed',
        ]);
    });

    test('detail', () => {
        expect(reservationKeys.detail('res-1')).toEqual(['reservations', 'res-1']);
    });
});

describe('queryKeys — activityLogKeys', () => {
    test('all', () => {
        expect(activityLogKeys.all).toEqual(['activity_logs']);
    });

    test('byVenue', () => {
        expect(activityLogKeys.byVenue('venue-1')).toEqual(['activity_logs', 'venue', 'venue-1']);
    });

    test('byVenueOrdered', () => {
        expect(activityLogKeys.byVenueOrdered('venue-1')).toEqual([
            'activity_logs', 'venue', 'venue-1', 'ordered',
        ]);
    });

    test('byOrganization', () => {
        expect(activityLogKeys.byOrganization('org-1')).toEqual([
            'activity_logs', 'org', 'org-1',
        ]);
    });

    test('detail', () => {
        expect(activityLogKeys.detail('log-1')).toEqual(['activity_logs', 'log-1']);
    });
});

describe('queryKeys — roleKeys (org-owned roles)', () => {
    test('all', () => {
        expect(roleKeys.all).toEqual(['roles']);
    });

    test('byOrganization', () => {
        expect(roleKeys.byOrganization('org-1')).toEqual(['roles', 'organization', 'org-1']);
    });

    test('list', () => {
        expect(roleKeys.list('org-1')).toEqual(['roles', 'list', 'org-1']);
    });

    test('detail', () => {
        expect(roleKeys.detail('org-1:manager')).toEqual(['roles', 'org-1:manager']);
    });
});

describe('queryKeys — permissionKeys', () => {
    test('all', () => {
        expect(permissionKeys.all).toEqual(['permissions']);
    });

    test('detail', () => {
        expect(permissionKeys.detail('dashboard.view')).toEqual(['permissions', 'dashboard.view']);
    });
});

describe('queryKeys — organizationKeys', () => {
    test('all', () => {
        expect(organizationKeys.all).toEqual(['organizations']);
    });

    test('detail', () => {
        expect(organizationKeys.detail('org-1')).toEqual(['organizations', 'org-1']);
    });
});