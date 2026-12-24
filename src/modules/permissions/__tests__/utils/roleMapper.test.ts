import {describe, expect, test} from 'vitest';

import {
    checkedToMask,
    formToRoleUpdate,
    maskToChecked,
    roleToFormValues,
} from '@/modules/permissions/utils/roleMapper';
import type {Role} from '@/types/firestore';
import {PermissionAction} from '@/utils/permission';

const mockRole: Role = {
    id: 'org-1:manager',
    name: 'Manager',
    description: 'Manages daily operations for one venue',
    permissions: {reservations: 7, staff: 1},
    capabilities: {'dashboard.view': true, 'roles.manage': false},
    organizationId: 'org-1',
    createdAt: '2026-01-01T00:00:00',
    updatedAt: '2026-01-01T00:00:00',
    createdBy: '',
    updatedBy: '',
};

const formValues = {
    name: '  Manager  ',
    description: '  New description  ',
    permissions: {reservations: 15, events: 0},
    capabilities: {'dashboard.view': true, 'roles.manage': false},
};

describe('roleMapper', () => {
    test('roleToFormValues copies name, description, masks and capability flags', () => {
        expect(roleToFormValues(mockRole)).toEqual({
            name: 'Manager',
            description: 'Manages daily operations for one venue',
            permissions: {reservations: 7, staff: 1},
            capabilities: {'dashboard.view': true, 'roles.manage': false},
        });
    });

    test('formToRoleUpdate trims fields and maps masks/capabilities through', () => {
        const input = formToRoleUpdate(formValues, 'user-1');

        expect(input).toEqual({
            name: 'Manager',
            description: 'New description',
            // Always stored: without it, the reservations permission would count for the Scheduler too.
            permissions: {schedule: 0, reservations: 15, events: 0},
            capabilities: {'dashboard.view': true, 'roles.manage': false},
            updatedBy: 'user-1',
        });
    });

    test('formToRoleUpdate omits updatedBy when no user is provided', () => {
        const input = formToRoleUpdate(formValues, null);

        expect(input.updatedBy).toBeUndefined();
        expect(input.name).toBe('Manager');
    });

    describe('maskToChecked', () => {
        test('maps a zero mask to all-unchecked', () => {
            expect(maskToChecked(0)).toEqual({read: false, create: false, update: false, delete: false});
        });

        test('maps ALL to all-checked', () => {
            expect(maskToChecked(15)).toEqual({read: true, create: true, update: true, delete: true});
        });

        test('maps a partial mask to its bits only', () => {
            // READ(1) | CREATE(2) | UPDATE(4) = 7 → no DELETE
            expect(maskToChecked(7)).toEqual({read: true, create: true, update: true, delete: false});
            // UPDATE(4) | DELETE(8) = 12
            expect(maskToChecked(12)).toEqual({read: false, create: false, update: true, delete: true});
        });
    });

    describe('checkedToMask', () => {
        test('builds the mask from checkbox state', () => {
            expect(checkedToMask({read: true, create: true, update: true, delete: false})).toBe(7);
            expect(checkedToMask({read: true, create: false, update: false, delete: true})).toBe(9);
            expect(checkedToMask({read: false, create: false, update: false, delete: false})).toBe(0);
        });
    });

    test('maskToChecked and checkedToMask round-trip every mask', () => {
        for (let mask = 0; mask <= 15; mask += 1) {
            expect(checkedToMask(maskToChecked(mask))).toBe(mask);
        }
    });

    test('enum values match the documented bitmask semantics', () => {
        expect(PermissionAction.READ).toBe(1);
        expect(PermissionAction.CREATE).toBe(2);
        expect(PermissionAction.UPDATE).toBe(4);
        expect(PermissionAction.DELETE).toBe(8);
        expect(PermissionAction.ALL).toBe(15);
    });
});