import {useCallback, useMemo} from 'react';
import {useQuery} from '@tanstack/react-query';
import type {UseQueryResult} from '@tanstack/react-query';

import * as permissionService from '@/services/permissions';
import {FirestoreServiceError} from '@/services/errors';
import {permissionKeys} from '@/hooks/queryKeys';
import {useRole} from '@/hooks/roles.hooks';
import {useUser} from '@/hooks/users.hooks';
import {hasCapability as hasCapabilityFlag, hasPermission} from '@/utils/permission';
import {isAccountOff, isMainOwner as isMainOwnerOf} from '@/utils/roleUtils';
import {selectAuthInitialized, selectIsAuthenticated, selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import type {CapabilityKey, CrudResourceKey, Permission, Role, UserRole} from '@/types/firestore';
import type {PermissionActionValue} from '@/utils/permission';

/**
 * Fetches the global permission catalog, sorted by id.
 */
export function usePermissions(): UseQueryResult<Permission[], FirestoreServiceError> {
    return useQuery<Permission[], FirestoreServiceError>({
        queryKey: permissionKeys.all,
        queryFn: () => permissionService.getPermissions(),
    });
}

/**
 * Fetches a single permission by ID.
 *
 * Returns `null` when the document does not exist.
 * Disabled when `permissionId` is `undefined` or `null`.
 */
export function usePermission(permissionId: string | undefined | null): UseQueryResult<Permission | null, FirestoreServiceError> {
    return useQuery<Permission | null, FirestoreServiceError>({
        queryKey: permissionKeys.detail(permissionId!),
        queryFn: () => permissionService.getPermission(permissionId!),
        enabled: !!permissionId,
    });
}

// ── Effective-permission gate ──

/**
 * Public contract of `usePermissionGate`.
 *
 * `can` and `hasCapability` keep a stable identity for as long as the
 * resolved role is unchanged, so they can be used directly in `useMemo` /
 * `useCallback` dependency arrays without causing extra renders.
 */
export interface PermissionGate {
    /**
     * True once the gate can produce a trustworthy answer: auth is
     * initialized, a user is authenticated, the profile document has settled,
     * and — for non-bypass users carrying a `roleId` — the role document has
     * settled too.
     *
     * "Settled" covers every terminal outcome, including a FAILED read: a
     * profile/role query that errors is settled too, so `isReady` cannot be
     * held at `false` forever by a permanent failure (which used to leave the
     * app spinning on a gate that could never resolve).
     *
     * Callers MUST render a loading state while this is false: evaluating
     * `can` earlier would flash a "no access" answer at users who do have
     * access.
     */
    isReady: boolean;
    /**
     * True when a settled read FAILED — a denied / missing profile document or
     * an unreadable role document.
     *
     * This is a distinct, recoverable condition: the answer is "no permission"
     * (fail-closed) but the reason is a transport/permission failure rather
     * than a genuine denial, so callers should offer a retry instead of
     * declaring the visitor unauthorized. It is always `false` once
     * `isReady` is `false` (nothing has settled yet).
     */
    isError: boolean;
    /** What went wrong then. */
    error?: FirestoreServiceError | null;
    /**
     * Re-runs the failed profile/role read(s). Stable identity, so it is safe
     * in a `useCallback` dependency array or directly as an `onRetry` handler.
     *
     * Only the reads that can actually resolve are retried: the role query is
     * skipped for a bypass user or a profile with no `roleId` (a refetch would
     * call the service with `null`).
     */
    retry: () => void;
    /**
     * True for the organization-administrator levels (`super_admin`,
     * `venue_owner`), which bypass role resolution entirely. When true,
     * `can` and `hasCapability` always return true.
     */
    isBypass: boolean;
    /** True only for the owner who registered the organization. A second owner passes `isBypass`, but not this. */
    isMainOwner: boolean;
    /**
     * The caller's coarse `users.role` level, or `null` while the profile is
     * absent/unreadable.
     *
     * Exposed so a guard can express an authorization level the bitmask
     * cannot: the rules authorize role-document writes by this enum
     * (`roleIn(['venue_owner','manager'])`), not by a capability flag, so the
     * app must be able to narrow a route to those levels or it will show a
     * role-admin surface the rules will refuse.
     */
    userRole: UserRole | null;
    /** Bitmask check against the resolved role (`true` on bypass). */
    can: (resource: CrudResourceKey, action: PermissionActionValue) => boolean;
    /** Capability-flag check against the resolved role (`true` on bypass). */
    hasCapability: (key: CapabilityKey) => boolean;
}

/**
 * Levels stored on `users.role` that are organization administrators rather
 * than organization-team members. They are NOT represented by a `roles`
 * document, so their role read is skipped (it could never resolve anyway).
 */
const BYPASS_ROLES: readonly UserRole[] = ['super_admin', 'venue_owner'];

/**
 * Resolves the signed-in user's effective permissions.
 *
 * Resolution chain: `selectUser` (uid) → `useUser(uid)` (profile) →
 * `useRole(profile.roleId)` (role document).
 *
 * Nothing here enters Redux: the role document is server state and lives in
 * the TanStack Query cache under `['roles', roleId]` (see `useRole`). No new
 * query key and no new service is introduced — this hook is pure composition
 * over the existing reads.
 *
 * Fail-closed by construction: an unresolved role, an absent role document, a
 * denied read (dangling / cross-organization `roleId`) and a query error all
 * resolve to "no permission".
 *
 * Every read has a terminal state, including failure: a read that ERRORED is
 * settled (`isReady === true`) and flagged (`isError === true`) so a caller can
 * render a retryable error instead of an endless spinner.
 */
export function usePermissionGate(): PermissionGate {
    const uid = useAppSelector(selectUser)?.uid;
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    const authInitialized = useAppSelector(selectAuthInitialized);

    // Profile read. `data === undefined` means "in flight" (a disabled query
    // included), `null` means "confirmed absent" — the same settle sentinel
    // `DashboardGuard` uses. `isPending` is deliberately NOT used: it stays
    // true forever on a disabled query and would deadlock `isReady`.
    const profileQuery = useUser(uid);
    const {refetch: refetchProfile} = profileQuery;
    const profile = profileQuery.data;

    const isOff = isAccountOff(profile);
    const isBypass = !isOff && profile?.role !== undefined && BYPASS_ROLES.includes(profile.role);
    const isMainOwner = isBypass && isMainOwnerOf(profile);
    const userRole: UserRole | null = profile?.role ?? null;

    // Role read — skipped for bypass users (their role is not a document) and
    // disabled when the profile carries no `roleId` or the account is switched off.
    const roleId = isBypass || isOff ? null : profile?.roleId;
    const roleQuery = useRole(roleId);
    const {refetch: refetchRole} = roleQuery;
    const role: Role | null | undefined = isOff ? null : roleQuery.data;

    // A bypass user has no role document to wait for, and a profile with no
    // `roleId` will never produce one — both settle immediately.
    const roleSettled = !roleId || roleQuery.isSuccess || roleQuery.isError;

    // The profile read settles on EVERY terminal outcome, failure included. A
    // failed read leaves `data` at `undefined` forever, so keying readiness on
    // `profile !== undefined` alone would hang `isReady` — and with it every
    // `PermissionGuard` spinner — for the whole session on a single denied /
    // missing profile read. `isSuccess` covers the "confirmed absent" (`null`)
    // case, `isError` the failure case.
    const profileSettled = profile !== undefined || profileQuery.isSuccess || profileQuery.isError;

    const isReady = authInitialized
        && isAuthenticated
        && profileSettled
        && roleSettled;

    // A denied/missing profile or an unreadable role document is a failed read,
    // not a genuine denial — the answer is still "no permission" (fail-closed),
    // but the caller can offer a retry instead of declaring the visitor
    // unauthorized. A confirmed-absent profile (`null`) is NOT an error: it is
    // a settled answer of "no role".
    const isError = isReady && (profileQuery.isError || roleQuery.isError);

    const error = profileQuery.error ?? roleQuery.error;

    const retry = useCallback(() => {
        void refetchProfile();

        // A disabled query would refetch with a null id, so only retry the role
        // read when there is one to read.
        if (roleId) {
            void refetchRole();
        }
    }, [refetchProfile, refetchRole, roleId]);

    const can = useCallback(
        (resource: CrudResourceKey, action: PermissionActionValue): boolean => {
            if (isBypass) {
                return true;
            }

            // Fail closed: covers "in flight", "confirmed absent" (null), and
            // a rules-denied read (error → no data).
            if (!role) {
                return false;
            }

            return hasPermission(role.permissions?.[resource] ?? 0, action);
        },
        [isBypass, role]
    );

    const hasCapability = useCallback(
        (key: CapabilityKey): boolean => {
            if (isBypass) {
                return true;
            }

            if (!role) {
                return false;
            }

            return hasCapabilityFlag(role.capabilities, key);
        },
        [isBypass, role]
    );

    return useMemo<PermissionGate>(
        () => ({isReady, isError, error, retry, isBypass, isMainOwner, userRole, can, hasCapability}),
        [isReady, isError, error, retry, isBypass, isMainOwner, userRole, can, hasCapability]
    );
}
