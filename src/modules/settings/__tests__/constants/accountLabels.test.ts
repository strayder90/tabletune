import {describe, expect, test} from 'vitest';

import {USER_ROLE_LABELS} from '@modules/settings/constants/accountLabels';
import type {UserRole} from '@/types/firestore';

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
