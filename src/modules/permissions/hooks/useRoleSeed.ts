import {useEffect, useRef, useState} from 'react';
import {useMutation, useQueryClient} from '@tanstack/react-query';

import {useAppSelector} from '@redux/hooks';
import {
    selectAuthInitialized,
    selectIsAuthenticated,
    selectUser,
} from '@redux/authentication/authenticationSelectors';
import {roleKeys, permissionKeys} from '@/hooks/queryKeys';
import {useOrganizationLock} from '@/hooks/useOrganizationLock';
import {useUser} from '@/hooks/users.hooks';
import {FirestoreServiceError} from '@/services/errors';
import * as rolesService from '@/services/roles';
import * as permissionsService from '@/services/permissions';
import {DEFAULT_PERMISSIONS_CATALOG} from '@/modules/permissions/constants/roleCatalog';
import type {UseRoleSeedResult} from '@/modules/permissions/types';
import type {UserRole} from '@/types/firestore';
import {toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';

/**
 * Roles whose holders may trigger org-default-role seeding.
 *
 * Admin gate: venue_owner / manager own their organization's role docs
 * (Firestore rules allow seed creates for these), super_admin operates
 * globally. hostess / staff hold no role-doc create rights, so seeding is
 * skipped for them entirely (their org's defaults were seeded by the admin
 * who created them).
 */
const SEEDABLE_ROLES: readonly UserRole[] = ['venue_owner', 'manager', 'super_admin'];

/**
 * Seeds the global permission catalog and THIS user's organization-scoped
 * default roles (Manager / Hostess / Staff) on first authenticated render.
 *
 * App-wide bootstrap (RoleSeedBootstrap) + the Roles & Permissions page both
 * mount this hook; the admin-role gate + uid-keyed one-shot keep it
 * idempotent across both.
 *
 * Role defaults are per-organization: `ensureOrgDefaultRoles(orgId)` creates
 * independent `roles/<orgId>:<kind>` documents, so one organization's Manager
 * can never affect another organization's. Org identity comes from the
 * Firestore profile's `AppUser.organizationId` (the real org record); the
 * uid fallback is used ONLY when the profile document is confirmed absent
 * (`data === null`) — the legacy single-owner bootstrap org
 * (`organizationId == uid`). While the profile query is pending the hook
 * waits (never seeds against `undefined`).
 *
 * `attemptedForUidRef` (uid-keyed, not boolean) flips ONLY after a successful
 * seed — if seeding fails the hook retries on the next mount (page revisit)
 * instead of leaving a permanent dead-end, and a mid-session user switch
 * (logout → different org login) re-seeds the new org. `inFlightRef` guards
 * against duplicate seed mutations while one is already running. Both service
 * ensure-functions are create-if-absent, so re-runs never overwrite seeds.
 */
export function useRoleSeed(): UseRoleSeedResult {
    const authInitialized = useAppSelector(selectAuthInitialized);
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    const user = useAppSelector(selectUser);
    const attemptedForUidRef = useRef<string | null>(null);
    const inFlightRef = useRef(false);
    const queryClient = useQueryClient();

    const [seedError, setSeedError] = useState<ShownError | null>(null);

    const {data: profile} = useUser(user?.uid);
    // The rules refuse every new role while the organization is locked, also before a late first login has started the trial.
    const isLocked = useOrganizationLock() !== null;

    // Organization identity resolution:
    //   profile === undefined → query pending → wait (null, never uid fallback)
    //   profile truthy        → real org from the profile document
    //   profile === null      → doc confirmed absent → legacy uid bootstrap org
    const orgId = profile === undefined
        ? null
        : (profile ? profile.organizationId : (user?.uid ?? null));

    const seedMutation = useMutation<void, FirestoreServiceError, {orgId: string; uid: string}>({
        mutationFn: async ({orgId: resolvedOrgId, uid}) => {
            await permissionsService.ensurePermissions(DEFAULT_PERMISSIONS_CATALOG, uid);
            await rolesService.ensureOrgDefaultRoles(resolvedOrgId, uid);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: roleKeys.all});
            queryClient.invalidateQueries({queryKey: permissionKeys.all});
        },
    });

    // Mutation objects get a fresh identity on every render — keep a stable
    // ref so the effect below never re-fires from identity churn.
    const seedMutationRef = useRef(seedMutation);
    seedMutationRef.current = seedMutation;

    useEffect(() => {
        if (!authInitialized || !isAuthenticated || !user?.uid || !orgId || isLocked) {
            return;
        }

        // Seed only for roles that hold role-doc create rights; wait (no
        // seed) while the profile query is pending, and never seed a
        // doc-absent profile (its org default seeding is the owner's job).
        if (!profile || !SEEDABLE_ROLES.includes(profile.role)) {
            return;
        }

        // uid-keyed one-shot: skip when THIS user already seeded successfully;
        // a different uid (mid-session switch) re-seeds its own org.
        if (attemptedForUidRef.current === user.uid || inFlightRef.current) {
            return;
        }

        inFlightRef.current = true;
        seedMutationRef.current.mutate({orgId, uid: user.uid}, {
            onSuccess: () => {
                attemptedForUidRef.current = user.uid;
                inFlightRef.current = false;
                setSeedError(null);
            },
            onError: (error) => {
                // attemptedForUidRef intentionally NOT set → retry on next mount.
                inFlightRef.current = false;
                setSeedError(toShownError(error, 'create-role'));
            },
        });
    }, [authInitialized, isAuthenticated, user, profile, orgId, isLocked]);

    return {
        isSeeding: seedMutation.isPending,
        seedError,
        orgId,
    };
}
