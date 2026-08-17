import {vi, describe, test, expect, beforeEach} from 'vitest';
import {renderHook, waitFor} from '@testing-library/react';

vi.mock('@/services/permissions', () => ({
    getPermission: vi.fn(),
    getPermissions: vi.fn(),
    ensurePermissions: vi.fn(),
}));

import * as permissionService from '@/services/permissions';
import {FirestoreServiceError} from '@/services/errors';

import {createWrapper} from './testUtils';
import {usePermission, usePermissions} from '../permissions.hooks';

const mockPermission = {
    id: 'dashboard.view',
    name: 'View Dashboard',
    description: 'View the operations dashboard.',
    groupId: 'dashboard' as const,
    groupLabel: 'Dashboard',
    createdAt: '18/06/2026',
    updatedAt: '18/06/2026',
};

const mockPermissions = [
    mockPermission,
    {
        id: 'staff.create',
        name: 'Create Staff',
        description: 'Create staff.',
        groupId: 'staff' as const,
        groupLabel: 'Staff',
        createdAt: '18/06/2026',
        updatedAt: '18/06/2026',
    },
];

describe('usePermissions', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns permissions when service resolves', async () => {
        vi.mocked(permissionService.getPermissions).mockResolvedValue(mockPermissions);

        const {result} = renderHook(() => usePermissions(), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockPermissions);
        expect(permissionService.getPermissions).toHaveBeenCalledTimes(1);
    });

    test('returns empty array when service returns empty', async () => {
        vi.mocked(permissionService.getPermissions).mockResolvedValue([]);

        const {result} = renderHook(() => usePermissions(), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([]);
    });

    test('shows loading state initially', () => {
        vi.mocked(permissionService.getPermissions).mockReturnValue(new Promise(() => {}));

        const {result} = renderHook(() => usePermissions(), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(true);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(permissionService.getPermissions).mockRejectedValue(testError);

        const {result} = renderHook(() => usePermissions(), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });
});

describe('usePermission', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns permission when service resolves', async () => {
        vi.mocked(permissionService.getPermission).mockResolvedValue(mockPermission);

        const {result} = renderHook(() => usePermission('dashboard.view'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockPermission);
        expect(permissionService.getPermission).toHaveBeenCalledWith('dashboard.view');
    });

    test('returns null when service returns null', async () => {
        vi.mocked(permissionService.getPermission).mockResolvedValue(null);

        const {result} = renderHook(() => usePermission('missing'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toBeNull();
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/unavailable', 'Down');
        vi.mocked(permissionService.getPermission).mockRejectedValue(testError);

        const {result} = renderHook(() => usePermission('dashboard.view'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error?.code).toBe('firestore/unavailable');
    });

    test('is disabled when permissionId is null or undefined', () => {
        const {result} = renderHook(() => usePermission(null), {wrapper: createWrapper()});
        expect(result.current.isLoading).toBe(false);
        expect(permissionService.getPermission).not.toHaveBeenCalled();

        const {result: resultUndef} = renderHook(() => usePermission(undefined), {wrapper: createWrapper()});
        expect(resultUndef.current.isLoading).toBe(false);
        expect(permissionService.getPermission).not.toHaveBeenCalled();
    });
});