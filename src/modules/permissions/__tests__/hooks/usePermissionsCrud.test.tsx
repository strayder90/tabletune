import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';

import {usePermissionsCrud} from '@/modules/permissions/hooks/usePermissionsCrud';
import {SYSTEM_ROLE_CATALOG} from '@/modules/permissions/constants/roleCatalog';
import type {AppUser, Role} from '@/types/firestore';

const {mockCreateMutate, mockUpdateMutate, mockDeleteMutate, pending} = vi.hoisted(() => ({
    mockCreateMutate: vi.fn(),
    mockUpdateMutate: vi.fn(),
    mockDeleteMutate: vi.fn(),
    pending: {create: false, update: false, delete: false},
}));

const mockSelectUser = vi.hoisted(() => vi.fn());

vi.mock('@redux/hooks', () => ({
    useAppSelector: (selector: unknown) => mockSelectUser(selector),
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectUser: (state: unknown) => state,
}));

vi.mock('@/hooks/roles.hooks', () => ({
    useCreateRole: () => ({mutate: mockCreateMutate, isPending: pending.create}),
    useUpdateRole: () => ({mutate: mockUpdateMutate, isPending: pending.update}),
    useDeleteRole: () => ({mutate: mockDeleteMutate, isPending: pending.delete}),
}));

vi.mock('@/modules/app/utils/errorMessages', () => ({
    getErrorMessage: (error: unknown) => (error as Error).message,
}));

const systemRole: Role = {
    id: 'manager',
    name: 'Manager',
    description: 'System manager',
    type: 'system',
    permissions: ['a', 'b'],
    organizationId: null,
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

const customRole: Role = {
    id: 'door_host',
    name: 'Door Host',
    description: 'Custom role',
    type: 'custom',
    permissions: ['a'],
    organizationId: 'org-1',
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

function makeUser(id: string, role: string, roleId?: string): AppUser {
    return {
        id,
        firstName: 'User',
        lastName: id,
        email: `${id}@test.com`,
        organizationId: 'org-1',
        role: role as AppUser['role'],
        roleId,
        isActive: true,
        venueIds: [],
        createdAt: '',
        updatedAt: '',
        createdBy: null,
        updatedBy: null,
    };
}

function renderCrud(
    orgId: string | undefined | null,
    roles: Role[] | undefined,
    users: AppUser[] | undefined,
    usersLoading = false,
    usersError = false
) {
    return renderHook(() => usePermissionsCrud(orgId, roles, users, usersLoading, usersError));
}

interface MutateOptions {
    onSuccess?: () => void;
    onError?: (error: Error) => void;
}

function getLastCreateOptions(): MutateOptions {
    const call = mockCreateMutate.mock.calls.at(-1);
    return (call?.[1] ?? {}) as MutateOptions;
}

function getLastUpdateOptions(): MutateOptions {
    const call = mockUpdateMutate.mock.calls.at(-1);
    return (call?.[1] ?? {}) as MutateOptions;
}

function getLastDeleteOptions(): MutateOptions {
    const call = mockDeleteMutate.mock.calls.at(-1);
    return (call?.[1] ?? {}) as MutateOptions;
}

const formValues = {
    name: 'Door Host',
    description: 'Greets guests',
    permissionIds: ['a', 'b'],
};

describe('usePermissionsCrud', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        pending.create = false;
        pending.update = false;
        pending.delete = false;
        mockSelectUser.mockReturnValue({uid: 'user-1'});
    });

    test('starts with all dialogs closed', () => {
        const {result} = renderCrud('org-1', [], []);

        expect(result.current.isFormOpen).toBe(false);
        expect(result.current.editTarget).toBeNull();
        expect(result.current.deleteTarget).toBeNull();
        expect(result.current.resetTarget).toBeNull();
        expect(result.current.deleteMode).toBeNull();
        expect(result.current.mutationError).toBeNull();
    });

    test('openCreateForm opens the form and clears the edit target', () => {
        const {result} = renderCrud('org-1', [], []);

        act(() => {
            result.current.openEditForm(customRole);
        });
        act(() => {
            result.current.openCreateForm();
        });

        expect(result.current.isFormOpen).toBe(true);
        expect(result.current.editTarget).toBeNull();
    });

    test('openEditForm opens the form with the role as target', () => {
        const {result} = renderCrud('org-1', [], []);

        act(() => {
            result.current.openEditForm(customRole);
        });

        expect(result.current.isFormOpen).toBe(true);
        expect(result.current.editTarget).toEqual(customRole);
    });

    test('closeForm keeps the edit target during the exit animation', () => {
        const {result} = renderCrud('org-1', [], []);

        act(() => {
            result.current.openEditForm(customRole);
        });
        act(() => {
            result.current.closeForm();
        });

        expect(result.current.isFormOpen).toBe(false);
        expect(result.current.editTarget).toEqual(customRole);
    });

    describe('deleteMode', () => {
        test('is confirm for an unassigned role', () => {
            const {result} = renderCrud('org-1', [customRole], [makeUser('u2', 'hostess')]);

            act(() => {
                result.current.openDeleteDialog(customRole);
            });

            expect(result.current.deleteMode).toBe('confirm');
            expect(result.current.assignedDeleteCount).toBe(0);
        });

        test('is assigned when other users hold the role', () => {
            const users = [makeUser('u2', 'hostess', 'door_host'), makeUser('u3', 'staff')];
            const {result} = renderCrud('org-1', [customRole], users);

            act(() => {
                result.current.openDeleteDialog(customRole);
            });

            expect(result.current.deleteMode).toBe('assigned');
            expect(result.current.assignedDeleteCount).toBe(1);
        });

        test('is self when the current user holds the role', () => {
            const users = [makeUser('user-1', 'hostess', 'door_host')];
            const {result} = renderCrud('org-1', [customRole], users);

            act(() => {
                result.current.openDeleteDialog(customRole);
            });

            expect(result.current.deleteMode).toBe('self');
        });

        test('counts system role assignments via the role field', () => {
            const users = [makeUser('user-1', 'manager')];
            const {result} = renderCrud('org-1', [systemRole], users);

            act(() => {
                result.current.openDeleteDialog(systemRole);
            });

            expect(result.current.deleteMode).toBe('self');
            expect(result.current.assignedDeleteCount).toBe(1);
        });

        test('is confirm for a system role no user holds', () => {
            const users = [makeUser('u2', 'hostess')];
            const {result} = renderCrud('org-1', [systemRole], users);

            act(() => {
                result.current.openDeleteDialog(systemRole);
            });

            expect(result.current.deleteMode).toBe('confirm');
            expect(result.current.assignedDeleteCount).toBe(0);
        });

        test('treats settled-empty users as unassigned', () => {
            const {result} = renderCrud('org-1', [customRole], undefined);

            act(() => {
                result.current.openDeleteDialog(customRole);
            });

            expect(result.current.deleteMode).toBe('confirm');
            expect(result.current.assignedDeleteCount).toBe(0);
        });

        test('is checking while the users query is still loading', () => {
            const {result} = renderCrud('org-1', [customRole], undefined, true, false);

            act(() => {
                result.current.openDeleteDialog(customRole);
            });

            expect(result.current.deleteMode).toBe('checking');
            expect(result.current.assignedDeleteCount).toBe(0);
        });

        test('is unavailable when the users query failed', () => {
            const {result} = renderCrud('org-1', [customRole], undefined, false, true);

            act(() => {
                result.current.openDeleteDialog(customRole);
            });

            expect(result.current.deleteMode).toBe('unavailable');
            expect(result.current.assignedDeleteCount).toBe(0);
        });

        test('blocks confirm while users are loading even if data looks empty', () => {
            const {result} = renderCrud('org-1', [customRole], [], true, false);

            act(() => {
                result.current.openDeleteDialog(customRole);
            });

            expect(result.current.deleteMode).toBe('checking');
        });
    });

    describe('handleSubmit', () => {
        test('blocks a duplicate role name and does not mutate', () => {
            const {result} = renderCrud('org-1', [customRole], []);

            act(() => {
                result.current.handleSubmit({...formValues, name: 'door host'});
            });

            expect(result.current.formError).toBe('A role with this name already exists.');
            expect(mockCreateMutate).not.toHaveBeenCalled();
        });

        test('allows the name when editing the role itself', () => {
            const {result} = renderCrud('org-1', [customRole], []);

            act(() => {
                result.current.openEditForm(customRole);
            });
            act(() => {
                result.current.handleSubmit(formValues);
            });

            expect(result.current.formError).toBeNull();
            expect(mockUpdateMutate).toHaveBeenCalledTimes(1);
        });

        test('creates a custom role with the organization id', () => {
            const {result} = renderCrud('org-1', [], []);

            act(() => {
                result.current.handleSubmit(formValues);
            });

            expect(mockCreateMutate).toHaveBeenCalledWith(
                {
                    name: 'Door Host',
                    description: 'Greets guests',
                    permissions: ['a', 'b'],
                    organizationId: 'org-1',
                    createdBy: 'user-1',
                },
                expect.anything()
            );
        });

        test('does not create when the organization id is missing', () => {
            const {result} = renderCrud(undefined, [], []);

            act(() => {
                result.current.handleSubmit(formValues);
            });

            expect(mockCreateMutate).not.toHaveBeenCalled();
        });

        test('treats undefined roles as an empty list for the duplicate check', () => {
            const {result} = renderCrud('org-1', undefined, []);

            act(() => {
                result.current.handleSubmit(formValues);
            });

            expect(result.current.formError).toBeNull();
            expect(mockCreateMutate).toHaveBeenCalledTimes(1);
        });

        test('closes the form when the create mutation succeeds', () => {
            const {result} = renderCrud('org-1', [], []);

            act(() => {
                result.current.openCreateForm();
                result.current.handleSubmit(formValues);
            });
            act(() => {
                getLastCreateOptions().onSuccess?.();
            });

            expect(result.current.isFormOpen).toBe(false);
        });

        test('fires the navigation callback after a successful create', () => {
            const onSuccess = vi.fn();
            const {result} = renderCrud('org-1', [], []);

            act(() => {
                result.current.openCreateForm();
                result.current.handleSubmit(formValues, onSuccess);
            });
            act(() => {
                getLastCreateOptions().onSuccess?.();
            });

            expect(onSuccess).toHaveBeenCalledTimes(1);
        });

        test('fires the navigation callback after a successful update', () => {
            const onSuccess = vi.fn();
            const {result} = renderCrud('org-1', [customRole], []);

            act(() => {
                result.current.openEditForm(customRole);
            });
            act(() => {
                result.current.handleSubmit(formValues, onSuccess);
            });
            act(() => {
                getLastUpdateOptions().onSuccess?.();
            });

            expect(onSuccess).toHaveBeenCalledTimes(1);
        });

        test('does NOT fire the navigation callback when a mutation errors', () => {
            const onSuccess = vi.fn();
            const {result} = renderCrud('org-1', [], []);

            act(() => {
                result.current.openCreateForm();
                result.current.handleSubmit(formValues, onSuccess);
            });
            act(() => {
                getLastCreateOptions().onError?.(new Error('create boom'));
            });

            expect(onSuccess).not.toHaveBeenCalled();
            expect(result.current.formError).toBe('create boom');
        });

        test('reports create errors into formError', () => {
            const {result} = renderCrud('org-1', [], []);

            act(() => {
                result.current.handleSubmit(formValues);
            });
            act(() => {
                getLastCreateOptions().onError?.(new Error('create boom'));
            });

            expect(result.current.formError).toBe('create boom');
        });

        test('updates a custom role including its name', () => {
            const {result} = renderCrud('org-1', [customRole], []);

            act(() => {
                result.current.openEditForm(customRole);
            });
            act(() => {
                result.current.handleSubmit(formValues);
            });

            expect(mockUpdateMutate).toHaveBeenCalledWith(
                {
                    roleId: 'door_host',
                    data: {
                        name: 'Door Host',
                        description: 'Greets guests',
                        permissions: ['a', 'b'],
                        updatedBy: 'user-1',
                    },
                },
                expect.anything()
            );
        });

        test('updates a system role without the name field', () => {
            const {result} = renderCrud('org-1', [systemRole], []);

            act(() => {
                result.current.openEditForm(systemRole);
            });
            act(() => {
                result.current.handleSubmit(formValues);
            });

            const payload = mockUpdateMutate.mock.calls[0][0] as {data: {name?: string}};
            expect(payload.data.name).toBeUndefined();
            expect(payload.data.description).toBe('Greets guests');
        });

        test('keeps the edit target when the update succeeds (exit-anim protection)', () => {
            const {result} = renderCrud('org-1', [customRole], []);

            act(() => {
                result.current.openEditForm(customRole);
            });
            act(() => {
                result.current.handleSubmit(formValues);
            });
            act(() => {
                getLastUpdateOptions().onSuccess?.();
            });

            expect(result.current.isFormOpen).toBe(false);
            // The edit target must NOT be cleared — the URL-driven page keeps it
            // alive while the dialog closes so the exit animation keeps edit mode.
            expect(result.current.editTarget).toEqual(customRole);
        });

        test('reports update errors into formError', () => {
            const {result} = renderCrud('org-1', [customRole], []);

            act(() => {
                result.current.openEditForm(customRole);
            });
            act(() => {
                result.current.handleSubmit(formValues);
            });
            act(() => {
                getLastUpdateOptions().onError?.(new Error('update boom'));
            });

            expect(result.current.formError).toBe('update boom');
        });
    });

    describe('delete flow', () => {
        test('deletes the target role and clears the dialog on success', () => {
            const {result} = renderCrud('org-1', [customRole], []);

            act(() => {
                result.current.openDeleteDialog(customRole);
            });
            act(() => {
                result.current.handleDeleteConfirm();
            });

            expect(mockDeleteMutate).toHaveBeenCalledWith('door_host', expect.anything());

            act(() => {
                getLastDeleteOptions().onSuccess?.();
            });

            expect(result.current.deleteTarget).toBeNull();
        });

        test('deletes the target role and fires the navigation callback on success', () => {
            const onSuccess = vi.fn();
            const {result} = renderCrud('org-1', [customRole], []);

            act(() => {
                result.current.openDeleteDialog(customRole);
            });
            act(() => {
                result.current.handleDeleteConfirm(onSuccess);
            });
            act(() => {
                getLastDeleteOptions().onSuccess?.();
            });

            expect(result.current.deleteTarget).toBeNull();
            expect(onSuccess).toHaveBeenCalledTimes(1);
        });

        test('does nothing without a delete target', () => {
            const {result} = renderCrud('org-1', [], []);

            act(() => {
                result.current.handleDeleteConfirm();
            });

            expect(mockDeleteMutate).not.toHaveBeenCalled();
        });

        test('re-verifies confirm mode before mutating (TOCTOU guard)', () => {
            const users = [makeUser('u2', 'hostess', 'door_host')];
            const {result} = renderCrud('org-1', [customRole], users);

            act(() => {
                result.current.openDeleteDialog(customRole);
            });

            // Mode is `assigned` — confirm must abort even if invoked directly.
            act(() => {
                result.current.handleDeleteConfirm();
            });

            expect(mockDeleteMutate).not.toHaveBeenCalled();
            expect(result.current.deleteTarget).toEqual(customRole);
        });

        test('aborts confirm when the users query is still loading', () => {
            const {result} = renderCrud('org-1', [customRole], [], true, false);

            act(() => {
                result.current.openDeleteDialog(customRole);
            });
            act(() => {
                result.current.handleDeleteConfirm();
            });

            expect(mockDeleteMutate).not.toHaveBeenCalled();
        });

        test('reports delete errors into mutationError', () => {
            const {result} = renderCrud('org-1', [customRole], []);

            act(() => {
                result.current.openDeleteDialog(customRole);
            });
            act(() => {
                result.current.handleDeleteConfirm();
            });
            act(() => {
                getLastDeleteOptions().onError?.(new Error('delete boom'));
            });

            expect(result.current.mutationError).toBe('delete boom');
        });

        test('closeDeleteDialog clears the delete target', () => {
            const {result} = renderCrud('org-1', [customRole], []);

            act(() => {
                result.current.openDeleteDialog(customRole);
            });
            act(() => {
                result.current.closeDeleteDialog();
            });

            expect(result.current.deleteTarget).toBeNull();
        });
    });

    describe('reset flow', () => {
        test('resets a system role to its catalog defaults', () => {
            const {result} = renderCrud('org-1', [systemRole], []);

            act(() => {
                result.current.openResetDialog(systemRole);
            });
            act(() => {
                result.current.handleResetConfirm();
            });

            expect(mockUpdateMutate).toHaveBeenCalledWith(
                {
                    roleId: 'manager',
                    data: {
                        permissions: SYSTEM_ROLE_CATALOG.find((def) => def.id === 'manager')!.permissions,
                        updatedBy: 'user-1',
                    },
                },
                expect.anything()
            );

            act(() => {
                getLastUpdateOptions().onSuccess?.();
            });

            expect(result.current.resetTarget).toBeNull();
        });

        test('resets a system role and fires the navigation callback on success', () => {
            const onSuccess = vi.fn();
            const {result} = renderCrud('org-1', [systemRole], []);

            act(() => {
                result.current.openResetDialog(systemRole);
            });
            act(() => {
                result.current.handleResetConfirm(onSuccess);
            });
            act(() => {
                getLastUpdateOptions().onSuccess?.();
            });

            expect(result.current.resetTarget).toBeNull();
            expect(result.current.isFormOpen).toBe(false);
            expect(onSuccess).toHaveBeenCalledTimes(1);
        });

        test('reports reset errors into mutationError', () => {
            const {result} = renderCrud('org-1', [systemRole], []);

            act(() => {
                result.current.openResetDialog(systemRole);
            });
            act(() => {
                result.current.handleResetConfirm();
            });
            act(() => {
                getLastUpdateOptions().onError?.(new Error('reset boom'));
            });

            expect(result.current.mutationError).toBe('reset boom');
        });

        test('aborts reset when the role is missing from the catalog (no empty write)', () => {
            const {result} = renderCrud('org-1', [customRole], []);

            act(() => {
                result.current.openResetDialog(customRole);
            });
            act(() => {
                result.current.handleResetConfirm();
            });

            expect(mockUpdateMutate).not.toHaveBeenCalled();
            expect(result.current.mutationError).toBe(
                'This role cannot be reset because no default configuration exists for it.'
            );
            expect(result.current.resetTarget).toBeNull();
        });

        test('closes the edit form when the reset succeeds (prevents stale save)', () => {
            const {result} = renderCrud('org-1', [systemRole], []);

            act(() => {
                result.current.openEditForm(systemRole);
                result.current.openResetDialog(systemRole);
            });
            act(() => {
                result.current.handleResetConfirm();
            });
            act(() => {
                getLastUpdateOptions().onSuccess?.();
            });

            expect(result.current.resetTarget).toBeNull();
            expect(result.current.isFormOpen).toBe(false);
            // Edit target survives for the dialog exit animation (URL page).
            expect(result.current.editTarget).toEqual(systemRole);
        });

        test('does nothing without a reset target', () => {
            const {result} = renderCrud('org-1', [systemRole], []);

            act(() => {
                result.current.handleResetConfirm();
            });

            expect(mockUpdateMutate).not.toHaveBeenCalled();
        });

        test('closeResetDialog clears the reset target', () => {
            const {result} = renderCrud('org-1', [systemRole], []);

            act(() => {
                result.current.openResetDialog(systemRole);
            });
            act(() => {
                result.current.closeResetDialog();
            });

            expect(result.current.resetTarget).toBeNull();
        });
    });

    describe('pending flags', () => {
        test('isSubmitting reflects create or update pending state', () => {
            const {result, rerender} = renderCrud('org-1', [], []);

            expect(result.current.isSubmitting).toBe(false);

            pending.create = true;
            rerender();
            expect(result.current.isSubmitting).toBe(true);

            pending.create = false;
            pending.update = true;
            rerender();
            expect(result.current.isSubmitting).toBe(true);
        });

        test('isDeleting reflects delete pending state', () => {
            const {result, rerender} = renderCrud('org-1', [], []);

            expect(result.current.isDeleting).toBe(false);

            pending.delete = true;
            rerender();
            expect(result.current.isDeleting).toBe(true);
        });

        test('isResetting requires both update pending and a reset target', () => {
            const {result, rerender} = renderCrud('org-1', [systemRole], []);

            expect(result.current.isResetting).toBe(false);

            pending.update = true;
            rerender();
            expect(result.current.isResetting).toBe(false);

            act(() => {
                result.current.openResetDialog(systemRole);
            });
            expect(result.current.isResetting).toBe(true);
        });
    });

    test('clearMutationError clears the mutation error', () => {
        const {result} = renderCrud('org-1', [customRole], []);

        act(() => {
            result.current.openDeleteDialog(customRole);
        });
        act(() => {
            result.current.handleDeleteConfirm();
        });
        act(() => {
            getLastDeleteOptions().onError?.(new Error('boom'));
        });

        expect(result.current.mutationError).toBe('boom');

        act(() => {
            result.current.clearMutationError();
        });

        expect(result.current.mutationError).toBeNull();
    });
});