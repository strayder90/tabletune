import {describe, expect, test} from 'vitest';

import type {UserRole} from '@/types/firestore';
import {isStaffRole, USER_ROLE_LABELS} from '@utils/roleUtils';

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

// Pinned independently of the constants so a dropped role fails here.
const ALL_ROLES: readonly UserRole[] = ['super_admin', 'venue_owner', 'manager', 'hostess', 'staff'];

describe('USER_ROLE_LABELS', () => {
    test('given the role union, when the label map is read, then every member is covered', () => {
        // GIVEN the Account surface renders the signed-in user's role
        // WHEN the map keys are read
        // THEN they are exactly the union members — nothing missing, nothing extra
        expect(Object.keys(USER_ROLE_LABELS).sort()).toEqual([...ALL_ROLES].sort());
    });

    test('given every role, when its label is read, then it is non-empty copy', () => {
        for (const role of ALL_ROLES) {
            expect(USER_ROLE_LABELS[role].trim().length).toBeGreaterThan(0);
        }
    });

    test('given the role display copy, when read, then it matches the documented labels', () => {
        // `venue_owner` is pinned to the same copy as `STAFF_ROLE_LABELS` in
        // `@modules/staff/types`: the same human is labelled the same way
        // wherever the app names their role.
        expect(USER_ROLE_LABELS).toEqual({
            super_admin: 'Super Admin',
            venue_owner: 'Venue Owner',
            manager: 'Manager',
            hostess: 'Hostess',
            staff: 'Staff',
        });
    });
});
