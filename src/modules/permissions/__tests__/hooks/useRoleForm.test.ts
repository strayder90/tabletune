import {describe, expect, test, beforeEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';

import {useRoleForm} from '@/modules/permissions/hooks/useRoleForm';
import type {Permission, Role} from '@/types/firestore';

const permissions: Permission[] = [
    {id: 'dashboard.view', name: 'View Dashboard', description: 'See the dashboard', groupId: 'dashboard', groupLabel: 'Dashboard', createdAt: '', updatedAt: ''},
    {id: 'activityLogs.view', name: 'View Activity Logs', description: 'See activity', groupId: 'dashboard', groupLabel: 'Dashboard', createdAt: '', updatedAt: ''},
    {id: 'venues.manage', name: 'Manage Venues', description: 'Create venues', groupId: 'venue', groupLabel: 'Venue', createdAt: '', updatedAt: ''},
];

const editRole: Role = {
    id: 'org-1:manager',
    name: 'Manager',
    description: 'Manages daily operations',
    type: 'custom',
    kind: 'manager',
    permissions: ['dashboard.view'],
    organizationId: 'org-1',
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

function renderRoleForm(open: boolean, role: Role | null = null) {
    return renderHook(() => useRoleForm({open, role}));
}

describe('useRoleForm', () => {
    beforeEach(() => {
        // no shared mocks — hook is self-contained (RHF)
    });

    test('starts empty in create mode with nothing selected', () => {
        const {result} = renderRoleForm(true);

        expect(result.current.permissionIds).toEqual([]);
        expect(result.current.totalSelected).toBe(0);
        expect(result.current.formState.isDirty).toBe(false);
    });

    test('resets to the edit role values when editing', () => {
        const {result} = renderRoleForm(true, editRole);

        expect(result.current.permissionIds).toEqual(['dashboard.view']);
    });

    test('isPermissionChecked reflects the selected ids', () => {
        const {result} = renderRoleForm(true, editRole);

        expect(result.current.isPermissionChecked('dashboard.view')).toBe(true);
        expect(result.current.isPermissionChecked('venues.manage')).toBe(false);
    });

    test('togglePermission adds a permission', () => {
        const {result} = renderRoleForm(true);

        act(() => {
            result.current.togglePermission('venues.manage');
        });

        expect(result.current.permissionIds).toEqual(['venues.manage']);
        expect(result.current.totalSelected).toBe(1);
        expect(result.current.formState.isDirty).toBe(true);
    });

    test('togglePermission removes a permission', () => {
        const {result} = renderRoleForm(true, editRole);

        act(() => {
            result.current.togglePermission('dashboard.view');
        });

        expect(result.current.permissionIds).toEqual([]);
    });

    test('isGroupChecked is true only when every permission in the group is selected', () => {
        const {result} = renderRoleForm(true);

        expect(result.current.isGroupChecked(permissions)).toBe(false);

        act(() => {
            result.current.toggleGroup(permissions);
        });

        expect(result.current.isGroupChecked(permissions)).toBe(true);
        expect(result.current.isGroupChecked([])).toBe(false);
    });

    test('isGroupPartial is true only for a partially selected group', () => {
        const {result} = renderRoleForm(true, editRole);

        // Only dashboard.view selected; dashboard group is partial.
        expect(result.current.isGroupPartial(permissions)).toBe(true);

        act(() => {
            result.current.toggleGroup(permissions);
        });

        // Full group selected → not partial, not partial on empty.
        expect(result.current.isGroupPartial(permissions)).toBe(false);
        expect(result.current.isGroupPartial([])).toBe(false);
    });

    test('toggleGroup selects the whole group and de-duplicates existing ids', () => {
        const {result} = renderRoleForm(true, editRole);

        act(() => {
            // dashboard.view already selected — merging with the whole group must not duplicate it.
            result.current.toggleGroup(permissions);
        });

        expect(result.current.permissionIds).toEqual([
            'dashboard.view',
            'activityLogs.view',
            'venues.manage',
        ]);
    });

    test('toggleGroup deselects the whole group when everything is selected', () => {
        const {result} = renderRoleForm(true);

        act(() => {
            result.current.toggleGroup(permissions);
        });
        act(() => {
            result.current.toggleGroup(permissions);
        });

        expect(result.current.permissionIds).toEqual([]);
    });

    test('groupCounts reports selected and total counts', () => {
        const {result} = renderRoleForm(true, editRole);

        expect(result.current.groupCounts(permissions)).toEqual({selected: 1, total: 3});
    });

    test('exposes the RHF register and submit wiring', () => {
        const {result} = renderRoleForm(true);

        expect(typeof result.current.register).toBe('function');
        expect(typeof result.current.handleSubmit).toBe('function');
    });
});