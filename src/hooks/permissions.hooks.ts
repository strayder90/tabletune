import {useQuery} from '@tanstack/react-query';
import type {UseQueryResult} from '@tanstack/react-query';

import * as permissionService from '@/services/permissions';
import {FirestoreServiceError} from '@/services/errors';
import {permissionKeys} from '@/hooks/queryKeys';
import type {Permission} from '@/types/firestore';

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
