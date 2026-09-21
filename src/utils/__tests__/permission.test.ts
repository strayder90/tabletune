import {describe, expect, test} from 'vitest';

import {
    PermissionAction,
    actionCount,
    hasPermission,
    maskHasAny,
} from '@/utils/permission';

const ALL_SINGLE_BITS = [PermissionAction.READ, PermissionAction.CREATE, PermissionAction.UPDATE, PermissionAction.DELETE] as const;

describe('hasPermission', () => {
    test.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15])(
        'mask %i grants exactly the bits it contains',
        (mask) => {
            for (const bit of ALL_SINGLE_BITS) {
                const value = mask & bit;
                const expectGranted = value === bit;

                expect(hasPermission(mask, bit), `mask ${mask} vs bit ${bit}`).toBe(expectGranted);
            }
        }
    );

    test('ALL requires the exact 15 mask (not merely all four bits)', () => {
        expect(hasPermission(15, PermissionAction.ALL)).toBe(true);
        // Every combination that contains all four bits is exactly 15, so a
        // lower mask can never satisfy ALL — 15 is the only value that does.
        for (let mask = 0; mask < 15; mask += 1) {
            expect(hasPermission(mask, PermissionAction.ALL)).toBe(false);
        }
        expect(hasPermission(0, PermissionAction.ALL)).toBe(false);
    });

    test('mask 0 grants nothing', () => {
        for (const bit of ALL_SINGLE_BITS) {
            expect(hasPermission(0, bit)).toBe(false);
        }
    });

    test('compound masks grant every contained bit', () => {
        // READ|CREATE = 3
        expect(hasPermission(3, PermissionAction.READ)).toBe(true);
        expect(hasPermission(3, PermissionAction.CREATE)).toBe(true);
        expect(hasPermission(3, PermissionAction.UPDATE)).toBe(false);
        expect(hasPermission(3, PermissionAction.DELETE)).toBe(false);

        // READ|CREATE|UPDATE = 7
        expect(hasPermission(7, PermissionAction.READ)).toBe(true);
        expect(hasPermission(7, PermissionAction.CREATE)).toBe(true);
        expect(hasPermission(7, PermissionAction.UPDATE)).toBe(true);
        expect(hasPermission(7, PermissionAction.DELETE)).toBe(false);
    });
});

describe('actionCount', () => {
    test.each([
        [0, 0],
        [1, 1],
        [2, 1],
        [3, 2],
        [4, 1],
        [5, 2],
        [7, 3],
        [8, 1],
        [9, 2],
        [13, 3],
        [15, 4],
    ])('mask %i has %i actions', (mask, expected) => {
        expect(actionCount(mask)).toBe(expected);
    });
});

describe('maskHasAny', () => {
    test.each([
        [0, false],
        [1, true],
        [7, true],
        [15, true],
    ])('mask %i → %s', (mask, expected) => {
        expect(maskHasAny(mask)).toBe(expected);
    });
});