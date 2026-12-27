import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {renderHook, act, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {useRoleSeed} from '@/modules/permissions/hooks/useRoleSeed';
import {DEFAULT_PERMISSIONS_CATALOG} from '@/modules/permissions/constants/roleCatalog';
import type {AppUser, UserRole} from '@/types/firestore';

const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockEnsurePermissions = vi.hoisted(() => vi.fn());
const mockEnsureOrgDefaultRoles = vi.hoisted(() => vi.fn());
const mockGetErrorMessage = vi.hoisted(() => vi.fn());
const mockUseUser = vi.hoisted(() => vi.fn());
const mockUseOrganizationLock = vi.hoisted(() => vi.fn());

vi.mock('@redux/hooks', () => ({
    // Below, every selector answers with its own name.
    useAppSelector: (selector: () => string) => mockUseAppSelector(selector()),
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

vi.mock('@/hooks/users.hooks', () => ({
    useUser: (...args: unknown[]) => mockUseUser(...args),
}));

vi.mock('@/hooks/useOrganizationLock', () => ({useOrganizationLock: mockUseOrganizationLock}));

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

function mockAuthenticatedState(user: {uid: string; email?: string} = {uid: 'user-1'}): void {
    mockUseAppSelector.mockImplementation((selector: string) => {
        if (selector === 'auth-initialized') return true;
        if (selector === 'is-authenticated') return true;
        return user;
    });
}

/** The Firestore profile doc — `data: undefined` = query pending, `null` = doc absent. */
function mockProfile(profile: Partial<AppUser> | null | undefined): void {
    mockUseUser.mockReturnValue({data: profile});
}

/** A seed begins a moment after the hook has rendered: looking earlier would find nothing in any case. */
const settle = () => act(() => new Promise<void>((resolve) => { setTimeout(resolve, 20); }));

describe('useRoleSeed', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockGetErrorMessage.mockImplementation((error: Error) => error.message);
        // Default: no user + profile query pending (nothing to seed).
        mockUseAppSelector.mockImplementation((selector: string) => {
            if (selector === 'auth-initialized') return true;
            if (selector === 'is-authenticated') return true;
            return null;
        });
        mockUseUser.mockReturnValue({data: undefined});
        mockUseOrganizationLock.mockReturnValue(null);
    });

    test('seeds permissions before organization default roles with the PROFILE org id', async () => {
        mockAuthenticatedState({uid: 'user-1'});
        mockProfile({organizationId: 'org-1', role: 'venue_owner'});
        mockEnsurePermissions.mockResolvedValue({created: 15});
        mockEnsureOrgDefaultRoles.mockResolvedValue({created: 3});

        const {result} = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        await waitFor(() => {
            expect(mockEnsurePermissions).toHaveBeenCalledWith(DEFAULT_PERMISSIONS_CATALOG, 'user-1');
        });
        // Org-scoped: the resolved org comes from the profile, NOT the uid.
        await waitFor(() => {
            expect(mockEnsureOrgDefaultRoles).toHaveBeenCalledWith('org-1', 'user-1');
        });
        expect(mockEnsureOrgDefaultRoles).not.toHaveBeenCalledWith('user-1', 'user-1');

        await waitFor(() => {
            expect(result.current.isSeeding).toBe(false);
            expect(result.current.seedError).toBeNull();
            expect(result.current.orgId).toBe('org-1');
        });
    });

    test.each([
        ['manager', 'org-1'],
        ['super_admin', 'org-9'],
    ] as const)(`seeds when the profile role is %s`, async (role, orgId) => {
        mockAuthenticatedState({uid: 'user-1'});
        mockProfile({organizationId: orgId, role: role as UserRole});
        mockEnsurePermissions.mockResolvedValue({created: 15});
        mockEnsureOrgDefaultRoles.mockResolvedValue({created: 3});

        const {result} = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        await waitFor(() => {
            expect(mockEnsureOrgDefaultRoles).toHaveBeenCalledWith(orgId, 'user-1');
        });
        expect(mockEnsurePermissions).toHaveBeenCalledTimes(1);
        expect(result.current.orgId).toBe(orgId);
    });

    test.each([
        ['hostess'],
        ['staff'],
    ] as const)(`does not seed when the profile role is %s but still exposes the org`, async (role) => {
        mockAuthenticatedState({uid: 'user-1'});
        mockProfile({organizationId: 'org-1', role});

        const {result} = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        await settle();

        expect(mockEnsurePermissions).not.toHaveBeenCalled();
        expect(mockEnsureOrgDefaultRoles).not.toHaveBeenCalled();
        // Org identity resolves from the profile even when seeding is gated off.
        expect(result.current.orgId).toBe('org-1');
        expect(result.current.seedError).toBeNull();
    });

    test('does not seed when the profile doc is absent (null) but falls back to the uid org', async () => {
        mockAuthenticatedState({uid: 'user-1'});
        mockProfile(null);

        const {result} = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});
        await settle();

        expect(mockEnsurePermissions).not.toHaveBeenCalled();
        expect(mockEnsureOrgDefaultRoles).not.toHaveBeenCalled();
        // Legacy single-owner bootstrap: orgId = uid when the profile is gone.
        expect(result.current.orgId).toBe('user-1');
    });

    test('orgId resolves null when the uid fallback has no uid to use', () => {
        // Logged out with a (hypothetically) resolved-null profile → the uid
        // fallback has no uid, so orgId must be null.
        mockProfile(null);

        const {result} = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        expect(result.current.orgId).toBeNull();
        expect(mockEnsurePermissions).not.toHaveBeenCalled();
    });

    test('waits (orgId null, no seed) while the profile query is pending', async () => {
        mockAuthenticatedState({uid: 'user-1'});
        mockProfile(undefined);

        const {result} = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});
        await settle();

        expect(result.current.orgId).toBeNull();
        expect(mockEnsurePermissions).not.toHaveBeenCalled();
        expect(mockEnsureOrgDefaultRoles).not.toHaveBeenCalled();
    });

    // The rules refuse it then. An owner who comes late would be left without the roles for the team.
    test('waits while the organization is locked, and seeds once it is open', async () => {
        mockAuthenticatedState({uid: 'user-1'});
        mockProfile({organizationId: 'org-1', role: 'venue_owner'});
        mockUseOrganizationLock.mockReturnValue('ended');
        const {rerender} = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        await settle();
        expect(mockEnsurePermissions).not.toHaveBeenCalled();
        mockUseOrganizationLock.mockReturnValue(null);
        rerender();

        await waitFor(() => expect(mockEnsureOrgDefaultRoles).toHaveBeenCalledWith('org-1', 'user-1'));
    });

    test('does not seed before auth is initialized', async () => {
        mockUseAppSelector.mockImplementation((selector: string) => {
            if (selector === 'auth-initialized') return false;
            if (selector === 'is-authenticated') return true;
            return {uid: 'user-1'};
        });
        mockProfile({organizationId: 'org-1', role: 'venue_owner'});

        renderHook(() => useRoleSeed(), {wrapper: createWrapper()});
        await settle();

        expect(mockEnsurePermissions).not.toHaveBeenCalled();
        expect(mockEnsureOrgDefaultRoles).not.toHaveBeenCalled();
    });

    test('does not seed when the user is not authenticated', async () => {
        mockUseAppSelector.mockImplementation((selector: string) => {
            if (selector === 'auth-initialized') return true;
            if (selector === 'is-authenticated') return false;
            return {uid: 'user-1'};
        });
        mockProfile({organizationId: 'org-1', role: 'venue_owner'});

        renderHook(() => useRoleSeed(), {wrapper: createWrapper()});
        await settle();

        expect(mockEnsurePermissions).not.toHaveBeenCalled();
    });

    test('does not seed when there is no user', async () => {
        mockProfile({organizationId: 'org-1', role: 'venue_owner'});

        renderHook(() => useRoleSeed(), {wrapper: createWrapper()});
        await settle();

        expect(mockEnsurePermissions).not.toHaveBeenCalled();
    });

    test('reports the error message when seeding fails', async () => {
        mockAuthenticatedState({uid: 'user-1'});
        mockProfile({organizationId: 'org-1', role: 'venue_owner'});
        mockEnsurePermissions.mockRejectedValue(new Error('seed boom'));

        const {result} = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        await waitFor(() => {
            expect(result.current.seedError).toBe('seed boom');
        });
        expect(result.current.isSeeding).toBe(false);
        expect(result.current.orgId).toBe('org-1');
    });

    test('does not start a second seed while one is already in flight', async () => {
        mockAuthenticatedState({uid: 'user-1'});
        mockProfile({organizationId: 'org-1', role: 'venue_owner'});
        let resolvePermissions: (value: {created: number}) => void = () => undefined;
        mockEnsurePermissions.mockReturnValue(
            new Promise<{created: number}>((resolve) => {
                resolvePermissions = resolve;
            })
        );
        mockEnsureOrgDefaultRoles.mockResolvedValue({created: 3});

        const {result, rerender} = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        await waitFor(() => {
            expect(result.current.isSeeding).toBe(true);
        });

        // Profile identity churn while pending → effect re-fires → inFlightRef
        // guard must suppress a duplicate seed.
        mockProfile({organizationId: 'org-1', role: 'venue_owner', firstName: 'Changed'});
        rerender();
        await act(async () => {});

        expect(mockEnsurePermissions).toHaveBeenCalledTimes(1);

        await act(async () => {
            resolvePermissions({created: 15});
        });

        await waitFor(() => {
            expect(result.current.isSeeding).toBe(false);
        });
    });

    test('runs the seed only once per user (uid-keyed), despite render churn', async () => {
        mockAuthenticatedState({uid: 'user-1'});
        mockProfile({organizationId: 'org-1', role: 'venue_owner'});
        mockEnsurePermissions.mockResolvedValue({created: 15});
        mockEnsureOrgDefaultRoles.mockResolvedValue({created: 3});

        const {rerender} = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        await waitFor(() => {
            expect(mockEnsurePermissions).toHaveBeenCalledTimes(1);
        });

        // Same uid, different object identity → effect re-runs → uid-keyed
        // one-shot guard skips.
        mockAuthenticatedState({uid: 'user-1', email: 'a@b.c'});
        rerender();
        await act(async () => {});

        expect(mockEnsurePermissions).toHaveBeenCalledTimes(1);
        expect(mockEnsureOrgDefaultRoles).toHaveBeenCalledTimes(1);
    });

    test('re-seeds when the uid switches mid-session (new org)', async () => {
        mockAuthenticatedState({uid: 'user-1'});
        mockProfile({organizationId: 'org-1', role: 'venue_owner'});
        mockEnsurePermissions.mockResolvedValue({created: 15});
        mockEnsureOrgDefaultRoles.mockResolvedValue({created: 3});

        const {rerender} = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        await waitFor(() => {
            expect(mockEnsureOrgDefaultRoles).toHaveBeenCalledWith('org-1', 'user-1');
        });

        // Second login, different org → seeds again with the new org.
        mockAuthenticatedState({uid: 'user-2'});
        mockProfile({organizationId: 'org-2', role: 'venue_owner'});
        rerender();

        await waitFor(() => {
            expect(mockEnsureOrgDefaultRoles).toHaveBeenCalledWith('org-2', 'user-2');
        });
        expect(mockEnsurePermissions).toHaveBeenCalledTimes(2);
        expect(mockEnsureOrgDefaultRoles).toHaveBeenCalledTimes(2);
    });

    test('reports isSeeding while the seed mutation is pending', async () => {
        mockAuthenticatedState();
        mockProfile({organizationId: 'org-1', role: 'venue_owner'});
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
        mockProfile({organizationId: 'org-1', role: 'venue_owner'});
        mockEnsurePermissions.mockRejectedValue(new Error('seed boom'));

        // First mount fails — attemptedForUidRef must NOT be set.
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
            expect(mockEnsureOrgDefaultRoles).toHaveBeenCalledWith('org-1', 'user-1');
        });
        await waitFor(() => {
            expect(second.result.current.seedError).toBeNull();
        });
    });

    test('invalidates the role and permission query keys on success', async () => {
        mockAuthenticatedState();
        mockProfile({organizationId: 'org-1', role: 'venue_owner'});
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
                id: 'org-1:manager',
                name: 'Manager',
                description: 'x',
                kind: 'manager' as const,
                permissions: {reservations: 7},
                capabilities: {'dashboard.view': true},
                organizationId: 'org-1',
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

    test('exposes isSeeding, seedError and orgId on the result', async () => {
        mockAuthenticatedState({uid: 'user-1'});
        mockProfile({organizationId: 'org-1', role: 'venue_owner'});
        mockEnsurePermissions.mockResolvedValue({created: 15});
        mockEnsureOrgDefaultRoles.mockResolvedValue({created: 3});

        const {result} = renderHook(() => useRoleSeed(), {wrapper: createWrapper()});

        await waitFor(() => {
            expect(result.current.isSeeding).toBe(false);
        });

        expect(result.current).toEqual({
            isSeeding: false,
            seedError: null,
            orgId: 'org-1',
        });
    });
});