import {describe, expect, test} from 'vitest';

import {isStaffRole} from '@utils/roleUtils';

describe('isStaffRole', () => {
    test('returns true for manager', () => {
        expect(isStaffRole('manager')).toBe(true);
    });

    test('returns true for hostess', () => {
        expect(isStaffRole('hostess')).toBe(true);
    });

    test('returns true for staff', () => {
        expect(isStaffRole('staff')).toBe(true);
    });

    test('returns false for venue_owner', () => {
        expect(isStaffRole('venue_owner')).toBe(false);
    });

    test('returns false for super_admin', () => {
        expect(isStaffRole('super_admin')).toBe(false);
    });

    test('returns false for undefined role', () => {
        expect(isStaffRole(undefined)).toBe(false);
    });

    test('returns false for null role', () => {
        expect(isStaffRole(null)).toBe(false);
    });
});