import {describe, expect, test} from 'vitest';

import type {Event, Reservation, Table} from '@/types/firestore';
import {
    ACTIVE_RESERVATION_STATUSES,
    buildActivityFeed,
    computeDashboardMetrics,
    computeLiveStatusRows,
    countFloorStatuses,
    formatRelativeTime,
    selectActiveEvent,
    TABLE_STATUS_LABELS,
} from '@modules/dashboard/utils/dashboardOverview';

function makeEvent(overrides: Partial<Event> & {id: string}): Event {
    return {
        organizationId: 'org-1',
        venueId: 'venue-1',
        name: 'Test Event',
        description: '',
        startDate: '2026-01-01T20:00:00.000Z',
        endDate: '2026-01-02T04:00:00.000Z',
        floorMapSnapshotId: 'snap-1',
        status: 'confirmed',
        isActive: false,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        ...overrides,
    };
}

function makeTable(overrides: Partial<Table> & {id: string}): Table {
    return {
        venueId: 'venue-1',
        floorMapId: 'map-1',
        label: 'Table 1',
        capacity: 4,
        shape: 'round',
        positionX: 100,
        positionY: 100,
        width: 80,
        height: 80,
        rotation: 0,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        ...overrides,
    };
}

function makeReservation(overrides: Partial<Reservation> & {id: string}): Reservation {
    return {
        organizationId: 'org-1',
        venueId: 'venue-1',
        eventId: 'evt-1',
        guestId: 'guest-1',
        tableId: 'table-1',
        status: 'confirmed',
        guestsCount: 2,
        deposit: 0,
        depositCurrency: 'USD',
        notes: '',
        date: '2026-01-01',
        time: '22:00',
        tag: null,
        reservedBy: 'user-1',
        createdAt: '2026-01-01T20:00:00.000Z',
        updatedAt: '2026-01-01T20:00:00.000Z',
        createdBy: 'user-1',
        ...overrides,
    };
}

describe('ACTIVE_RESERVATION_STATUSES', () => {
    test('contains exactly the active statuses', () => {
        expect(ACTIVE_RESERVATION_STATUSES).toEqual([
            'pending',
            'confirmed',
            'arrived',
            'checked_in',
            'waiting',
        ]);
    });
});

describe('selectActiveEvent', () => {
    test('returns the event flagged isActive', () => {
        const events = [
            makeEvent({id: 'evt-1', isActive: false}),
            makeEvent({id: 'evt-2', isActive: true, name: 'Active Night'}),
        ];
        expect(selectActiveEvent(events)?.id).toBe('evt-2');
    });

    test('returns null when no event is active', () => {
        const events = [makeEvent({id: 'evt-1', isActive: false})];
        expect(selectActiveEvent(events)).toBeNull();
    });

    test('returns null for undefined events', () => {
        expect(selectActiveEvent(undefined)).toBeNull();
    });

    test('returns null when the active event is cancelled', () => {
        const events = [makeEvent({id: 'evt-1', isActive: true, status: 'cancelled'})];
        expect(selectActiveEvent(events)).toBeNull();
    });

    test('returns null when the active event is completed', () => {
        const events = [makeEvent({id: 'evt-1', isActive: true, status: 'completed'})];
        expect(selectActiveEvent(events)).toBeNull();
    });

    test('returns the event when active and status is confirmed', () => {
        const events = [makeEvent({id: 'evt-1', isActive: true, status: 'confirmed'})];
        expect(selectActiveEvent(events)?.id).toBe('evt-1');
    });
});

describe('computeDashboardMetrics', () => {
    test('counts reservations with active statuses including waiting and null tableId', () => {
        const tables: Table[] = [];
        const reservations = [
            makeReservation({id: 'r-1', status: 'pending'}),
            makeReservation({id: 'r-2', status: 'confirmed'}),
            makeReservation({id: 'r-3', status: 'arrived'}),
            makeReservation({id: 'r-4', status: 'checked_in'}),
            makeReservation({id: 'r-5', status: 'waiting'}),
            makeReservation({id: 'r-6', status: 'cancelled'}),
            makeReservation({id: 'r-7', status: 'no_show'}),
            makeReservation({id: 'r-8', status: 'completed'}),
            makeReservation({id: 'r-9', status: 'confirmed', tableId: null}),
        ];
        const metrics = computeDashboardMetrics(tables, {}, reservations);

        expect(metrics.find((m) => m.id === 'metric-reservations')?.value).toBe('6');
    });

    test('sums guestsCount over the active reservation set only', () => {
        const reservations = [
            makeReservation({id: 'r-1', status: 'waiting', guestsCount: 4}),
            makeReservation({id: 'r-2', status: 'confirmed', guestsCount: 3}),
            makeReservation({id: 'r-3', status: 'cancelled', guestsCount: 10}),
        ];
        const metrics = computeDashboardMetrics([], {}, reservations);

        expect(metrics.find((m) => m.id === 'metric-guests')?.value).toBe('7');
    });

    test('computes rounded occupancy from booked tables', () => {
        const tables = [
            makeTable({id: 't-1'}),
            makeTable({id: 't-2'}),
            makeTable({id: 't-3'}),
        ];
        const statusMap = {'t-1': 'reserved' as const};
        const metrics = computeDashboardMetrics(tables, statusMap, []);

        expect(metrics.find((m) => m.id === 'metric-occupancy')?.value).toBe('33%');
    });

    test('returns 0% occupancy when there are no tables', () => {
        const metrics = computeDashboardMetrics([], {}, []);

        expect(metrics.find((m) => m.id === 'metric-occupancy')?.value).toBe('0%');
    });

    test('counts only reserved or occupied tables as booked', () => {
        const tables = [
            makeTable({id: 't-1'}),
            makeTable({id: 't-2'}),
            makeTable({id: 't-3'}),
            makeTable({id: 't-4'}),
        ];
        const statusMap = {
            't-1': 'reserved',
            't-2': 'occupied',
            't-3': 'free',
        } as Record<string, 'reserved' | 'occupied' | 'free'>;
        const metrics = computeDashboardMetrics(tables, statusMap, []);

        expect(metrics.find((m) => m.id === 'metric-occupancy')?.value).toBe('50%');
    });

    test('counts VIP tables only when vip_booth and booked', () => {
        const tables = [
            makeTable({id: 't-1', shape: 'vip_booth'}),
            makeTable({id: 't-2', shape: 'vip_booth'}),
            makeTable({id: 't-3', shape: 'rectangle'}),
        ];
        const statusMap = {
            't-1': 'reserved',
            't-2': 'free',
            't-3': 'reserved',
        } as Record<string, 'reserved' | 'occupied' | 'free'>;
        const metrics = computeDashboardMetrics(tables, statusMap, []);

        expect(metrics.find((m) => m.id === 'metric-vip')?.value).toBe('1');
    });

    test('defaults a vip_booth with no status entry to free (not booked)', () => {
        const tables = [
            makeTable({id: 't-1', shape: 'vip_booth'}),
            makeTable({id: 't-2', shape: 'vip_booth'}),
        ];
        const statusMap = {'t-1': 'reserved'} as Record<string, 'reserved' | 'occupied' | 'free'>;
        const metrics = computeDashboardMetrics(tables, statusMap, []);

        // t-2 has no statusMap entry → falls back to free → not booked
        expect(metrics.find((m) => m.id === 'metric-vip')?.value).toBe('1');
    });

    test('excludes unplaced tables (null position) from the occupancy denominator', () => {
        const tables = [
            makeTable({id: 't-1'}),
            makeTable({id: 't-2'}),
            makeTable({id: 't-3'}),
            makeTable({id: 't-4', positionX: null, positionY: null}),
        ];
        const statusMap = {'t-1': 'reserved' as const};
        const metrics = computeDashboardMetrics(tables, statusMap, []);

        // Denominator = 3 positioned tables, 1 booked → 33% (NOT 1/4 = 25%)
        expect(metrics.find((m) => m.id === 'metric-occupancy')?.value).toBe('33%');
    });

    test('excludes unplaced VIP booths from the VIP metric', () => {
        const tables = [
            makeTable({id: 't-1', shape: 'vip_booth'}),
            makeTable({id: 't-2', shape: 'vip_booth', positionX: null, positionY: null}),
        ];
        const statusMap = {
            't-1': 'reserved',
            't-2': 'reserved',
        } as Record<string, 'reserved' | 'occupied' | 'free'>;
        const metrics = computeDashboardMetrics(tables, statusMap, []);

        expect(metrics.find((m) => m.id === 'metric-vip')?.value).toBe('1');
    });

    test('excludes off-canvas tables from the occupancy denominator', () => {
        const tables = [
            makeTable({id: 't-1'}),
            makeTable({id: 't-2'}),
            makeTable({id: 't-3'}),
            // Positioned but fully outside the 1000×800 canvas — invisible ghost
            makeTable({id: 't-4', positionX: 5000, positionY: 5000}),
        ];
        const statusMap = {'t-1': 'reserved' as const, 't-4': 'occupied' as const};
        const metrics = computeDashboardMetrics(tables, statusMap, [], 1000, 800);

        // Denominator = 3 canvas-visible tables, 1 booked → 33% (NOT 1/4 = 25%)
        expect(metrics.find((m) => m.id === 'metric-occupancy')?.value).toBe('33%');
    });

    test('excludes off-canvas VIP booths from the VIP metric', () => {
        const tables = [
            makeTable({id: 't-1', shape: 'vip_booth'}),
            makeTable({id: 't-2', shape: 'vip_booth', positionX: 5000, positionY: 5000}),
        ];
        const statusMap = {
            't-1': 'reserved',
            't-2': 'reserved',
        } as Record<string, 'reserved' | 'occupied' | 'free'>;
        const metrics = computeDashboardMetrics(tables, statusMap, [], 1000, 800);

        expect(metrics.find((m) => m.id === 'metric-vip')?.value).toBe('1');
    });

    test('returns four metric cards with fixed labels and tones', () => {
        const metrics = computeDashboardMetrics([], {}, []);

        expect(metrics).toHaveLength(4);
        expect(metrics.map((m) => m.id)).toEqual([
            'metric-reservations',
            'metric-guests',
            'metric-occupancy',
            'metric-vip',
        ]);
        expect(metrics[0].tone).toBe('primary');
        expect(metrics[1].tone).toBe('gold');
        expect(metrics[2].tone).toBe('success');
        expect(metrics[3].tone).toBe('warning');
        expect(metrics[0].description).toBe('Active reservations for the current event');
        expect(metrics[1].description).toBe('Guests expected for the current event');
        expect(metrics[2].description).toBe('Table utilization based on reservations');
        expect(metrics[3].description).toBe('Reserved premium table inventory');
    });
});

describe('computeLiveStatusRows', () => {
    test('returns an empty array when there is no active event', () => {
        expect(computeLiveStatusRows(null, [], {}, [])).toEqual([]);
    });

    test('computes all six rows with the exact formulas', () => {
        const event = makeEvent({id: 'evt-1', name: 'Neon Night'});
        const tables = [
            makeTable({id: 't-1', capacity: 4, shape: 'vip_booth'}),
            makeTable({id: 't-2', capacity: 6}),
            makeTable({id: 't-3', capacity: 8}),
            makeTable({id: 't-4', capacity: 2, shape: 'vip_booth'}),
        ];
        const reservations = [
            makeReservation({id: 'r-1', status: 'confirmed'}),
            makeReservation({id: 'r-2', status: 'arrived'}),
            makeReservation({id: 'r-3', status: 'waiting', tag: 'Walk-in'}),
            makeReservation({id: 'r-4', status: 'cancelled', tag: 'Walk-in'}),
            makeReservation({id: 'r-5', status: 'pending'}),
        ];
        const rows = computeLiveStatusRows(event, tables, {
            't-1': 'reserved',
            't-2': 'occupied',
            't-3': 'free',
        }, reservations);

        expect(rows.map((row) => row.id)).toEqual([
            'current-event',
            'reservations',
            'tables-occupied',
            'vip-remaining',
            'walk-ins',
            'waiting-list',
        ]);

        // Current Event: activeEvent.name
        expect(rows[0]).toEqual({id: 'current-event', label: 'Current Event', value: 'Neon Night'});

        // Reservations: 0 checked_in over ALL 5 reservations (every status, no tableId filter) → 0%
        expect(rows[1].value).toBe('0 / 5');
        expect(rows[1].progress).toBe(0);

        // Tables Occupied: t-2 occupied only (t-1 reserved NOT counted) → 1 of 4 → 25%
        expect(rows[2].value).toBe('1 / 4');
        expect(rows[2].progress).toBe(25);

        // VIP Tables Remaining: 2 vip_booth, 1 booked → 1 remaining of 2; no bar
        expect(rows[3].value).toBe('1 / 2');
        expect(rows[3].progress).toBeUndefined();

        // Walk-ins: tag Walk-in ∩ active = r-3 only (r-4 cancelled excluded)
        expect(rows[4].value).toBe('1');

        // Waiting List: status === 'waiting' = r-3
        expect(rows[5].value).toBe('1');
    });

    test('defaults tables without a status entry to free', () => {
        const rows = computeLiveStatusRows(
            makeEvent({id: 'evt-1'}),
            [makeTable({id: 't-1'}), makeTable({id: 't-2'})],
            {},
            []
        );

        expect(rows[2].value).toBe('0 / 2');
        expect(rows[2].progress).toBe(0);
    });

    test('renders em dash and no progress when there are zero reservations', () => {
        const rows = computeLiveStatusRows(
            makeEvent({id: 'evt-1'}),
            [makeTable({id: 't-1', capacity: 4})],
            {},
            []
        );

        expect(rows[1].value).toBe('—');
        expect(rows[1].progress).toBeUndefined();
    });

    test('renders em dash and no progress when there are no tables', () => {
        const rows = computeLiveStatusRows(makeEvent({id: 'evt-1'}), [], {}, []);

        expect(rows[1].value).toBe('—');
        expect(rows[1].progress).toBeUndefined();
        expect(rows[2].value).toBe('—');
        expect(rows[2].progress).toBeUndefined();
        expect(rows[3].value).toBe('—');
        expect(rows[3].progress).toBeUndefined();
    });

    test('renders em dash and no progress when there are no VIP tables', () => {
        const rows = computeLiveStatusRows(
            makeEvent({id: 'evt-1'}),
            [makeTable({id: 't-1', shape: 'round'})],
            {},
            []
        );

        expect(rows[3].value).toBe('—');
        expect(rows[3].progress).toBeUndefined();
    });

    test('renders checked-in-heavy reservations progress (clamp is now defensive-only)', () => {
        const rows = computeLiveStatusRows(
            makeEvent({id: 'evt-1'}),
            [makeTable({id: 't-1', capacity: 4})],
            {},
            [
                makeReservation({id: 'r-1', status: 'checked_in'}),
                makeReservation({id: 'r-2', status: 'checked_in'}),
                makeReservation({id: 'r-3', status: 'confirmed'}),
            ]
        );

        expect(rows[1].value).toBe('2 / 3');
        expect(rows[1].progress).toBe(67);
    });

    test('clamps occupancy progress to 100 when all tables are occupied', () => {
        const rows = computeLiveStatusRows(
            makeEvent({id: 'evt-1'}),
            [makeTable({id: 't-1'})],
            {'t-1': 'occupied'},
            []
        );

        expect(rows[2].value).toBe('1 / 1');
        expect(rows[2].progress).toBe(100);
    });

    test('reports zero progress when numerator is zero but denominator exists', () => {
        const rows = computeLiveStatusRows(
            makeEvent({id: 'evt-1'}),
            [makeTable({id: 't-1', capacity: 4})],
            {},
            [makeReservation({id: 'r-1', status: 'cancelled'})]
        );

        expect(rows[1].value).toBe('0 / 1');
        expect(rows[1].progress).toBe(0);
        expect(rows[2].value).toBe('0 / 1');
        expect(rows[2].progress).toBe(0);
    });

    test('counts cancelled and no-show reservations in the denominator', () => {
        const rows = computeLiveStatusRows(
            makeEvent({id: 'evt-1'}),
            [makeTable({id: 't-1', capacity: 4})],
            {},
            [
                makeReservation({id: 'r-1', status: 'cancelled', tag: 'Walk-in'}),
                makeReservation({id: 'r-2', status: 'no_show'}),
                makeReservation({id: 'r-3', status: 'completed', tag: 'Walk-in'}),
            ]
        );

        // All 3 reservations in the denominator, none checked_in
        expect(rows[1].value).toBe('0 / 3');
        expect(rows[1].progress).toBe(0);
        // Walk-ins still exclude cancelled/completed (not active)
        expect(rows[4].value).toBe('0');
        // Waiting List still counts status === 'waiting' only
        expect(rows[5].value).toBe('0');
    });

    test('counts only checked_in toward the reservations numerator', () => {
        const rows = computeLiveStatusRows(
            makeEvent({id: 'evt-1'}),
            [makeTable({id: 't-1', capacity: 4})],
            {},
            [
                makeReservation({id: 'r-1', status: 'checked_in'}),
                makeReservation({id: 'r-2', status: 'checked_in'}),
                makeReservation({id: 'r-3', status: 'arrived'}),
                makeReservation({id: 'r-4', status: 'cancelled'}),
                makeReservation({id: 'r-5', status: 'confirmed'}),
            ]
        );

        // arrived excluded from numerator but every status stays in the denominator
        expect(rows[1].value).toBe('2 / 5');
        expect(rows[1].progress).toBe(40);
    });

    test('counts only occupied tables toward the tables-occupied row', () => {
        const rows = computeLiveStatusRows(
            makeEvent({id: 'evt-1'}),
            [
                makeTable({id: 't-1'}),
                makeTable({id: 't-2'}),
                makeTable({id: 't-3'}),
            ],
            {'t-1': 'occupied', 't-2': 'reserved'},
            []
        );

        // t-2 reserved excluded → 1 of 3 → 33%
        expect(rows[2].value).toBe('1 / 3');
        expect(rows[2].progress).toBe(33);
    });

    test('excludes unplaced tables from the tables-occupied denominator and VIP rows', () => {
        const event = makeEvent({id: 'evt-1'});
        const tables = [
            makeTable({id: 't-1', shape: 'vip_booth'}),
            makeTable({id: 't-2'}),
            makeTable({id: 't-3'}),
            makeTable({id: 't-4', positionX: null, positionY: null}),
            makeTable({id: 't-5', shape: 'vip_booth', positionX: null, positionY: null}),
        ];
        const rows = computeLiveStatusRows(
            event,
            tables,
            {'t-1': 'occupied', 't-5': 'occupied'},
            [],
            1000,
            800
        );

        // 1 occupied of 3 positioned → 33% (NOT 1/4, NOT 1/5)
        expect(rows[2].value).toBe('1 / 3');
        expect(rows[2].progress).toBe(33);
        // VIP: only positioned t-1 vip_booth counts → 0 remaining of 1 (t-5 excluded)
        expect(rows[3].value).toBe('0 / 1');
        expect(rows[3].progress).toBeUndefined();
    });

    test('excludes off-canvas tables from the tables-occupied denominator and VIP rows', () => {
        const event = makeEvent({id: 'evt-1'});
        const tables = [
            makeTable({id: 't-1', shape: 'vip_booth'}),
            makeTable({id: 't-2'}),
            makeTable({id: 't-3'}),
            // Positioned (non-null) but fully outside the 1000×800 canvas — the
            // invisible ghost the floor page clips; must NOT inflate the counts.
            makeTable({id: 't-4', positionX: 5000, positionY: 5000}),
            makeTable({id: 't-5', shape: 'vip_booth', positionX: 5000, positionY: 5000}),
        ];
        const rows = computeLiveStatusRows(
            event,
            tables,
            {'t-1': 'occupied', 't-5': 'occupied'},
            [],
            1000,
            800
        );

        // 1 occupied of 3 canvas-visible → 33% (NOT 1/4, NOT 1/5)
        expect(rows[2].value).toBe('1 / 3');
        expect(rows[2].progress).toBe(33);
        // VIP: only canvas-visible t-1 vip_booth counts → 0 remaining of 1 (t-5 excluded)
        expect(rows[3].value).toBe('0 / 1');
        expect(rows[3].progress).toBeUndefined();
    });

    test('user-reported bug: zero occupied shows 0 / 3 with an off-canvas ghost excluded (not 0 / 4)', () => {
        const event = makeEvent({id: 'evt-1'});
        const tables = [
            makeTable({id: 't-1'}),
            makeTable({id: 't-2'}),
            makeTable({id: 't-3'}),
            // 16 docs, but only 15 are drawn on the canvas — the ghost is
            // positioned but fully outside the 1000×800 bounds.
            makeTable({id: 't-4', positionX: 2000, positionY: 400}),
        ];
        const rows = computeLiveStatusRows(
            event,
            tables,
            {},
            [],
            1000,
            800
        );

        // All statuses free → 0 occupied over the 3 on-floor tables
        expect(rows[2].value).toBe('0 / 3');
        expect(rows[2].progress).toBe(0);

        // countFloorStatuses total excludes the ghost as well
        const counts = countFloorStatuses(tables, {}, 1000, 800);
        expect(counts.total).toBe(3);

        // computeDashboardMetrics occupancy denominator excludes the ghost
        const metrics = computeDashboardMetrics(tables, {}, [], 1000, 800);
        expect(metrics.find((m) => m.id === 'metric-occupancy')?.value).toBe('0%');
    });

    test('keeps VIP, Walk-ins, and Waiting List rows frozen', () => {
        const rows = computeLiveStatusRows(
            makeEvent({id: 'evt-1'}),
            [
                makeTable({id: 't-1', shape: 'vip_booth'}),
                makeTable({id: 't-2', shape: 'vip_booth'}),
            ],
            {'t-1': 'reserved'},
            [
                makeReservation({id: 'r-1', status: 'waiting', tag: 'Walk-in'}),
                makeReservation({id: 'r-2', status: 'cancelled', tag: 'Walk-in'}),
            ]
        );

        // 2 vip_booth total, t-1 reserved counted booked → 1 remaining of 2
        expect(rows[3].value).toBe('1 / 2');
        expect(rows[3].progress).toBeUndefined();
        // Walk-ins: only the active walk-in counts
        expect(rows[4].value).toBe('1');
        // Waiting List: status === 'waiting' only
        expect(rows[5].value).toBe('1');
    });
});

describe('buildActivityFeed', () => {
    test('sorts by createdAt descending and caps at 8 items', () => {
        const reservations = Array.from({length: 10}, (_, index) =>
            makeReservation({
                id: `r-${index}`,
                createdAt: `2026-01-01T20:${String(index).padStart(2, '0')}:00.000Z`,
            })
        );
        const items = buildActivityFeed(reservations, []);

        expect(items).toHaveLength(8);
        expect(items[0].id).toBe('r-9');
        expect(items[7].id).toBe('r-2');
    });

    test('tie-breaks equal createdAt by updatedAt descending', () => {
        const reservations = [
            makeReservation({id: 'r-old', createdAt: '2026-01-01T20:00:00.000Z', updatedAt: '2026-01-01T20:00:00.000Z'}),
            makeReservation({id: 'r-new', createdAt: '2026-01-01T20:00:00.000Z', updatedAt: '2026-01-01T21:00:00.000Z'}),
        ];
        const items = buildActivityFeed(reservations, []);

        expect(items[0].id).toBe('r-new');
        expect(items[1].id).toBe('r-old');
    });

    test('does not mutate the input array', () => {
        const reservations = [
            makeReservation({id: 'r-1', createdAt: '2026-01-01T20:00:00.000Z'}),
            makeReservation({id: 'r-2', createdAt: '2026-01-01T22:00:00.000Z'}),
        ];
        buildActivityFeed(reservations, []);
        expect(reservations.map((r) => r.id)).toEqual(['r-1', 'r-2']);
    });

    test('uses table label from tables when matched', () => {
        const reservations = [makeReservation({id: 'r-1', tableId: 't-1'})];
        const tables = [makeTable({id: 't-1', label: 'VIP Booth A'})];
        const items = buildActivityFeed(reservations, tables);

        expect(items[0].label).toBe('VIP Booth A — 2 guests — Confirmed');
    });

    test('renders Unassigned for null tableId', () => {
        const reservations = [makeReservation({id: 'r-1', tableId: null})];
        const items = buildActivityFeed(reservations, []);

        expect(items[0].label.startsWith('Unassigned —')).toBe(true);
    });

    test('renders Unassigned for tableId not found in tables', () => {
        const reservations = [makeReservation({id: 'r-1', tableId: 'missing'})];
        const items = buildActivityFeed(reservations, []);

        expect(items[0].label.startsWith('Unassigned —')).toBe(true);
    });

    test('humanizes every reservation status label', () => {
        const statuses: Reservation['status'][] = [
            'pending', 'confirmed', 'arrived', 'checked_in', 'cancelled', 'no_show', 'completed', 'waiting',
        ];
        const expected = [
            'Pending', 'Confirmed', 'Arrived', 'Checked in', 'Cancelled', 'No show', 'Completed', 'Waiting',
        ];
        const reservations = statuses.map((status, index) =>
            makeReservation({id: `r-${index}`, status, tableId: null})
        );
        const items = buildActivityFeed(reservations, []);

        items.forEach((item, index) => {
            expect(item.label).toContain(expected[index]);
        });
    });

    test('assigns severities per status group', () => {
        const reservations = [
            makeReservation({id: 'r-1', status: 'confirmed'}),
            makeReservation({id: 'r-2', status: 'pending'}),
            makeReservation({id: 'r-3', status: 'arrived'}),
            makeReservation({id: 'r-4', status: 'checked_in'}),
            makeReservation({id: 'r-5', status: 'waiting'}),
            makeReservation({id: 'r-6', status: 'cancelled'}),
            makeReservation({id: 'r-7', status: 'no_show'}),
            makeReservation({id: 'r-8', status: 'completed'}),
        ];
        const severityById = new Map(buildActivityFeed(reservations, []).map((item) => [item.id, item.severity]));

        expect(severityById.get('r-1')).toBe('medium');
        expect(severityById.get('r-2')).toBe('medium');
        expect(severityById.get('r-3')).toBe('high');
        expect(severityById.get('r-4')).toBe('high');
        expect(severityById.get('r-5')).toBe('high');
        expect(severityById.get('r-6')).toBe('high');
        expect(severityById.get('r-7')).toBe('high');
        expect(severityById.get('r-8')).toBe('low');
    });

    test('sets time to reservation createdAt', () => {
        const reservations = [makeReservation({id: 'r-1', createdAt: '2026-01-01T20:00:00.000Z'})];
        const items = buildActivityFeed(reservations, []);

        expect(items[0].time).toBe('2026-01-01T20:00:00.000Z');
    });

    test('returns empty array for no reservations', () => {
        expect(buildActivityFeed([], [])).toEqual([]);
    });
});

describe('countFloorStatuses', () => {
    test('defaults tables without status to free', () => {
        const tables = [makeTable({id: 't-1'}), makeTable({id: 't-2'}), makeTable({id: 't-3'})];
        const counts = countFloorStatuses(tables, {});

        expect(counts).toEqual({free: 3, reserved: 0, occupied: 0, total: 3});
    });

    test('counts reserved and occupied statuses', () => {
        const tables = [makeTable({id: 't-1'}), makeTable({id: 't-2'}), makeTable({id: 't-3'}), makeTable({id: 't-4'})];
        const statusMap = {
            't-1': 'reserved',
            't-2': 'occupied',
            't-3': 'occupied',
        } as Record<string, 'reserved' | 'occupied' | 'free'>;
        const counts = countFloorStatuses(tables, statusMap);

        expect(counts).toEqual({free: 1, reserved: 1, occupied: 2, total: 4});
    });

    test('ignores stale statusMap keys for unknown tables', () => {
        const tables = [makeTable({id: 't-1'})];
        const statusMap = {
            't-1': 'reserved',
            'ghost-table': 'occupied',
        } as Record<string, 'reserved' | 'occupied' | 'free'>;
        const counts = countFloorStatuses(tables, statusMap);

        expect(counts).toEqual({free: 0, reserved: 1, occupied: 0, total: 1});
    });

    test('excludes unplaced tables from every count including total', () => {
        const tables = [
            makeTable({id: 't-1'}),
            makeTable({id: 't-2'}),
            makeTable({id: 't-3'}),
            makeTable({id: 't-4', positionX: null, positionY: null}),
        ];
        const statusMap = {
            't-1': 'reserved',
            't-2': 'occupied',
            't-4': 'occupied',
        } as Record<string, 'reserved' | 'occupied' | 'free'>;
        const counts = countFloorStatuses(tables, statusMap);

        // t-4 is unplaced → excluded entirely (its stale statusMap entry is ignored)
        expect(counts).toEqual({free: 1, reserved: 1, occupied: 1, total: 3});
    });

    test('excludes off-canvas tables from every count including total', () => {
        const tables = [
            makeTable({id: 't-1'}),
            makeTable({id: 't-2'}),
            makeTable({id: 't-3'}),
            makeTable({id: 't-4', positionX: 5000, positionY: 5000}),
        ];
        const statusMap = {
            't-1': 'reserved',
            't-2': 'occupied',
            't-4': 'occupied',
        } as Record<string, 'reserved' | 'occupied' | 'free'>;
        const counts = countFloorStatuses(tables, statusMap, 1000, 800);

        // t-4 is positioned but fully outside the canvas → excluded (stale statusMap ignored)
        expect(counts).toEqual({free: 1, reserved: 1, occupied: 1, total: 3});
    });
});

describe('formatRelativeTime', () => {
    const now = new Date('2026-01-01T12:00:00.000Z');

    test('returns just now for under a minute', () => {
        expect(formatRelativeTime('2026-01-01T11:59:30.000Z', now)).toBe('just now');
    });

    test('clamps negative diff to just now', () => {
        expect(formatRelativeTime('2026-01-01T12:00:30.000Z', now)).toBe('just now');
    });

    test('returns minutes ago under an hour', () => {
        expect(formatRelativeTime('2026-01-01T11:15:00.000Z', now)).toBe('45m ago');
    });

    test('returns hours ago under 24 hours', () => {
        expect(formatRelativeTime('2026-01-01T08:00:00.000Z', now)).toBe('4h ago');
    });

    test('returns days ago at or beyond 24 hours', () => {
        expect(formatRelativeTime('2025-12-30T12:00:00.000Z', now)).toBe('2d ago');
    });

    test('returns empty string for invalid input', () => {
        expect(formatRelativeTime('not-a-date', now)).toBe('');
    });

    test('uses current time when no reference is provided', () => {
        const result = formatRelativeTime(new Date().toISOString());
        expect(result).toBe('just now');
    });
});

describe('status maps', () => {
    test('TABLE_STATUS_LABELS maps every status to a readable label', () => {
        expect(TABLE_STATUS_LABELS).toEqual({
            free: 'Free',
            reserved: 'Reserved',
            occupied: 'Occupied',
        });
    });
});
