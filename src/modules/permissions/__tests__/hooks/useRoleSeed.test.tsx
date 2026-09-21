import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {renderHook, act, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {useRoleSeed} from '@/modules/permissions/hooks/useRoleSeed';
import {DEFAULT_PERMISSIONS_CATALOG} from '@/modules/permissions/constants/roleCatalog';

const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockEnsurePermissions = vi.hoisted(() => vi.fn());
const mockEnsureOrgDefaultRoles = vi.hoisted(() => vi.fn());
const mockGetErrorMessage = vi.hoisted(() => vi.fn());

vi.mock('@redux/hooks', () => ({
    useAppSelector: (selector: unknown) => mockUseAppSelector(selector),
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectAuthInitialized: () => 'auth-initialized',
    selectIsAuthenticated: () => 'is-authenticated',
    selectUser: () => 'user',
}));

vi.mock('@/services/permissions', () => ({
    ensurePermissions: mockEnsurePermissions,
}));

vi.mock('@/services/roles', () => ({
    ensureOrgDefaultRoles: mockEnsureOrgDefaultRoles,
    findDefaultRoleByKind: vi.fn(),
}));

vi.mock('@/modules/app/utils/errorMessages', () => ({
    getErrorMessage: (error: unknown) => mockGetErrorMessage(error),
}));

let sharedQueryClient: QueryClient;

function createWrapper(): ({children}: {children: React.ReactNode}) => React.JSX.Element {
    sharedQueryClient = new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: Infinity}},
    });

    return function Wrapper({children}: {children: React.ReactNode}): React.JSX.Element {
        return <QueryClientProvider client={sharedQueryClient}>{children}</QueryClientProvider>;
    };
}

function mockAuthenticatedState(user = {uid: 'user-1'}): void {
    mockUseAppSelector.mockImplementation((selector: string) => {
        if (selector === 'auth-initialized') return true;
        if (selector === 'is-authenticated') return true;
        return user;
    });
}

describe('useRoleSeed', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockGetErrorMessage.mockImplementation((error: Error) => error.message);
    });

    test('seeds permissions before organization default roles with the uid as org id', async () => {
        mockAuthenticatedState();
        mockEnsurePermissions.mockResolvedValue({created: 15});
        mockEnsureOrgDefaultRoles.mockResolvedValue({created: 3});

        const {result} = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        await waitFor(() => {
            expect(mockEnsurePermissions).toHaveBeenCalledWith(DEFAULT_PERMISSIONS_CATALOG, 'user-1');
        });
        // Default roles are org-scoped: org id == caller uid (owner bootstrap),
        // createdBy == same uid.
        await waitFor(() => {
            expect(mockEnsureOrgDefaultRoles).toHaveBeenCalledWith('user-1', 'user-1');
        });

        await waitFor(() => {
            expect(result.current.isSeeding).toBe(false);
            expect(result.current.seedError).toBeNull();
        });
    });

    test('does not seed before auth is initialized', () => {
        mockUseAppSelector.mockImplementation((selector: string) => {
            if (selector === 'auth-initialized') return false;
            if (selector === 'is-authenticated') return true;
            return {uid: 'user-1'};
        });

        renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        expect(mockEnsurePermissions).not.toHaveBeenCalled();
        expect(mockEnsureOrgDefaultRoles).not.toHaveBeenCalled();
    });

    test('does not seed when the user is not authenticated', () => {
        mockUseAppSelector.mockImplementation((selector: string) => {
            if (selector === 'auth-initialized') return true;
            if (selector === 'is-authenticated') return false;
            return {uid: 'user-1'};
        });

        renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        expect(mockEnsurePermissions).not.toHaveBeenCalled();
    });

    test('does not seed when there is no user', () => {
        mockUseAppSelector.mockImplementation((selector: string) => {
            if (selector === 'auth-initialized') return true;
            if (selector === 'is-authenticated') return true;
            return null;
        });

        renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        expect(mockEnsurePermissions).not.toHaveBeenCalled();
    });

    test('reports the error message when seeding fails', async () => {
        mockAuthenticatedState();
        mockEnsurePermissions.mockRejectedValue(new Error('seed boom'));

        const {result} = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        await waitFor(() => {
            expect(result.current.seedError).toBe('seed boom');
        });
        expect(result.current.isSeeding).toBe(false);
    });

    test('runs the seed only once per mount', async () => {
        mockAuthenticatedState({uid: 'user-1'});
        mockEnsurePermissions.mockResolvedValue({created: 15});
        mockEnsureOrgDefaultRoles.mockResolvedValue({created: 3});

        const {rerender} = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        await waitFor(() => {
            expect(mockEnsurePermissions).toHaveBeenCalledTimes(1);
        });

        // Change the user object identity → effect re-runs → guarded by ref.
        mockAuthenticatedState({uid: 'user-1', email: 'a@b.c'});
        rerender();
        await act(async () => {});

        expect(mockEnsurePermissions).toHaveBeenCalledTimes(1);
        expect(mockEnsureOrgDefaultRoles).toHaveBeenCalledTimes(1);
    });

    test('reports isSeeding while the seed mutation is pending', async () => {
        mockAuthenticatedState();
        let resolvePermissions: (value: {created: number}) => void = () => undefined;
        mockEnsurePermissions.mockReturnValue(
            new Promise<{created: number}>((resolve) => {
                resolvePermissions = resolve;
            })
        );
        mockEnsureOrgDefaultRoles.mockResolvedValue({created: 3});

        const {result} = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        await waitFor(() => {
            expect(result.current.isSeeding).toBe(true);
        });

        await act(async () => {
            resolvePermissions({created: 15});
        });

        await waitFor(() => {
            expect(result.current.isSeeding).toBe(false);
        });
    });

    test('retries the seed on the next mount after a failure', async () => {
        mockAuthenticatedState({uid: 'user-1'});
        mockEnsurePermissions.mockRejectedValue(new Error('seed boom'));

        // First mount fails — attemptedRef must NOT be set.
        const first = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        await waitFor(() => {
            expect(first.result.current.seedError).toBe('seed boom');
        });

        // Remounting (page revisit) retries the seed.
        mockEnsurePermissions.mockResolvedValue({created: 15});
        mockEnsureOrgDefaultRoles.mockResolvedValue({created: 3});

        const second = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        await waitFor(() => {
            expect(mockEnsurePermissions).toHaveBeenCalledTimes(2);
        });
        await waitFor(() => {
            expect(mockEnsureOrgDefaultRoles).toHaveBeenCalledWith('user-1', 'user-1');
        });
        await waitFor(() => {
            expect(second.result.current.seedError).toBeNull();
        });
    });

    test('invalidates the role and permission query keys on success', async () => {
        mockAuthenticatedState();
        mockEnsurePermissions.mockResolvedValue({created: 15});
        mockEnsureOrgDefaultRoles.mockResolvedValue({created: 3});

        // Seed both caches before the hook mounts so the post-seed
        // invalidation is observable (invalidateQueries is a no-op for
        // query keys that are not yet in the cache).
        sharedQueryClient = new QueryClient({
            defaultOptions: {queries: {retry: false, gcTime: Infinity}},
        });
        sharedQueryClient.setQueryData(['roles'], [
            {
                id: 'user-1:manager',
                name: 'Manager',
                description: 'x',
                kind: 'manager' as const,
                permissions: {reservations: 7},
                capabilities: {'dashboard.view': true},
                organizationId: 'user-1',
                createdAt: '',
                updatedAt: '',
                createdBy: null,
                updatedBy: null,
            },
        ]);
        sharedQueryClient.setQueryData(['permissions'], []);

        const Wrapper = ({children}: {children: React.ReactNode}): React.JSX.Element => (
            <QueryClientProvider client={sharedQueryClient}>{children}</QueryClientProvider>
        );

        renderHook(() => useRoleSeed(), {wrapper: Wrapper});

        await waitFor(() => {
            expect(mockEnsureOrgDefaultRoles).toHaveBeenCalledTimes(1);
        });
        await waitFor(() => {
            expect(sharedQueryClient.getQueryState(['roles'])?.isInvalidated).toBe(true);
            expect(sharedQueryClient.getQueryState(['permissions'])?.isInvalidated).toBe(true);
        });
    });
});