import {describe, expect, test} from 'vitest';
import {renderHook, act} from '@testing-library/react';

import {useRoleForm} from '@/modules/permissions/hooks/useRoleForm';
import type {RoleFormValues} from '@/modules/permissions/forms/roleFormSchema';
import type {Role} from '@/types/firestore';
import type {CapRowDef, CrudRowDef} from '@/modules/permissions/types';
import {CRUD_ACTION_BITS, PermissionAction} from '@/utils/permission';

const editRole: Role = {
    id: 'org-1:manager',
    name: 'Manager',
    description: 'Manages daily operations',
    kind: 'manager',
    permissions: {reservations: 7, staff: 1},
    capabilities: {'dashboard.view': true},
    organizationId: 'org-1',
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

const crudRows: CrudRowDef[] = [
    {key: 'staff', name: 'Staff', description: 'Manage staff'},
    {key: 'events', name: 'Events', description: 'Manage events'},
];

const capRows: CapRowDef[] = [
    {key: 'dashboard.view', name: 'View Dashboard', description: 'See the dashboard'},
    {key: 'roles.manage', name: 'Manage Roles', description: 'Edit roles'},
];

function renderRoleForm(open: boolean, role: Role | null = null) {
    return renderHook(() => useRoleForm({open, role}));
}

describe('useRoleForm', () => {
    test('starts empty with nothing selected', () => {
        const {result} = renderRoleForm(true);

        expect(result.current.permissions).toEqual({});
        expect(result.current.capabilities).toEqual({});
        expect(result.current.formState.isDirty).toBe(false);
    });

    test('loads the edit role values when opened with a role', () => {
        const {result} = renderRoleForm(true, editRole);

        expect(result.current.permissions).toEqual({reservations: 7, staff: 1});
        expect(result.current.capabilities).toEqual({'dashboard.view': true});
        expect(result.current.formState.isDirty).toBe(false);
    });

    test('toggleCrudAction flips a single action bit', async () => {
        const {result} = renderRoleForm(true, editRole);

        expect(result.current.isCrudChecked('staff', PermissionAction.CREATE)).toBe(false);

        await act(async () => {
            result.current.toggleCrudAction('staff', PermissionAction.CREATE);
        });

        expect(result.current.permissions.staff).toBe(3); // READ|CREATE
        expect(result.current.isCrudChecked('staff', PermissionAction.CREATE)).toBe(true);
        expect(result.current.isCrudChecked('staff', PermissionAction.DELETE)).toBe(false);

        // Toggling again removes the bit.
        await act(async () => {
            result.current.toggleCrudAction('staff', PermissionAction.CREATE);
        });

        expect(result.current.permissions.staff).toBe(1);
    });

    test('toggleCrudAll sets the ALL mask and clears it on the second toggle', async () => {
        const {result} = renderRoleForm(true, editRole);

        await act(async () => {
            result.current.toggleCrudAll('staff');
        });
        expect(result.current.permissions.staff).toBe(PermissionAction.ALL);
        expect(result.current.isCrudAll('staff')).toBe(true);
        expect(result.current.isCrudPartial('staff')).toBe(false);

        await act(async () => {
            result.current.toggleCrudAll('staff');
        });
        expect(result.current.permissions.staff).toBe(0);
        expect(result.current.isCrudAll('staff')).toBe(false);
    });

    test('isCrudPartial is true for a non-empty, non-ALL mask', () => {
        const {result} = renderRoleForm(true, editRole);

        expect(result.current.isCrudPartial('reservations')).toBe(true);
        expect(result.current.isCrudPartial('staff')).toBe(true); // staff=1 — non-empty, non-ALL
        expect(result.current.isCrudPartial('events')).toBe(false); // absent → 0
    });

    test('absent resources read as zero for checked/all/partial state (nullish fallback)', () => {
        const {result} = renderRoleForm(true, editRole);

        // editRole only defines reservations + staff — venues is absent, so
        // every getter must fall back to a zero mask.
        expect(result.current.isCrudChecked('venues', PermissionAction.READ)).toBe(false);
        expect(result.current.isCrudChecked('venues', PermissionAction.CREATE)).toBe(false);
        expect(result.current.isCrudAll('venues')).toBe(false);
        expect(result.current.isCrudPartial('venues')).toBe(false); // 0 → not partial
    });

    test('toggling an absent resource starts from zero (nullish fallback)', async () => {
        const {result} = renderRoleForm(true, editRole);

        // venues is absent from editRole — toggleCrudAll reads it as 0 first.
        await act(async () => {
            result.current.toggleCrudAll('venues');
        });
        expect(result.current.permissions.venues).toBe(PermissionAction.ALL);

        await act(async () => {
            result.current.toggleCrudAll('venues');
        });
        expect(result.current.permissions.venues).toBe(0);

        // A fresh hook toggles a still-absent resource with a single action bit.
        const {result: fresh} = renderRoleForm(true, editRole);
        await act(async () => {
            fresh.current.toggleCrudAction('venues', PermissionAction.CREATE);
        });
        expect(fresh.current.permissions.venues).toBe(PermissionAction.CREATE);
    });

    test('toggleCapability flips a boolean capability flag', async () => {
        const {result} = renderRoleForm(true, editRole);

        expect(result.current.capabilities['dashboard.view']).toBe(true);

        await act(async () => {
            result.current.toggleCapability('dashboard.view');
        });

        expect(result.current.capabilities['dashboard.view']).toBe(false);
        expect(result.current.isCapabilityChecked('dashboard.view')).toBe(false);

        await act(async () => {
            result.current.toggleCapability('dashboard.view');
        });

        expect(result.current.capabilities['dashboard.view']).toBe(true);
    });

    test('toggleCapability enables a flag that was absent', async () => {
        const {result} = renderRoleForm(true, editRole);

        expect(result.current.capabilities['roles.manage']).toBeUndefined();

        await act(async () => {
            result.current.toggleCapability('roles.manage');
        });

        expect(result.current.capabilities['roles.manage']).toBe(true);
    });

    test('toggleCapability writes an explicit boolean for floorPreview.view', async () => {
        const {result} = renderRoleForm(true, editRole);

        // The edit role's map predates the key → absent, not `false`.
        expect(result.current.capabilities['floorPreview.view']).toBeUndefined();

        await act(async () => {
            result.current.toggleCapability('floorPreview.view');
        });

        // Explicit `true` is written (not left absent).
        expect(result.current.capabilities['floorPreview.view']).toBe(true);

        await act(async () => {
            result.current.toggleCapability('floorPreview.view');
        });

        // Flipping off writes an explicit `false`, preserving the admin's choice.
        expect(result.current.capabilities['floorPreview.view']).toBe(false);
    });

    test('saving a role whose map omits floorPreview.view does not fabricate it', async () => {
        const {result} = renderRoleForm(true, editRole);
        let submitted: RoleFormValues | undefined;

        await act(async () => {
            await result.current.handleSubmit((values) => {
                submitted = values;
            })();
        });

        expect(submitted?.capabilities).toEqual({'dashboard.view': true});
        expect(submitted?.capabilities).not.toHaveProperty('floorPreview.view');
    });

    test('isGroupChecked and isGroupPartial reflect the group rows', async () => {
        const {result} = renderRoleForm(true, editRole);

        // staff=1 (partial), events absent → mixed group.
        expect(result.current.isGroupChecked(crudRows, capRows)).toBe(false);
        expect(result.current.isGroupPartial(crudRows, capRows)).toBe(true);

        // A fully selected group reads as checked. dashboard.view is already
        // enabled on the edit role — only staff needs flipping to ALL.
        const allCrud: CrudRowDef[] = [{key: 'staff', name: 'Staff', description: ''}];
        const allCaps: CapRowDef[] = [{key: 'dashboard.view', name: 'View Dashboard', description: ''}];
        await act(async () => {
            result.current.toggleCrudAll('staff');
        });
        expect(result.current.isGroupChecked(allCrud, allCaps)).toBe(true);
        expect(result.current.isGroupPartial(allCrud, allCaps)).toBe(false);
    });

    test('toggleGroup fills every row (ALL masks + capability true) and clears on the second call', async () => {
        const {result} = renderRoleForm(true, editRole);

        await act(async () => {
            // Flatten existing partial state in the group rows first.
            result.current.toggleGroup(crudRows, capRows);
        });

        expect(result.current.permissions.staff).toBe(PermissionAction.ALL);
        expect(result.current.permissions.events).toBe(PermissionAction.ALL);
        expect(result.current.capabilities['dashboard.view']).toBe(true);
        expect(result.current.capabilities['roles.manage']).toBe(true);
        expect(result.current.isGroupChecked(crudRows, capRows)).toBe(true);

        // Second call clears the whole group.
        await act(async () => {
            result.current.toggleGroup(crudRows, capRows);
        });

        expect(result.current.permissions.staff).toBe(0);
        expect(result.current.permissions.events).toBe(0);
        expect(result.current.capabilities['dashboard.view']).toBe(false);
        expect(result.current.capabilities['roles.manage']).toBe(false);
        expect(result.current.isGroupChecked(crudRows, capRows)).toBe(false);
    });

    test('groupCounts returns selected/total action counts for the group', () => {
        const {result} = renderRoleForm(true, editRole);

        // staff=1 (1 action) + dashboard.view (1 capability) = 2 of 8 CRUD + 2 capabilities = 10.
        expect(result.current.groupCounts(crudRows, capRows)).toEqual({selected: 2, total: 10});
    });

    test('toggleGroup leaves locked CRUD bits alone', async () => {
        const venueRole: Role = {
            ...editRole,
            permissions: {venues: 4},
            capabilities: {},
        };
        const venueCrudRows: CrudRowDef[] = [{key: 'venues', name: 'Venues', description: ''}];
        const venueCapRows: CapRowDef[] = [{key: 'dashboard.view', name: 'View Dashboard', description: ''}];
        const {result} = renderRoleForm(true, venueRole);

        await act(async () => {
            result.current.toggleGroup(venueCrudRows, venueCapRows, [PermissionAction.READ]);
        });

        expect(result.current.permissions.venues).toBe(5);
        expect(result.current.capabilities['dashboard.view']).toBe(true);
        expect(result.current.isGroupChecked(venueCrudRows, venueCapRows, [PermissionAction.READ])).toBe(true);
        expect(result.current.groupCounts(venueCrudRows, venueCapRows, [PermissionAction.READ])).toEqual({
            selected: 2,
            total: 2,
        });

        await act(async () => {
            result.current.toggleGroup(venueCrudRows, venueCapRows, [PermissionAction.READ]);
        });

        expect(result.current.permissions.venues).toBe(4);
        expect(result.current.capabilities['dashboard.view']).toBe(false);
        expect(result.current.groupCounts(venueCrudRows, venueCapRows, [PermissionAction.READ])).toEqual({
            selected: 0,
            total: 2,
        });
    });

    test('toggleGroup switches everything when nothing is locked', async () => {
        const venueRole: Role = {
            ...editRole,
            permissions: {venues: 4},
            capabilities: {},
        };
        const venueCrudRows: CrudRowDef[] = [{key: 'venues', name: 'Venues', description: ''}];
        const venueCapRows: CapRowDef[] = [{key: 'dashboard.view', name: 'View Dashboard', description: ''}];
        const {result} = renderRoleForm(true, venueRole);

        await act(async () => {
            result.current.toggleGroup(venueCrudRows, venueCapRows, CRUD_ACTION_BITS);
        });
        expect(result.current.permissions.venues).toBe(15);

        await act(async () => {
            result.current.toggleGroup(venueCrudRows, venueCapRows, CRUD_ACTION_BITS);
        });
        expect(result.current.permissions.venues).toBe(0);
    });

    test('isGroupChecked and groupCounts honor the changeable actions', () => {
        const venueRole: Role = {
            ...editRole,
            permissions: {venues: 15},
            capabilities: {'dashboard.view': true},
        };
        const hiddenOnlyRole: Role = {
            ...editRole,
            permissions: {venues: 4},
            capabilities: {},
        };
        const venueCrudRows: CrudRowDef[] = [{key: 'venues', name: 'Venues', description: ''}];
        const venueCapRows: CapRowDef[] = [{key: 'dashboard.view', name: 'View Dashboard', description: ''}];

        const {result: fullVisible} = renderRoleForm(true, venueRole);
        expect(fullVisible.current.isGroupChecked(venueCrudRows, venueCapRows, [PermissionAction.READ])).toBe(true);
        expect(fullVisible.current.groupCounts(venueCrudRows, venueCapRows, [PermissionAction.READ])).toEqual({
            selected: 2,
            total: 2,
        });

        const {result: hiddenOnly} = renderRoleForm(true, hiddenOnlyRole);
        expect(hiddenOnly.current.groupCounts(venueCrudRows, venueCapRows, [PermissionAction.READ])).toEqual({
            selected: 0,
            total: 2,
        });
        expect(hiddenOnly.current.isGroupPartial(venueCrudRows, venueCapRows, [PermissionAction.READ])).toBe(false);
    });

    test('totalSelected sums every mask popcount and enabled capability', () => {
        const {result} = renderRoleForm(true, editRole);

        // reservations=7 (3) + staff=1 (1) + dashboard.view (1) = 5.
        expect(result.current.totalSelected()).toBe(5);
    });

    test('totalSelected ignores disabled capabilities', () => {
        const mixedRole: Role = {
            ...editRole,
            permissions: {reservations: 7},
            capabilities: {'dashboard.view': true, 'activityLogs.view': false},
        };
        const {result} = renderRoleForm(true, mixedRole);

        // reservations=7 (3) + dashboard.view (1) = 4; activityLogs.view=false is not counted.
        expect(result.current.totalSelected()).toBe(4);
    });

    test('handleSubmit resolves validated form values', async () => {
        const {result} = renderRoleForm(true, editRole);

        let submitted: unknown;

        await act(async () => {
            await result.current.handleSubmit((values) => {
                submitted = values;
            })();
        });

        expect(submitted).toMatchObject({
            name: 'Manager',
            permissions: {reservations: 7, staff: 1},
            capabilities: {'dashboard.view': true},
        });
    });
});