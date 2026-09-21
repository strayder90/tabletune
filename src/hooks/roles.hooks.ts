import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import type {UseMutationResult, UseQueryResult} from '@tanstack/react-query';

import * as roleService from '@/services/roles';
import {FirestoreServiceError} from '@/services/errors';
import {roleKeys} from '@/hooks/queryKeys';
import type {CreateRoleInput, Role, UpdateRoleInput} from '@/types/firestore';

/**
 * Fetches all roles belonging to the organization (every role is
 * organization-owned — no global/system roles). Disabled when `orgId` is
 * `undefined` or `null`.
 */
export function useRoles(orgId: string | undefined | null): UseQueryResult<Role[], FirestoreServiceError> {
    return useQuery<Role[], FirestoreServiceError>({
        queryKey: roleKeys.list(orgId!),
        queryFn: () => roleService.getRolesByOrganization(orgId!),
        enabled: !!orgId,
    });
}

/**
 * Fetches a single role by ID.
 *
 * Returns `null` when the document does not exist.
 * Disabled when `roleId` is `undefined` or `null`.
 */
export function useRole(roleId: string | undefined | null): UseQueryResult<Role | null, FirestoreServiceError> {
    return useQuery<Role | null, FirestoreServiceError>({
        queryKey: roleKeys.detail(roleId!),
        queryFn: () => roleService.getRole(roleId!),
        enabled: !!roleId,
    });
}

/**
 * Creates a custom role.
 *
 * Invalidates the organization role list and the full roles query on success.
 */
export function useCreateRole(): UseMutationResult<string, FirestoreServiceError, CreateRoleInput> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, CreateRoleInput>({
        mutationFn: (data: CreateRoleInput) => roleService.createRole(data),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({queryKey: roleKeys.byOrganization(variables.organizationId)});
            queryClient.invalidateQueries({queryKey: roleKeys.all});
        },
    });
}

/**
 * Updates an existing role (any organization-owned role).
 *
 * Invalidates all role queries on success.
 */
export function useUpdateRole(): UseMutationResult<void, FirestoreServiceError, {roleId: string; data: UpdateRoleInput}> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, {roleId: string; data: UpdateRoleInput}>({
        mutationFn: ({roleId, data}) => roleService.updateRole(roleId, data),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: roleKeys.all});
        },
    });
}

/**
 * Deletes a role by ID.
 *
 * Invalidates all role queries on success. Callers must block roles still
 * assigned to users.
 */
export function useDeleteRole(): UseMutationResult<void, FirestoreServiceError, string> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, string>({
        mutationFn: (roleId: string) => roleService.deleteRole(roleId),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: roleKeys.all});
        },
    });
}
