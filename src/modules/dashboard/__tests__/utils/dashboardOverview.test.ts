import {describe, expect, test} from 'vitest';

import type {Event, Reservation, Table} from '@/types/firestore';
import {
    ACTIVE_RESERVATION_STATUSES,
    buildActivityFeed,
    classifyActivity,
    computeDashboardMetrics,
    computeLiveStatusRows,
    countFloorStatuses,
    formatRelativeTime,
    getActivityTime,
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
    test('counts an occupied upstairs table within its own canvas even beyond the downstairs boundary', () => {
        const tables = [makeTable({id: 'lower', positionX: 100, positionY: 100}),
            makeTable({id: 'upper', positionX: 1500, positionY: 100, level: 2})];
        const metrics = computeDashboardMetrics(tables, {upper: 'occupied'}, [], 500, 500,
            {canvasWidth: 2000, canvasHeight: 500, gridStep: 24, backgroundColor: '#333333'});

        expect(metrics.find((item) => item.id === 'metric-occupancy')?.value).toBe('50%');
    });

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

    test('computes rounded occupancy from physically seated tables', () => {
        const tables = [
            makeTable({id: 't-1'}),
            makeTable({id: 't-2'}),
            makeTable({id: 't-3'}),
        ];
        const statusMap = {'t-1': 'occupied' as const};
        const metrics = computeDashboardMetrics(tables, statusMap, []);

        expect(metrics.find((m) => m.id === 'metric-occupancy')?.value).toBe('33%');
    });

    test('returns 0% occupancy when there are no tables', () => {
        const metrics = computeDashboardMetrics([], {}, []);

        expect(metrics.find((m) => m.id === 'metric-occupancy')?.value).toBe('0%');
    });

    test('counts occupied tables only toward physical occupancy', () => {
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

        expect(metrics.find((m) => m.id === 'metric-occupancy')?.value).toBe('25%');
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
        const statusMap = {'t-1': 'occupied' as const};
        const metrics = computeDashboardMetrics(tables, statusMap, []);

        // Denominator = 3 positioned tables, with one occupied table.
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
        const statusMap = {'t-1': 'occupied' as const, 't-4': 'occupied' as const};
        const metrics = computeDashboardMetrics(tables, statusMap, [], 1000, 800);

        // Denominator = 3 canvas-visible tables, with one occupied table.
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
        expect(metrics[0].description).toBe('Active reservations');
        expect(metrics[1].description).toBe('Guest count');
        expect(metrics[2].description).toBe('Physically seated tables');
        expect(metrics[3].description).toBe('Premium tables');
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
            'arrived-reservations',
            'walk-ins',
            'waiting-list',
            'vip-occupied',
            'tables-occupied',
        ]);

        // Current Event: activeEvent.name
        expect(rows[0]).toEqual({id: 'current-event', label: 'Current Event', value: 'Neon Night'});

        // Arrived Reservations: 0 checked_in over ALL 5 reservations (every status, no tableId filter) → 0%
        expect(rows[1]).toMatchObject({id: 'arrived-reservations', label: 'Arrived Reservations', value: '0 / 5', progress: 0});

        // Walk-ins: tag Walk-in ∩ active = r-3 only (r-4 cancelled excluded)
        expect(rows[2].value).toBe('1');

        // Waiting List: status === 'waiting' = r-3
        expect(rows[3].value).toBe('1');

        // VIP Tables Occupied: 2 vip_booth, t-1 reserved (booked), t-4 free → 1 / 2; no bar
        expect(rows[4]).toMatchObject({id: 'vip-occupied', label: 'VIP Tables Occupied', value: '1 / 2'});
        expect(rows[4].progress).toBeUndefined();

        // Tables Occupied: t-2 occupied only (t-1 reserved NOT counted) → 1 of 4 → 25%
        expect(rows[5]).toMatchObject({id: 'tables-occupied', label: 'Tables Occupied', value: '1 / 4', progress: 25});
    });

    test('defaults tables without a status entry to free', () => {
        const rows = computeLiveStatusRows(
            makeEvent({id: 'evt-1'}),
            [makeTable({id: 't-1'}), makeTable({id: 't-2'})],
            {},
            []
        );

        expect(rows[5].value).toBe('0 / 2');
        expect(rows[5].progress).toBe(0);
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
        expect(rows[4].value).toBe('—');
        expect(rows[4].progress).toBeUndefined();
        expect(rows[5].value).toBe('—');
        expect(rows[5].progress).toBeUndefined();
    });

    test('renders em dash and no progress when there are no VIP tables', () => {
        const rows = computeLiveStatusRows(
            makeEvent({id: 'evt-1'}),
            [makeTable({id: 't-1', shape: 'round'})],
            {},
            []
        );

        expect(rows[4].value).toBe('—');
        expect(rows[4].progress).toBeUndefined();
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

        expect(rows[5].value).toBe('1 / 1');
        expect(rows[5].progress).toBe(100);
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
        expect(rows[5].value).toBe('0 / 1');
        expect(rows[5].progress).toBe(0);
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
        expect(rows[2].value).toBe('0');
        // Waiting List still counts status === 'waiting' only
        expect(rows[3].value).toBe('0');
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
        expect(rows[5].value).toBe('1 / 3');
        expect(rows[5].progress).toBe(33);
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
        expect(rows[5].value).toBe('1 / 3');
        expect(rows[5].progress).toBe(33);
        // VIP: only positioned t-1 vip_booth counts → 1 booked of 1 (t-5 excluded)
        expect(rows[4].value).toBe('1 / 1');
        expect(rows[4].progress).toBeUndefined();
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
        expect(rows[5].value).toBe('1 / 3');
        expect(rows[5].progress).toBe(33);
        // VIP: only canvas-visible t-1 vip_booth counts → 1 booked of 1 (t-5 excluded)
        expect(rows[4].value).toBe('1 / 1');
        expect(rows[4].progress).toBeUndefined();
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
        expect(rows[5].value).toBe('0 / 3');
        expect(rows[5].progress).toBe(0);

        // countFloorStatuses total excludes the ghost as well
        const counts = countFloorStatuses(tables, {}, 1000, 800);
        expect(counts.total).toBe(3);

        // computeDashboardMetrics occupancy denominator excludes the ghost
        const metrics = computeDashboardMetrics(tables, {}, [], 1000, 800);
        expect(metrics.find((m) => m.id === 'metric-occupancy')?.value).toBe('0%');
    });

    test('counts booked VIP booths and keeps Walk-ins and Waiting List rows frozen', () => {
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

        // 2 vip_booth total, t-1 reserved counted booked → 1 of 2 occupied
        expect(rows[4].value).toBe('1 / 2');
        expect(rows[4].progress).toBeUndefined();
        // Walk-ins: only the active walk-in counts
        expect(rows[2].value).toBe('1');
        // Waiting List: status === 'waiting' only
        expect(rows[3].value).toBe('1');
    });

    test('counts both reserved and occupied VIP booths as booked (2 / 2)', () => {
        const rows = computeLiveStatusRows(
            makeEvent({id: 'evt-1'}),
            [
                makeTable({id: 't-1', shape: 'vip_booth'}),
                makeTable({id: 't-2', shape: 'vip_booth'}),
            ],
            {'t-1': 'reserved', 't-2': 'occupied'},
            []
        );

        // Both statuses count as booked → 2 of 2 (distinguishes booked from
        // the old remaining semantics, where 0 remaining would have shown '0 / 2')
        expect(rows[4].value).toBe('2 / 2');
        expect(rows[4].progress).toBeUndefined();
    });

    test('counts an occupied-only VIP booth as booked (1 / 1)', () => {
        const rows = computeLiveStatusRows(
            makeEvent({id: 'evt-1'}),
            [makeTable({id: 't-1', shape: 'vip_booth'})],
            {'t-1': 'occupied'},
            []
        );

        // Occupied counts as booked with no reserved at all
        expect(rows[4].value).toBe('1 / 1');
        expect(rows[4].progress).toBeUndefined();
    });
});

describe('classifyActivity', () => {
    test('maps checked_in to the checked-in tone', () => {
        const result = classifyActivity(makeReservation({id: 'r-1', status: 'checked_in'}));

        expect(result).toEqual({title: 'Reservation arrived', statusLabel: 'Checked in', tone: 'checkedIn'});
    });

    test('maps confirmed with an assigned table and a small delta to Reservation created', () => {
        const reservation = makeReservation({id: 'r-1', status: 'confirmed', tableId: 't-1'});

        expect(classifyActivity(reservation)).toEqual({
            title: 'Reservation created',
            statusLabel: 'Confirmed',
            tone: 'confirmed',
        });
    });

    test('maps confirmed with an assigned table and a large delta to Table assigned', () => {
        const reservation = makeReservation({
            id: 'r-1',
            status: 'confirmed',
            tableId: 't-1',
            createdAt: '2026-01-01T20:00:00.000Z',
            updatedAt: '2026-01-01T20:10:00.000Z',
        });

        expect(classifyActivity(reservation)).toEqual({
            title: 'Table assigned',
            statusLabel: 'Confirmed',
            tone: 'confirmed',
        });
    });

    test('maps confirmed without a table to Reservation created regardless of delta', () => {
        const reservation = makeReservation({
            id: 'r-1',
            status: 'confirmed',
            tableId: null,
            createdAt: '2026-01-01T20:00:00.000Z',
            updatedAt: '2026-01-01T21:00:00.000Z',
        });

        expect(classifyActivity(reservation)).toEqual({
            title: 'Reservation created',
            statusLabel: 'Confirmed',
            tone: 'confirmed',
        });
    });

    test('confirmed delta boundary: exactly 300000ms stays Reservation created', () => {
        const reservation = makeReservation({
            id: 'r-1',
            status: 'confirmed',
            tableId: 't-1',
            createdAt: '2026-01-01T20:00:00.000Z',
            updatedAt: '2026-01-01T20:05:00.000Z',
        });

        expect(classifyActivity(reservation).title).toBe('Reservation created');
    });

    test('confirmed delta boundary: 300001ms flips to Table assigned', () => {
        const reservation = makeReservation({
            id: 'r-1',
            status: 'confirmed',
            tableId: 't-1',
            createdAt: '2026-01-01T20:00:00.000Z',
            updatedAt: '2026-01-01T20:05:00.001Z',
        });

        expect(classifyActivity(reservation).title).toBe('Table assigned');
    });

    test('maps waiting to the waiting tone', () => {
        const result = classifyActivity(makeReservation({id: 'r-1', status: 'waiting'}));

        expect(result).toEqual({title: 'Waiting for table', statusLabel: 'Waiting', tone: 'waiting'});
    });

    test('maps pending to the confirmed tone', () => {
        const result = classifyActivity(makeReservation({id: 'r-1', status: 'pending'}));

        expect(result).toEqual({title: 'New reservation', statusLabel: 'Pending', tone: 'confirmed'});
    });

    test('maps arrived to the checked-in tone', () => {
        const result = classifyActivity(makeReservation({id: 'r-1', status: 'arrived'}));

        expect(result).toEqual({title: 'Arrived', statusLabel: 'Arrived', tone: 'checkedIn'});
    });

    test.each([
        ['cancelled', 'Cancelled'],
        ['no_show', 'No show'],
        ['completed', 'Completed'],
    ] as const)('maps %s to its label with the muted tone', (status, label) => {
        expect(classifyActivity(makeReservation({id: 'r-1', status}))).toEqual({
            title: label,
            statusLabel: label,
            tone: 'muted',
        });
    });

    test('humanizes unknown statuses with the muted tone', () => {
        const reservation = makeReservation({id: 'r-1', status: 'walked_out' as Reservation['status']});

        expect(classifyActivity(reservation)).toEqual({
            title: 'Walked out',
            statusLabel: 'Walked out',
            tone: 'muted',
        });
    });
});

describe('getActivityTime', () => {
    test('uses updatedAt for checked_in, waiting, and arrived', () => {
        for (const status of ['checked_in', 'waiting', 'arrived'] as const) {
            const reservation = makeReservation({
                id: 'r-1',
                status,
                createdAt: '2026-01-01T20:00:00.000Z',
                updatedAt: '2026-01-01T20:30:00.000Z',
            });

            expect(getActivityTime(reservation)).toBe('2026-01-01T20:30:00.000Z');
        }
    });

    test('uses updatedAt for confirmed with an assigned table and a large delta', () => {
        const reservation = makeReservation({
            id: 'r-1',
            status: 'confirmed',
            tableId: 't-1',
            createdAt: '2026-01-01T20:00:00.000Z',
            updatedAt: '2026-01-01T20:10:00.000Z',
        });

        expect(getActivityTime(reservation)).toBe('2026-01-01T20:10:00.000Z');
    });

    test('uses createdAt for confirmed with a small delta or no table', () => {
        const smallDelta = makeReservation({id: 'r-1', status: 'confirmed', tableId: 't-1'});
        const noTable = makeReservation({
            id: 'r-2',
            status: 'confirmed',
            tableId: null,
            createdAt: '2026-01-01T20:00:00.000Z',
            updatedAt: '2026-01-01T21:00:00.000Z',
        });

        expect(getActivityTime(smallDelta)).toBe(smallDelta.createdAt);
        expect(getActivityTime(noTable)).toBe(noTable.createdAt);
    });

    test('uses createdAt for pending and terminal statuses', () => {
        const pending = makeReservation({id: 'r-1', status: 'pending'});
        const cancelled = makeReservation({
            id: 'r-2',
            status: 'cancelled',
            updatedAt: '2026-01-01T23:00:00.000Z',
        });

        expect(getActivityTime(pending)).toBe(pending.createdAt);
        expect(getActivityTime(cancelled)).toBe(cancelled.createdAt);
    });

    test('confirmed delta boundary: exactly 300000ms uses createdAt', () => {
        const reservation = makeReservation({
            id: 'r-1',
            status: 'confirmed',
            tableId: 't-1',
            createdAt: '2026-01-01T20:00:00.000Z',
            updatedAt: '2026-01-01T20:05:00.000Z',
        });

        expect(getActivityTime(reservation)).toBe('2026-01-01T20:00:00.000Z');
    });

    test('confirmed delta boundary: 300001ms uses updatedAt', () => {
        const reservation = makeReservation({
            id: 'r-1',
            status: 'confirmed',
            tableId: 't-1',
            createdAt: '2026-01-01T20:00:00.000Z',
            updatedAt: '2026-01-01T20:05:00.001Z',
        });

        expect(getActivityTime(reservation)).toBe('2026-01-01T20:05:00.001Z');
    });
});

describe('buildActivityFeed', () => {
    const guestLookup = new Map<string, string>([['guest-1', 'John Doe']]);

    test('sorts by activity time descending and caps at 50 items', () => {
        const reservations = Array.from({length: 51}, (_, index) =>
            makeReservation({
                id: `r-${index}`,
                createdAt: `2026-01-01T20:${String(index).padStart(2, '0')}:00.000Z`,
            })
        );
        const items = buildActivityFeed(reservations, [], guestLookup);

        expect(items).toHaveLength(50);
        expect(items[0].id).toBe('r-50');
        expect(items[49].id).toBe('r-1');
    });

    test('sorts by the status-derived activity time, not raw createdAt', () => {
        const reservations = [
            // waiting → updatedAt (21:00), which is AFTER the confirmed reservation's createdAt
            makeReservation({id: 'r-waiting', status: 'waiting', createdAt: '2026-01-01T19:00:00.000Z', updatedAt: '2026-01-01T21:00:00.000Z'}),
            makeReservation({id: 'r-confirmed', status: 'confirmed', tableId: 't-1', createdAt: '2026-01-01T20:00:00.000Z'}),
        ];
        const items = buildActivityFeed(reservations, [], guestLookup);

        expect(items[0].id).toBe('r-waiting');
        expect(items[1].id).toBe('r-confirmed');
    });

    test('tie-breaks equal activity times by updatedAt descending', () => {
        const reservations = [
            makeReservation({id: 'r-old', status: 'confirmed', tableId: null, createdAt: '2026-01-01T20:00:00.000Z', updatedAt: '2026-01-01T20:00:00.000Z'}),
            makeReservation({id: 'r-new', status: 'confirmed', tableId: null, createdAt: '2026-01-01T20:00:00.000Z', updatedAt: '2026-01-01T21:00:00.000Z'}),
        ];
        const items = buildActivityFeed(reservations, [], guestLookup);

        expect(items[0].id).toBe('r-new');
        expect(items[1].id).toBe('r-old');
    });

    test('does not mutate the input array', () => {
        const reservations = [
            makeReservation({id: 'r-1', createdAt: '2026-01-01T20:00:00.000Z'}),
            makeReservation({id: 'r-2', createdAt: '2026-01-01T22:00:00.000Z'}),
        ];
        buildActivityFeed(reservations, [], guestLookup);

        expect(reservations.map((r) => r.id)).toEqual(['r-1', 'r-2']);
    });

    test('resolves tableLabel from tables when matched', () => {
        const reservations = [makeReservation({id: 'r-1', tableId: 't-1'})];
        const tables = [makeTable({id: 't-1', label: 'VIP Booth A'})];
        const items = buildActivityFeed(reservations, tables, guestLookup);

        expect(items[0].tableLabel).toBe('VIP Booth A');
    });

    test('renders null tableLabel for a null tableId', () => {
        const items = buildActivityFeed([makeReservation({id: 'r-1', tableId: null})], [], guestLookup);

        expect(items[0].tableLabel).toBeNull();
    });

    test('renders null tableLabel when the tableId is not found', () => {
        const items = buildActivityFeed([makeReservation({id: 'r-1', tableId: 'missing'})], [], guestLookup);

        expect(items[0].tableLabel).toBeNull();
    });

    test('classifies every reservation status into the new shape', () => {
        const reservations = [
            makeReservation({id: 'r-1', status: 'checked_in'}),
            makeReservation({id: 'r-2', status: 'confirmed', tableId: 't-1', updatedAt: '2026-01-01T21:00:00.000Z'}),
            makeReservation({id: 'r-3', status: 'waiting'}),
            makeReservation({id: 'r-4', status: 'pending'}),
            makeReservation({id: 'r-5', status: 'arrived'}),
            makeReservation({id: 'r-6', status: 'cancelled'}),
            makeReservation({id: 'r-7', status: 'no_show'}),
            makeReservation({id: 'r-8', status: 'completed'}),
        ];
        const items = buildActivityFeed(reservations, [], guestLookup);
        const byId = new Map(items.map((item) => [item.id, item]));

        expect(byId.get('r-1')).toMatchObject({title: 'Reservation arrived', statusLabel: 'Checked in', tone: 'checkedIn'});
        expect(byId.get('r-2')).toMatchObject({title: 'Table assigned', statusLabel: 'Confirmed', tone: 'confirmed'});
        expect(byId.get('r-3')).toMatchObject({title: 'Waiting for table', statusLabel: 'Waiting', tone: 'waiting'});
        expect(byId.get('r-4')).toMatchObject({title: 'New reservation', statusLabel: 'Pending', tone: 'confirmed'});
        expect(byId.get('r-5')).toMatchObject({title: 'Arrived', statusLabel: 'Arrived', tone: 'checkedIn'});
        expect(byId.get('r-6')).toMatchObject({title: 'Cancelled', statusLabel: 'Cancelled', tone: 'muted'});
        expect(byId.get('r-7')).toMatchObject({title: 'No show', statusLabel: 'No show', tone: 'muted'});
        expect(byId.get('r-8')).toMatchObject({title: 'Completed', statusLabel: 'Completed', tone: 'muted'});
    });

    test('resolves guestName through the lookup and falls back to Unknown', () => {
        const reservations = [
            makeReservation({id: 'r-1', guestId: 'guest-1'}),
            makeReservation({id: 'r-2', guestId: 'guest-missing'}),
        ];
        const items = buildActivityFeed(reservations, [], guestLookup);

        expect(items[0].guestName).toBe('John Doe');
        expect(items[1].guestName).toBe('Unknown');
    });

    test('flags walk-ins and exposes the remaining item fields', () => {
        const reservations = [
            makeReservation({id: 'r-1', tag: 'Walk-in'}),
            makeReservation({id: 'r-2', tag: null}),
        ];
        const items = buildActivityFeed(reservations, [], guestLookup);

        expect(items[0].isWalkIn).toBe(true);
        expect(items[1].isWalkIn).toBe(false);
        expect(items[0].guestsCount).toBe(2);
        expect(items[0].statusLabel).toBe('Confirmed');
        expect(items[0].time).toBe('2026-01-01T20:00:00.000Z');
    });

    test('sets time from the status-derived activity time', () => {
        const reservation = makeReservation({
            id: 'r-1',
            status: 'waiting',
            createdAt: '2026-01-01T19:00:00.000Z',
            updatedAt: '2026-01-01T21:00:00.000Z',
        });
        const items = buildActivityFeed([reservation], [], guestLookup);

        expect(items[0].time).toBe('2026-01-01T21:00:00.000Z');
    });

    test('returns empty array for no reservations', () => {
        expect(buildActivityFeed([], [], guestLookup)).toEqual([]);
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
