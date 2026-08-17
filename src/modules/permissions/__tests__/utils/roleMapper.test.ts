import {describe, expect, test} from 'vitest';

import {formToRoleInput, formToRoleUpdate, roleToFormValues} from '@/modules/permissions/utils/roleMapper';
import type {Role} from '@/types/firestore';

const mockRole: Role = {
    id: 'door_host',
    name: 'Door Host',
    description: 'Manages the door list',
    type: 'custom',
    permissions: ['reservations.view', 'reservations.create'],
    organizationId: 'org-1',
    createdAt: '2026-01-01T00:00:00',
    updatedAt: '2026-01-01T00:00:00',
    createdBy: '',
    updatedBy: '',
};

const formValues = {
    name: '  Door Host  ',
    description: '  New description  ',
    permissionIds: ['reservations.view', 'reservations.cancel'],
};

describe('roleMapper', () => {
    test('roleToFormValues copies name, description and permission ids', () => {
        expect(roleToFormValues(mockRole)).toEqual({
            name: 'Door Host',
            description: 'Manages the door list',
            permissionIds: ['reservations.view', 'reservations.create'],
        });
    });

    test('formToRoleInput trims fields and attaches the organization id', () => {
        const input = formToRoleInput(formValues, 'org-1', 'user-1');

        expect(input).toEqual({
            name: 'Door Host',
            description: 'New description',
            permissions: ['reservations.view', 'reservations.cancel'],
            organizationId: 'org-1',
            createdBy: 'user-1',
        });
    });

    test('formToRoleInput omits createdBy when no user is provided', () => {
        const input = formToRoleInput(formValues, 'org-1', null);

        expect(input.createdBy).toBeUndefined();
        expect(input.organizationId).toBe('org-1');
    });

    test('formToRoleUpdate includes name by default', () => {
        const update = formToRoleUpdate(formValues, 'user-1');

        expect(update).toEqual({
            name: 'Door Host',
            description: 'New description',
            permissions: ['reservations.view', 'reservations.cancel'],
            updatedBy: 'user-1',
        });
    });

    test('formToRoleUpdate omits name when includeName is false (system roles)', () => {
        const update = formToRoleUpdate(formValues, 'user-1', {includeName: false});

        expect(update.name).toBeUndefined();
        expect(update.description).toBe('New description');
        expect(update.updatedBy).toBe('user-1');
    });

    test('formToRoleUpdate leaves updatedBy undefined when no user', () => {
        const update = formToRoleUpdate(formValues, undefined);

        expect(update.updatedBy).toBeUndefined();
    });
});