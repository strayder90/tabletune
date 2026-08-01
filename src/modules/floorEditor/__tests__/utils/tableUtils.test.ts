import {describe, expect, test} from 'vitest';

import type {Reservation} from '@/types/firestore';
import {
    DEFAULT_STATUS_COLORS,
    deriveTableStatusMap,
    getTableDimensions,
    getCircleDimensions,
    getCornerRadius,
    getTableStatusColors,
    LIBRARY_TABLE_TEMPLATES,
} from '@modules/floorEditor/utils/tableUtils';

function makeReservation(overrides: Partial<Reservation> & {id: string}): Reservation {
    return {
        organizationId: 'org-1',
        venueId: 'venue-1',
        eventId: 'evt-1',
        guestId: 'guest-1',
        tableId: 'table-1',
        status: 'pending',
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

describe('DEFAULT_STATUS_COLORS', () => {
    test('free status has opaque neutral fill with green stroke and readable text', () => {
        expect(DEFAULT_STATUS_COLORS.free).toEqual({
            fill: '#424242',
            stroke: '#9E9E9E',
            text: '#F9F9F9',
        });
    });

    test('reserved status has opaque neutral fill with blue stroke and readable text', () => {
        expect(DEFAULT_STATUS_COLORS.reserved).toEqual({
            fill: '#424242',
            stroke: '#3b82f6',
            text: '#F9F9F9',
        });
    });

    test('occupied status has opaque neutral fill with orange stroke and readable text', () => {
        expect(DEFAULT_STATUS_COLORS.occupied).toEqual({
            fill: '#424242',
            stroke: '#FF9800',
            text: '#F9F9F9',
        });
    });
});

describe('getTableStatusColors', () => {
    test('free status returns neutral fill and gray stroke', () => {
        const colors = getTableStatusColors('free');
        expect(colors.fill).toBe('#424242');
        expect(colors.stroke).toBe('#9E9E9E');
        expect(colors.text).toBe('#F9F9F9');
    });

    test('reserved status returns blue stroke', () => {
        const colors = getTableStatusColors('reserved');
        expect(colors.stroke).toBe('#3b82f6');
    });

    test('occupied status returns orange stroke', () => {
        const colors = getTableStatusColors('occupied');
        expect(colors.stroke).toBe('#FF9800');
    });
});

describe('getCircleDimensions', () => {
    test('returns CircleDimensions with radius computed from capacity: radius = 24 + capacity * 2', () => {
        const result = getCircleDimensions(4);
        expect(result.radius).toBe(32); // 24 + 4 * 2
        expect(result.width).toBe(64); // 32 * 2
        expect(result.height).toBe(64);
    });

    test('capacity of 0 gives radius 24', () => {
        const result = getCircleDimensions(0);
        expect(result.radius).toBe(24);
        expect(result.width).toBe(48);
        expect(result.height).toBe(48);
    });

    test('capacity of 8 gives radius 40', () => {
        const result = getCircleDimensions(8);
        expect(result.radius).toBe(40); // 24 + 8 * 2
        expect(result.width).toBe(80);
        expect(result.height).toBe(80);
    });

    test('radius is always non-nullable', () => {
        const result = getCircleDimensions(4);
        // TS compile-time check: radius must be number, not number | undefined
        const _radiusCheck: number = result.radius;
        expect(_radiusCheck).toBe(32);
    });
});

describe('getTableDimensions', () => {
    describe('round tables', () => {
        test('computes radius from capacity: radius = 24 + capacity * 2', () => {
            const result = getTableDimensions('round', 4);
            expect(result.radius).toBe(32); // 24 + 4 * 2
            expect(result.width).toBe(64); // 32 * 2
            expect(result.height).toBe(64);
        });

        test('capacity of 0 gives radius 24', () => {
            const result = getTableDimensions('round', 0);
            expect(result.radius).toBe(24);
            expect(result.width).toBe(48);
            expect(result.height).toBe(48);
        });

        test('capacity of 8 gives radius 40', () => {
            const result = getTableDimensions('round', 8);
            expect(result.radius).toBe(40); // 24 + 8 * 2
            expect(result.width).toBe(80);
            expect(result.height).toBe(80);
        });

        test('ignores stored width/height for round tables', () => {
            // Round tables always derive from capacity regardless of stored values
            const result = getTableDimensions('round', 6, 100, 100);
            expect(result.radius).toBe(36); // 24 + 6 * 2
            expect(result.width).toBe(72);
            expect(result.height).toBe(72);
        });
    });

    describe('square tables', () => {
        test('uses default 60x60 when no stored dimensions', () => {
            const result = getTableDimensions('square', 4);
            expect(result.width).toBe(60);
            expect(result.height).toBe(60);
            expect(result.radius).toBeUndefined();
        });

        test('uses stored width/height when provided', () => {
            const result = getTableDimensions('square', 4, 80, 80);
            expect(result.width).toBe(80);
            expect(result.height).toBe(80);
        });

        test('uses default for null stored dimensions', () => {
            const result = getTableDimensions('square', 4, null, null);
            expect(result.width).toBe(60);
            expect(result.height).toBe(60);
        });
    });

    describe('rectangle tables', () => {
        test('uses default 80x50 when no stored dimensions', () => {
            const result = getTableDimensions('rectangle', 4);
            expect(result.width).toBe(80);
            expect(result.height).toBe(50);
        });

        test('uses stored width/height when provided', () => {
            const result = getTableDimensions('rectangle', 4, 100, 60);
            expect(result.width).toBe(100);
            expect(result.height).toBe(60);
        });
    });

    describe('vip_booth tables', () => {
        test('uses default 80x60 when no stored dimensions', () => {
            const result = getTableDimensions('vip_booth', 4);
            expect(result.width).toBe(80);
            expect(result.height).toBe(60);
        });

        test('uses stored width/height when provided', () => {
            const result = getTableDimensions('vip_booth', 4, 120, 70);
            expect(result.width).toBe(120);
            expect(result.height).toBe(70);
        });
    });
});

describe('getCornerRadius', () => {
    test('vip_booth returns 8', () => {
        expect(getCornerRadius('vip_booth')).toBe(8);
    });

    test('round returns 0', () => {
        expect(getCornerRadius('round')).toBe(0);
    });

    test('square returns 0', () => {
        expect(getCornerRadius('square')).toBe(0);
    });

    test('rectangle returns 0', () => {
        expect(getCornerRadius('rectangle')).toBe(0);
    });
});

describe('deriveTableStatusMap', () => {
    test('omits tables with no active reservation (free)', () => {
        const reservations = [
            makeReservation({id: 'r-1', status: 'cancelled'}),
            makeReservation({id: 'r-2', status: 'no_show'}),
            makeReservation({id: 'r-3', status: 'completed'}),
            makeReservation({id: 'r-4', tableId: null, status: 'confirmed'}),
        ];

        expect(deriveTableStatusMap(reservations)).toEqual({});
    });

    test('maps pending and confirmed to reserved', () => {
        const reservations = [
            makeReservation({id: 'r-1', status: 'pending', tableId: 't-1'}),
            makeReservation({id: 'r-2', status: 'confirmed', tableId: 't-2'}),
        ];

        expect(deriveTableStatusMap(reservations)).toEqual({'t-1': 'reserved', 't-2': 'reserved'});
    });

    test('maps waiting to reserved so floor preview matches feed severity', () => {
        const reservations = [makeReservation({id: 'r-1', status: 'waiting', tableId: 't-1'})];

        expect(deriveTableStatusMap(reservations)).toEqual({'t-1': 'reserved'});
    });

    test('maps arrived and checked_in to occupied', () => {
        const reservations = [
            makeReservation({id: 'r-1', status: 'arrived', tableId: 't-1'}),
            makeReservation({id: 'r-2', status: 'checked_in', tableId: 't-2'}),
        ];

        expect(deriveTableStatusMap(reservations)).toEqual({'t-1': 'occupied', 't-2': 'occupied'});
    });

    test('keeps occupied when a later reservation is only confirmed (upgrade-only)', () => {
        const reservations = [
            makeReservation({id: 'r-1', status: 'arrived', tableId: 't-1'}),
            makeReservation({id: 'r-2', status: 'confirmed', tableId: 't-1'}),
        ];

        expect(deriveTableStatusMap(reservations)).toEqual({'t-1': 'occupied'});
    });

    test('never downgrades an existing status via a later cancelled reservation', () => {
        const reservations = [
            makeReservation({id: 'r-1', status: 'confirmed', tableId: 't-1'}),
            makeReservation({id: 'r-2', status: 'cancelled', tableId: 't-1'}),
        ];

        expect(deriveTableStatusMap(reservations)).toEqual({'t-1': 'reserved'});
    });

    test('upgrades free to reserved when a later active reservation arrives', () => {
        const reservations = [
            makeReservation({id: 'r-1', status: 'no_show', tableId: 't-1'}),
            makeReservation({id: 'r-2', status: 'pending', tableId: 't-1'}),
        ];

        expect(deriveTableStatusMap(reservations)).toEqual({'t-1': 'reserved'});
    });

    test('handles multiple tables with mixed statuses', () => {
        const reservations = [
            makeReservation({id: 'r-1', status: 'waiting', tableId: 't-1'}),
            makeReservation({id: 'r-2', status: 'checked_in', tableId: 't-2'}),
            makeReservation({id: 'r-3', status: 'confirmed', tableId: 't-3'}),
        ];

        expect(deriveTableStatusMap(reservations)).toEqual({
            't-1': 'reserved',
            't-2': 'occupied',
            't-3': 'reserved',
        });
    });

    test('returns empty map for no reservations', () => {
        expect(deriveTableStatusMap([])).toEqual({});
    });
});

describe('LIBRARY_TABLE_TEMPLATES', () => {
    test('contains exactly 4 templates', () => {
        expect(LIBRARY_TABLE_TEMPLATES).toHaveLength(4);
    });

    test('first template is Round table', () => {
        const round = LIBRARY_TABLE_TEMPLATES[0];
        expect(round.shape).toBe('round');
        expect(round.label).toBe('Round');
        expect(round.defaultCapacity).toBe(4);
        expect(round.defaultWidth).toBe(80);
        expect(round.defaultHeight).toBe(80);
    });

    test('second template is Square table', () => {
        const square = LIBRARY_TABLE_TEMPLATES[1];
        expect(square.shape).toBe('square');
        expect(square.label).toBe('Square');
        expect(square.defaultCapacity).toBe(4);
        expect(square.defaultWidth).toBe(60);
        expect(square.defaultHeight).toBe(60);
    });

    test('third template is Rectangle table', () => {
        const rect = LIBRARY_TABLE_TEMPLATES[2];
        expect(rect.shape).toBe('rectangle');
        expect(rect.label).toBe('Rectangle');
        expect(rect.defaultCapacity).toBe(6);
        expect(rect.defaultWidth).toBe(80);
        expect(rect.defaultHeight).toBe(50);
    });

    test('fourth template is VIP Booth table', () => {
        const vip = LIBRARY_TABLE_TEMPLATES[3];
        expect(vip.shape).toBe('vip_booth');
        expect(vip.label).toBe('VIP Booth');
        expect(vip.defaultCapacity).toBe(4);
        expect(vip.defaultWidth).toBe(80);
        expect(vip.defaultHeight).toBe(60);
    });

    test('all templates have valid shape values', () => {
        const validShapes = ['round', 'square', 'rectangle', 'vip_booth'] as const;

        for (const template of LIBRARY_TABLE_TEMPLATES) {
            expect(validShapes).toContain(template.shape);
        }
    });

    test('all templates have positive dimensions', () => {
        for (const template of LIBRARY_TABLE_TEMPLATES) {
            expect(template.defaultWidth).toBeGreaterThan(0);
            expect(template.defaultHeight).toBeGreaterThan(0);
            expect(template.defaultCapacity).toBeGreaterThan(0);
        }
    });
});
