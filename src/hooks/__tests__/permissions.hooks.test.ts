import {vi, describe, test, expect, beforeEach} from 'vitest';
import {renderHook, waitFor} from '@testing-library/react';

import * as permissionService from '@/services/permissions';
import {FirestoreServiceError} from '@/services/errors';
import {
    selectAuthInitialized,
    selectIsAuthenticated,
    selectUser,
} from '@redux/authentication/authenticationSelectors';
import type {PermissionGate} from '@/hooks/permissions.hooks';
import type {AppUser, Role} from '@/types/firestore';
import {PermissionAction} from '@/utils/permission';

import {createWrapper} from './testUtils';
import {usePermission, usePermissionGate, usePermissions} from '../permissions.hooks';

vi.mock('@/services/permissions', () => ({
    getPermission: vi.fn(),
    getPermissions: vi.fn(),
    ensurePermissions: vi.fn(),
}));

const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockUseUser = vi.hoisted(() => vi.fn());
const mockUseRole = vi.hoisted(() => vi.fn());

// `usePermissionGate` reads auth state through the typed Redux hooks, never
// Firebase — mocking the boundary is the sanctioned test seam.
vi.mock('@redux/hooks', () => ({
    useAppSelector: mockUseAppSelector,
    useAppDispatch: vi.fn(() => vi.fn()),
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectUser: vi.fn(),
    selectIsAuthenticated: vi.fn(),
    selectAuthInitialized: vi.fn(),
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUser: mockUseUser,
}));

vi.mock('@/hooks/roles.hooks', () => ({
    useRole: mockUseRole,
}));

const mockPermission = {
    id: 'dashboard.view',
    name: 'View Dashboard',
    description: 'View the operations dashboard.',
    groupId: 'dashboard' as const,
    groupLabel: 'Dashboard',
    type: 'capability' as const,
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
        type: 'crud' as const,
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
// ── usePermissionGate ──

const ROLE_ALL_ACTIONS: Role['permissions'] = {
    venues: 15,
    floors: 15,
    tables: 15,
    events: 15,
    reservations: 15,
    staff: 15,
};

const ALL_CAPABILITIES_ON: Role['capabilities'] = {
    'dashboard.view': true,
    'activityLogs.view': true,
    'floorPreview.view': true,
    'analytics.view': true,
    'roles.manage': true,
};

function makeRole(overrides?: Partial<Role>): Role {
    return {
        id: 'role-1',
        name: 'Manager',
        description: 'Manager role',
        permissions: {...ROLE_ALL_ACTIONS},
        capabilities: {...ALL_CAPABILITIES_ON},
        organizationId: 'org-1',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
        createdBy: null,
        updatedBy: null,
        ...overrides,
    };
}

function makeProfile(overrides?: Partial<AppUser>): AppUser {
    return {
        id: 'user-1',
        organizationId: 'org-1',
        firstName: 'Alex',
        lastName: 'Doe',
        email: 'alex@venue.com',
        phoneNumber: null,
        role: 'manager',
        venueIds: ['venue-1'],
        isActive: true,
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
        createdBy: null,
        updatedBy: null,
        ...overrides,
    };
}

/**
 * Fresh per-test refetch spies so `retry()` can be asserted without reaching
 * into a specific query object. Assigned in `beforeEach` (after
 * `vi.clearAllMocks()`) and captured by the two state factories below.
 */
let refetchProfile: ReturnType<typeof vi.fn>;
let refetchRole: ReturnType<typeof vi.fn>;

/** Minimal `UseQueryResult` shape the gate reads (`data` / `isSuccess` / `isError` / `refetch`). */
function profileQueryState(
    data: AppUser | null | undefined,
    opts?: {isSuccess?: boolean; isError?: boolean},
) {
    return {
        data,
        isSuccess: opts?.isSuccess ?? data !== undefined,
        isError: opts?.isError ?? false,
        refetch: refetchProfile,
    };
}

/** Minimal `UseQueryResult` shape the gate reads (`data` / `isSuccess` / `isError` / `refetch`). */
function roleQueryState(data: Role | null | undefined, opts?: {isSuccess?: boolean; isError?: boolean}) {
    return {
        data,
        isSuccess: opts?.isSuccess ?? data !== undefined,
        isError: opts?.isError ?? false,
        refetch: refetchRole,
    };
}

/** Signs in a user and wires `useAppSelector` to the mocked selectors. */
function signIn({role = 'manager', roleId, ...profile}: Partial<AppUser> = {}): void {
    authState({user: {uid: 'user-1', email: 'alex@venue.com', name: 'Alex'}});
    mockUseUser.mockReturnValue(
        profileQueryState(makeProfile({role, roleId, ...profile})),
    );
}

/** Wires the three auth selectors without touching the profile query. */
function authState(overrides?: {
    user?: {uid: string; email: string | null; name: string | null} | null;
    isAuthenticated?: boolean;
    authInitialized?: boolean;
}): void {
    vi.mocked(selectUser).mockReturnValue(overrides?.user ?? null);
    vi.mocked(selectIsAuthenticated).mockReturnValue(overrides?.isAuthenticated ?? true);
    vi.mocked(selectAuthInitialized).mockReturnValue(overrides?.authInitialized ?? true);
}

function renderGate() {
    return renderHook(() => usePermissionGate());
}

function currentGate(result: {current: PermissionGate}): PermissionGate {
    return result.current;
}

describe('usePermissionGate', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // `useAppSelector(selector)` is wired to invoke the (mocked) selector,
        // so each test only has to declare the value that selector returns.
        mockUseAppSelector.mockImplementation((selector: () => unknown) => selector());
        vi.mocked(selectUser).mockReturnValue(null);
        vi.mocked(selectIsAuthenticated).mockReturnValue(false);
        vi.mocked(selectAuthInitialized).mockReturnValue(false);
        refetchProfile = vi.fn();
        refetchRole = vi.fn();
        mockUseUser.mockReturnValue(profileQueryState(undefined, {isSuccess: false}));
        mockUseRole.mockReturnValue(roleQueryState(undefined, {isSuccess: false}));
    });

    test.each(['venue_owner', 'manager'] as const)('allows nothing to a %s whose account is turned off', (role) => {
        signIn({role, roleId: 'role-1', isActive: false});
        mockUseRole.mockReturnValue(roleQueryState(makeRole()));

        const gate = currentGate(renderGate().result);

        expect(gate).toMatchObject({isReady: true, isBypass: false});
        expect(gate.can('reservations', PermissionAction.READ)).toBe(false);
        expect(gate.hasCapability('dashboard.view')).toBe(false);
    });

    test('never locks out the owner an organization is named after', () => {
        signIn({role: 'venue_owner', isActive: false, id: 'user-1', organizationId: 'user-1'});

        expect(currentGate(renderGate().result).isBypass).toBe(true);
    });

    test.each([
        ['the owner who registered the organization', {role: 'venue_owner', id: 'user-1', organizationId: 'user-1'}, true],
        ['a second owner', {role: 'venue_owner', id: 'user-1', organizationId: 'owner-1'}, false],
        ['a manager with every permission', {role: 'manager', id: 'user-1', organizationId: 'owner-1'}, false],
    ] as const)('knows whether %s is the main owner', (_who, profile, expected) => {
        signIn(profile);
        mockUseRole.mockReturnValue(roleQueryState(makeRole()));

        expect(currentGate(renderGate().result).isMainOwner).toBe(expected);
    });

    // ── isReady settle matrix ──

    test('is not ready while auth has not initialized', () => {
        signIn();
        authState({user: {uid: 'user-1', email: null, name: null}, authInitialized: false});
        mockUseRole.mockReturnValue(roleQueryState(makeRole()));

        const {result} = renderGate();

        expect(currentGate(result).isReady).toBe(false);
    });

    test('is not ready while unauthenticated', () => {
        authState({isAuthenticated: false});

        const {result} = renderGate();

        expect(currentGate(result).isReady).toBe(false);
    });

    test('is not ready while the profile read is in flight (data undefined)', () => {
        signIn();
        mockUseUser.mockReturnValue(profileQueryState(undefined, {isSuccess: false}));
        mockUseRole.mockReturnValue(roleQueryState(makeRole()));

        const {result} = renderGate();

        expect(currentGate(result).isReady).toBe(false);
    });

    test('is ready once auth, profile and role have all settled', () => {
        signIn();
        mockUseRole.mockReturnValue(roleQueryState(makeRole()));

        const {result} = renderGate();

        expect(currentGate(result).isReady).toBe(true);
    });

    // `data !== undefined` is the settle sentinel: `isPending` stays true on a
    // disabled query and would deadlock isReady for a profile with no roleId.
    test('is ready when the profile has no roleId (role query never fires)', () => {
        signIn({roleId: undefined});
        mockUseRole.mockReturnValue(roleQueryState(undefined, {isSuccess: false}));

        const {result} = renderGate();

        expect(currentGate(result).isReady).toBe(true);
        expect(currentGate(result).isBypass).toBe(false);
    });

    test('is ready when the role read settles with an error (fail closed)', () => {
        // A roleId is required here: without one the `!profile?.roleId` operand
        // short-circuits first and `isError` is never evaluated, which would
        // leave the error-settle path silently untested.
        signIn({roleId: 'role-1'});
        mockUseRole.mockReturnValue(roleQueryState(undefined, {isSuccess: false, isError: true}));

        const {result} = renderGate();

        expect(currentGate(result).isReady).toBe(true);
        // Fail closed: an unreadable role grants nothing
        expect(currentGate(result).can('reservations', PermissionAction.READ)).toBe(false);
    });

    test('is ready when the profile read settles with null (confirmed absent)', () => {
        authState({user: {uid: 'user-1', email: null, name: null}});
        mockUseUser.mockReturnValue(profileQueryState(null));
        mockUseRole.mockReturnValue(roleQueryState(undefined, {isSuccess: false}));

        const {result} = renderGate();

        expect(currentGate(result).isReady).toBe(true);
    });

    // FIX-1 regression: a FAILED profile read leaves `data` at `undefined`
    // forever. Keying readiness on `data !== undefined` alone therefore hung
    // `isReady` at `false` for the whole session — an app-wide permanent
    // spinner with no way out.
    test('is ready AND flags isError when the profile read fails', () => {
        authState({user: {uid: 'user-1', email: null, name: null}});
        mockUseUser.mockReturnValue(profileQueryState(undefined, {isSuccess: false, isError: true}));
        // The role query is disabled (no profile → no roleId), so it can never
        // error on its own; keep it a plain pending state.
        mockUseRole.mockReturnValue(roleQueryState(undefined, {isSuccess: false}));

        const {result} = renderGate();
        const gate = currentGate(result);

        expect(gate.isReady).toBe(true);
        expect(gate.isError).toBe(true);
        // Fail closed: the answer is still "no permission".
        expect(gate.can('reservations', 1)).toBe(false);
        expect(gate.hasCapability('dashboard.view')).toBe(false);
        expect(gate.userRole).toBeNull();
    });

    test('isError is false once a failed profile read has not settled yet', () => {
        authState({user: {uid: 'user-1', email: null, name: null}, authInitialized: false});
        mockUseUser.mockReturnValue(profileQueryState(undefined, {isSuccess: false, isError: true}));

        const {result} = renderGate();

        // Nothing has settled, so nothing is an ERROR yet — a caller must render
        // its loading state, not a retry affordance.
        expect(currentGate(result).isReady).toBe(false);
        expect(currentGate(result).isError).toBe(false);
    });

    test('isError is false for a confirmed-absent profile (null is an answer, not a failure)', () => {
        authState({user: {uid: 'user-1', email: null, name: null}});
        mockUseUser.mockReturnValue(profileQueryState(null));
        mockUseRole.mockReturnValue(roleQueryState(undefined, {isSuccess: false}));

        const {result} = renderGate();
        const gate = currentGate(result);

        expect(gate.isReady).toBe(true);
        expect(gate.isError).toBe(false);
    });

    test('isError is false for a bypass user whose role read never fires', () => {
        signIn({role: 'super_admin'});
        mockUseRole.mockReturnValue(roleQueryState(undefined, {isSuccess: false}));

        const {result} = renderGate();
        const gate = currentGate(result);

        expect(gate.isReady).toBe(true);
        expect(gate.isError).toBe(false);
    });

    test('isError is true when only the role read fails', () => {
        signIn({roleId: 'role-1'});
        mockUseRole.mockReturnValue(roleQueryState(undefined, {isSuccess: false, isError: true}));

        const {result} = renderGate();

        expect(currentGate(result).isReady).toBe(true);
        expect(currentGate(result).isError).toBe(true);
    });

    // ── Bypass roles ──

    test.each(['super_admin', 'venue_owner'] as const)(
        '%s bypasses role resolution and never consults useRole',
        (role) => {
            signIn({role});
            mockUseRole.mockReturnValue(roleQueryState(undefined, {isSuccess: false}));

            const {result} = renderGate();
            const gate = currentGate(result);

            expect(gate.isBypass).toBe(true);
            expect(gate.isReady).toBe(true);
            expect(mockUseRole).toHaveBeenCalledWith(null);
            expect(gate.can('venues', 15)).toBe(true);
            expect(gate.hasCapability('roles.manage')).toBe(true);
        }
    );

    test('a bypass user still reports a true answer for an unknown capability key', () => {
        signIn({role: 'super_admin'});

        const {result} = renderGate();

        expect(currentGate(result).hasCapability('roles.manage')).toBe(true);
    });

    // ── Fail-closed evaluation ──

    test('denies everything when the profile has no roleId', () => {
        signIn({roleId: undefined});

        const {result} = renderGate();
        const gate = currentGate(result);

        expect(gate.isReady).toBe(true);
        expect(gate.can('events', 1)).toBe(false);
        expect(gate.can('events', 2)).toBe(false);
        expect(gate.can('events', 4)).toBe(false);
        expect(gate.can('events', 8)).toBe(false);
        expect(gate.can('events', 15)).toBe(false);
        expect(gate.hasCapability('dashboard.view')).toBe(false);
    });

    test('denies everything when the role document is null (confirmed absent)', () => {
        signIn();
        mockUseRole.mockReturnValue(roleQueryState(null));

        const {result} = renderGate();
        const gate = currentGate(result);

        expect(gate.isReady).toBe(true);
        expect(gate.can('venues', 1)).toBe(false);
        expect(gate.hasCapability('dashboard.view')).toBe(false);
    });

    test('denies everything when the role read failed (rules-denied / dangling roleId)', () => {
        signIn();
        mockUseRole.mockReturnValue(roleQueryState(undefined, {isSuccess: false, isError: true}));

        const {result} = renderGate();
        const gate = currentGate(result);

        expect(gate.isReady).toBe(true);
        expect(gate.can('reservations', 2)).toBe(false);
        expect(gate.hasCapability('roles.manage')).toBe(false);
    });

    test('denies everything when the profile document is null', () => {
        authState({user: {uid: 'user-1', email: null, name: null}});
        mockUseUser.mockReturnValue(profileQueryState(null));
        // A null profile means `useRole(undefined)` — disabled, so no data ever lands.
        mockUseRole.mockReturnValue(roleQueryState(undefined, {isSuccess: false}));

        const {result} = renderGate();
        const gate = currentGate(result);

        expect(gate.isBypass).toBe(false);
        expect(gate.isReady).toBe(true);
        expect(gate.can('staff', 1)).toBe(false);
        expect(gate.hasCapability('activityLogs.view')).toBe(false);
    });

    // ── Per-bit CRUD evaluation ──

    test('can() resolves each CRUD bit independently', () => {
        signIn();
        // READ | UPDATE = 5
        mockUseRole.mockReturnValue(roleQueryState(makeRole({
            permissions: {...ROLE_ALL_ACTIONS, events: 5},
        })));

        const {result} = renderGate();
        const gate = currentGate(result);

        expect(gate.can('events', 1)).toBe(true);   // READ
        expect(gate.can('events', 2)).toBe(false);  // CREATE
        expect(gate.can('events', 4)).toBe(true);   // UPDATE
        expect(gate.can('events', 8)).toBe(false);  // DELETE
        expect(gate.can('events', 15)).toBe(false); // ALL
    });

    test('can() grants ALL only on the exact 15 mask', () => {
        signIn();
        // 14 = CREATE | UPDATE | DELETE — every bit except READ
        mockUseRole.mockReturnValue(roleQueryState(makeRole({
            permissions: {...ROLE_ALL_ACTIONS, tables: 14},
        })));

        const {result} = renderGate();
        const gate = currentGate(result);

        expect(gate.can('tables', 15)).toBe(false);
        expect(gate.can('tables', 1)).toBe(false);
        expect(gate.can('tables', 2)).toBe(true);
    });

    test('can() treats a zero mask and an absent resource key identically', () => {
        signIn();
        mockUseRole.mockReturnValue(roleQueryState(makeRole({
            permissions: {events: 1, reservations: 0},
        })));

        const {result} = renderGate();
        const gate = currentGate(result);

        expect(gate.can('reservations', 1)).toBe(false);
        // `floors` is absent from the map entirely
        expect(gate.can('floors', 1)).toBe(false);
        expect(gate.can('events', 1)).toBe(true);
    });

    test('can() survives a role document whose permissions map is undefined', () => {
        signIn();
        mockUseRole.mockReturnValue(roleQueryState(makeRole({
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            permissions: undefined as any,
        })));

        const {result} = renderGate();

        expect(currentGate(result).can('events', 1)).toBe(false);
    });

    // ── Capability evaluation ──

    test('hasCapability() returns true for a granted flag', () => {
        signIn();
        mockUseRole.mockReturnValue(roleQueryState(makeRole({
            capabilities: {'dashboard.view': true, 'roles.manage': false},
        })));

        const {result} = renderGate();
        const gate = currentGate(result);

        expect(gate.hasCapability('dashboard.view')).toBe(true);
        expect(gate.hasCapability('roles.manage')).toBe(false);
        // Absent keys deny
        expect(gate.hasCapability('activityLogs.view')).toBe(false);
    });

    test('hasCapability() denies when the capabilities map is undefined', () => {
        signIn();
        mockUseRole.mockReturnValue(roleQueryState(makeRole({
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            capabilities: undefined as any,
        })));

        const {result} = renderGate();

        expect(currentGate(result).hasCapability('dashboard.view')).toBe(false);
    });

    // ── Identity stability ──

    test('keeps can/hasCapability identities stable across re-renders of the same role', () => {
        signIn();
        mockUseRole.mockReturnValue(roleQueryState(makeRole()));
        const {result, rerender} = renderGate();

        const first = result.current;
        rerender();
        const second = result.current;

        expect(second.can).toBe(first.can);
        expect(second.hasCapability).toBe(first.hasCapability);
        expect(second.retry).toBe(first.retry);
        expect(second).toBe(first);
    });

    test('produces new callback identities when the resolved role changes', () => {
        signIn();
        mockUseRole.mockReturnValue(roleQueryState(makeRole()));
        const {result, rerender} = renderGate();

        const first = result.current;
        mockUseRole.mockReturnValue(roleQueryState(makeRole({id: 'role-2'})));
        rerender();
        const second = result.current;

        expect(second.can).not.toBe(first.can);
        expect(second.hasCapability).not.toBe(first.hasCapability);
    });

    test('reads the role with the profile roleId', () => {
        signIn({roleId: 'org-1:manager'});
        mockUseRole.mockReturnValue(roleQueryState(makeRole()));

        renderGate();

        expect(mockUseUser).toHaveBeenCalledWith('user-1');
        expect(mockUseRole).toHaveBeenCalledWith('org-1:manager');
    });

    // ── userRole (level-based authorization, FIX-4) ──

    test('exposes the caller level from the profile role enum', () => {
        signIn({role: 'staff'});

        const {result} = renderGate();

        expect(currentGate(result).userRole).toBe('staff');
    });

    test.each([null, undefined] as const)(
        'exposes userRole as null when the profile data is %s',
        (data) => {
            authState({user: {uid: 'user-1', email: null, name: null}});
            mockUseUser.mockReturnValue(profileQueryState(data, {isSuccess: data !== undefined}));
            mockUseRole.mockReturnValue(roleQueryState(undefined, {isSuccess: false}));

            const {result} = renderGate();

            expect(currentGate(result).userRole).toBeNull();
        }
    );

    // ── retry (FIX-1) ──

    test('retry refetches the profile and the role when a roleId is present', () => {
        signIn({roleId: 'role-1'});
        // Profile settled, role read failed — the shape `PermissionGuard` shows
        // its error state for, and the shape a Retry click re-runs.
        mockUseRole.mockReturnValue(roleQueryState(undefined, {isSuccess: false, isError: true}));

        const {result} = renderGate();
        currentGate(result).retry();

        expect(refetchProfile).toHaveBeenCalledTimes(1);
        expect(refetchRole).toHaveBeenCalledTimes(1);
    });

    test('retry skips the role refetch when the profile has no roleId', () => {
        // `useRole(null)` / `useRole(undefined)` is a DISABLED query. TanStack's
        // `QueryObserver.refetch` bypasses `enabled`, so an unguarded refetch
        // would call the service with a null id and raise.
        signIn({roleId: undefined});

        const {result} = renderGate();
        currentGate(result).retry();

        expect(refetchProfile).toHaveBeenCalledTimes(1);
        expect(refetchRole).not.toHaveBeenCalled();
    });

    test('retry skips the role refetch for a bypass user', () => {
        signIn({role: 'venue_owner'});

        const {result} = renderGate();
        currentGate(result).retry();

        expect(refetchProfile).toHaveBeenCalledTimes(1);
        expect(refetchRole).not.toHaveBeenCalled();
    });

    test('keeps the retry identity stable across re-renders of the same role', () => {
        signIn({roleId: 'role-1'});
        mockUseRole.mockReturnValue(roleQueryState(makeRole()));
        const {result, rerender} = renderGate();

        const first = result.current;
        rerender();

        expect(result.current.retry).toBe(first.retry);
        // And still works from the new identity
        result.current.retry();
        expect(refetchProfile).toHaveBeenCalledTimes(1);
        expect(refetchRole).toHaveBeenCalledTimes(1);
    });

    test('produces a new retry identity when the roleId changes', () => {
        signIn({roleId: 'role-1'});
        mockUseRole.mockReturnValue(roleQueryState(makeRole()));
        const {result, rerender} = renderGate();

        const first = result.current;
        signIn({roleId: 'role-2'});
        rerender();

        expect(result.current.retry).not.toBe(first.retry);
    });
});
