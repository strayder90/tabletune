import {useEffect, useRef, useState} from 'react';
import {useMutation, useQueryClient} from '@tanstack/react-query';

import {useAppSelector} from '@redux/hooks';
import {
    selectAuthInitialized,
    selectIsAuthenticated,
    selectUser,
} from '@redux/authentication/authenticationSelectors';
import {roleKeys, permissionKeys} from '@/hooks/queryKeys';
import {FirestoreServiceError} from '@/services/errors';
import * as rolesService from '@/services/roles';
import * as permissionsService from '@/services/permissions';
import {getErrorMessage} from '@/modules/app/utils/errorMessages';
import {DEFAULT_PERMISSIONS_CATALOG, SYSTEM_ROLE_CATALOG} from '@/modules/permissions/constants/roleCatalog';
import type {UseRoleSeedResult} from '@/modules/permissions/types';

/**
 * Seeds the global permission catalog and the system role catalog on first
 * authenticated render.
 *
 * `attemptedRef` flips ONLY after a successful seed — if seeding fails the
 * hook retries on the next mount (page revisit) instead of leaving a
 * permanent dead-end. `inFlightRef` guards against duplicate seed mutations
 * while one is already running. Both service ensure-functions are
 * create-if-absent, so re-runs never overwrite seeds.
 */
export function useRoleSeed(): UseRoleSeedResult {
    const authInitialized = useAppSelector(selectAuthInitialized);
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    const user = useAppSelector(selectUser);
    const attemptedRef = useRef(false);
    const inFlightRef = useRef(false);
    const queryClient = useQueryClient();

    const [seedError, setSeedError] = useState<string | null>(null);

    const seedMutation = useMutation<void, FirestoreServiceError, string>({
        mutationFn: async (uid: string) => {
            await permissionsService.ensurePermissions(DEFAULT_PERMISSIONS_CATALOG, uid);
            await rolesService.ensureSystemRoles(SYSTEM_ROLE_CATALOG, uid);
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
        if (!authInitialized || !isAuthenticated || !user?.uid || attemptedRef.current || inFlightRef.current) {
            return;
        }

        inFlightRef.current = true;
        seedMutationRef.current.mutate(user.uid, {
            onSuccess: () => {
                attemptedRef.current = true;
                inFlightRef.current = false;
                setSeedError(null);
            },
            onError: (error) => {
                inFlightRef.current = false;
                setSeedError(getErrorMessage(error));
            },
        });
    }, [authInitialized, isAuthenticated, user]);

    return {
        isSeeding: seedMutation.isPending,
        seedError,
    };
}
