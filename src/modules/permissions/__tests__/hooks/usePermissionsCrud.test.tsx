import {describe, expect, test, vi, beforeEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';

import {RefusedError} from '@/services/errors';
import {usePermissionsCrud} from '@/modules/permissions/hooks/usePermissionsCrud';
import type {Role} from '@/types/firestore';

const {mockCreateMutate, mockUpdateMutate, mockDeleteMutate, pending} = vi.hoisted(() => ({
    mockCreateMutate: vi.fn(),
    mockUpdateMutate: vi.fn(),
    mockDeleteMutate: vi.fn(),
    pending: {update: false},
}));

const mockSelectUser = vi.hoisted(() => vi.fn());

vi.mock('@redux/hooks', () => ({
    useAppSelector: (selector: unknown) => mockSelectUser(selector),
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectUser: (state: unknown) => state,
}));

vi.mock('@/hooks/roles.hooks', () => ({
    useCreateRole: () => ({mutate: mockCreateMutate, isPending: false}),
    useUpdateRole: () => ({mutate: mockUpdateMutate, isPending: pending.update}),
    useDeleteRole: () => ({mutate: mockDeleteMutate, isPending: false}),
}));

const managerRole: Role = {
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

const hostessRole: Role = {
    id: 'org-1:hostess',
    name: 'Hostess',
    description: 'Seats guests',
    kind: 'hostess',
    permissions: {reservations: 7},
    capabilities: {'dashboard.view': true},
    organizationId: 'org-1',
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

function renderCrud(roles: Role[] | undefined) {
    return renderHook(() => usePermissionsCrud(roles, 'org-1'));
}

interface MutateOptions {
    onSuccess?: () => void;
    onError?: (error: Error) => void;
}

function getLastUpdateOptions(): MutateOptions {
    const call = mockUpdateMutate.mock.calls.at(-1);
    return (call?.[1] ?? {}) as MutateOptions;
}

const formValues = {
    name: 'Manager',
    description: 'Renamed manager',
    permissions: {reservations: 15, staff: 0},
    capabilities: {'dashboard.view': true, 'roles.manage': false},
};

describe('usePermissionsCrud', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        pending.update = false;
        mockSelectUser.mockReturnValue({uid: 'user-1'});
    });

    test('starts with the form closed and no errors', () => {
        const {result} = renderCrud([managerRole]);

        expect(result.current.isFormOpen).toBe(false);
        expect(result.current.editTarget).toBeNull();
        expect(result.current.formError).toBeNull();
        expect(result.current.isSubmitting).toBe(false);
    });

    test('openEditForm opens the form with the role as target', () => {
        const {result} = renderCrud([managerRole]);

        act(() => {
            result.current.openEditForm(managerRole);
        });

        expect(result.current.isFormOpen).toBe(true);
        expect(result.current.editTarget).toEqual(managerRole);
    });

    test('closeForm keeps the edit target during the exit animation', () => {
        const {result} = renderCrud([managerRole]);

        act(() => {
            result.current.openEditForm(managerRole);
        });
        act(() => {
            result.current.closeForm();
        });

        expect(result.current.isFormOpen).toBe(false);
        expect(result.current.editTarget).toEqual(managerRole);
    });

    describe('handleSubmit', () => {
        test('blocks a duplicate role name and does not mutate', () => {
            const {result} = renderCrud([managerRole, hostessRole]);

            act(() => {
                result.current.openEditForm(managerRole);
            });
            act(() => {
                result.current.handleSubmit({...formValues, name: 'hostess'});
            });

            expect(result.current.formError).toBe('A role with this name already exists.');
            expect(mockUpdateMutate).not.toHaveBeenCalled();
        });

        test('allows the name when editing the role itself', () => {
            const {result} = renderCrud([managerRole, hostessRole]);

            act(() => {
                result.current.openEditForm(managerRole);
            });
            act(() => {
                result.current.handleSubmit({...formValues, name: 'manager'});
            });

            expect(result.current.formError).toBeNull();
            expect(mockUpdateMutate).toHaveBeenCalledTimes(1);
        });

        test('rejects a submit without an edit target', () => {
            const {result} = renderCrud([managerRole]);

            act(() => {
                result.current.handleSubmit(formValues);
            });

            expect(result.current.formError).toBe('No role selected.');
            expect(mockUpdateMutate).not.toHaveBeenCalled();
        });

        test('treats undefined roles as an empty list for the duplicate check', () => {
            const {result} = renderCrud(undefined);

            act(() => {
                result.current.openEditForm(managerRole);
            });
            act(() => {
                result.current.handleSubmit(formValues);
            });

            expect(result.current.formError).toBeNull();
            expect(mockUpdateMutate).toHaveBeenCalledTimes(1);
        });

        test('updates the role with trimmed name, masks, flags and updatedBy', () => {
            const {result} = renderCrud([managerRole]);

            act(() => {
                result.current.openEditForm(managerRole);
            });
            act(() => {
                result.current.handleSubmit({
                    ...formValues,
                    name: '  Manager  ',
                    description: '  Renamed manager  ',
                });
            });

            expect(mockUpdateMutate).toHaveBeenCalledWith(
                {
                    roleId: 'org-1:manager',
                    data: {
                        name: 'Manager',
                        description: 'Renamed manager',
                        permissions: {schedule: 0, reservations: 15, staff: 0},
                        capabilities: {'dashboard.view': true, 'roles.manage': false},
                        updatedBy: 'user-1',
                    },
                },
                expect.anything()
            );
        });

        test('omits updatedBy when there is no signed-in user', () => {
            mockSelectUser.mockReturnValue(null);
            const {result} = renderCrud([managerRole]);

            act(() => {
                result.current.openEditForm(managerRole);
            });
            act(() => {
                result.current.handleSubmit(formValues);
            });

            const payload = mockUpdateMutate.mock.calls[0][0] as {data: {updatedBy?: string}};
            expect(payload.data.updatedBy).toBeUndefined();
        });

        test('fires the navigation callback and closes the form after a successful update', () => {
            const onSuccess = vi.fn();
            const {result} = renderCrud([managerRole]);

            act(() => {
                result.current.openEditForm(managerRole);
            });
            act(() => {
                result.current.handleSubmit(formValues, onSuccess);
            });

            // Resolve the update mutation.
            act(() => {
                getLastUpdateOptions().onSuccess?.();
            });

            expect(onSuccess).toHaveBeenCalledTimes(1);
            expect(result.current.isFormOpen).toBe(false);
            // Edit target survives for the exit animation.
            expect(result.current.editTarget).toEqual(managerRole);
        });

        test('does NOT fire the navigation callback when the update errors', () => {
            const onSuccess = vi.fn();
            const {result} = renderCrud([managerRole]);

            act(() => {
                result.current.openEditForm(managerRole);
            });
            act(() => {
                result.current.handleSubmit(formValues, onSuccess);
            });
            act(() => {
                getLastUpdateOptions().onError?.(new Error('update boom'));
            });

            expect(onSuccess).not.toHaveBeenCalled();
            expect(result.current.formError).toMatchObject({title: 'The role wasn’t saved'});
        });

        test('creates a custom role for the organization when no role is being edited', () => {
            const onSuccess = vi.fn();
            const {result} = renderCrud([managerRole]);

            act(() => {
                result.current.openEditForm(managerRole);
                result.current.openCreateForm();
            });
            act(() => {
                result.current.handleSubmit({...formValues, name: ' Event Planner '}, onSuccess);
            });

            expect(mockUpdateMutate).not.toHaveBeenCalled();
            const [payload, options] = mockCreateMutate.mock.calls[0] as [Record<string, unknown>, MutateOptions];
            expect(payload).toMatchObject({name: 'Event Planner', organizationId: 'org-1', createdBy: 'user-1'});
            expect(payload).not.toHaveProperty('kind');

            act(() => options.onSuccess?.());
            expect(onSuccess).toHaveBeenCalledTimes(1);
        });

        test('a new role cannot take the name of another one', () => {
            const {result} = renderCrud([managerRole]);

            act(() => {
                result.current.openCreateForm();
            });
            act(() => {
                result.current.handleSubmit({...formValues, name: 'manager'});
            });

            expect(result.current.formError).toBe('A role with this name already exists.');
            expect(mockCreateMutate).not.toHaveBeenCalled();
        });
    });

    test('keeps the form open with the reason when a role cannot be deleted', () => {
        const onSuccess = vi.fn();
        const {result} = renderCrud([managerRole]);

        act(() => {
            result.current.openEditForm({...managerRole, id: 'custom-1', kind: undefined});
        });
        act(() => {
            result.current.handleDelete(onSuccess);
        });

        const [payload, options] = mockDeleteMutate.mock.calls[0] as [unknown, MutateOptions];
        expect(payload).toEqual({roleId: 'custom-1', orgId: 'org-1'});

        act(() => options.onError?.(new RefusedError('role-in-use', '2 people have this role.')));
        expect(result.current.formError).toMatchObject({title: 'This role is still in use', message: '2 people have this role.'});
        expect(onSuccess).not.toHaveBeenCalled();
    });

    describe('pending state', () => {
        test('isSubmitting reflects the update mutation pending state', () => {
            const {result, rerender} = renderCrud([managerRole]);

            expect(result.current.isSubmitting).toBe(false);

            pending.update = true;
            rerender();
            expect(result.current.isSubmitting).toBe(true);
        });
    });

    test('deletes nothing when no role is open', () => {
        const {result} = renderCrud([managerRole]);

        act(() => result.current.handleDelete(vi.fn()));
        expect(mockDeleteMutate).not.toHaveBeenCalled();
    });

    test('a new role belongs to the organization, and has no author while the login is unknown', () => {
        mockSelectUser.mockReturnValue(null);
        const {result} = renderCrud([managerRole]);

        act(() => result.current.openCreateForm());
        act(() => result.current.handleSubmit({...formValues, name: 'Sommelier'}, vi.fn()));
        expect(mockCreateMutate.mock.lastCall![0]).toMatchObject({name: 'Sommelier', organizationId: 'org-1', createdBy: null});
    });
});
