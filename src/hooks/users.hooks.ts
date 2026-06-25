import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as userService from '@/services/users';
import {FirestoreServiceError} from '@/services/errors';
import type {AppUser, CreateAppUserInput, UpdateAppUserInput} from '@/types/firestore';

const userKeys = {
    all: ['users'] as const,
    byOrganization: (orgId: string) => [...userKeys.all, 'organization', orgId] as const,
    detail: (userId: string) => [...userKeys.all, userId] as const,
};

/**
 * Fetches a single user by ID.
 *
 * Returns `null` when the document does not exist.
 * Disabled when `userId` is `undefined` or `null`.
 */
export function useUser(userId: string | undefined | null): UseQueryResult<AppUser | null, FirestoreServiceError> {
    return useQuery<AppUser | null, FirestoreServiceError>({
        queryKey: userKeys.detail(userId!),
        queryFn: () => userService.getUser(userId!),
        enabled: !!userId,
    });
}

/**
 * Fetches all users belonging to the given organization.
 *
 * Returns an empty array when no users are found.
 * Disabled when `orgId` is `undefined` or `null`.
 */
export function useUsersByOrganization(orgId: string | undefined | null): UseQueryResult<AppUser[], FirestoreServiceError> {
    return useQuery<AppUser[], FirestoreServiceError>({
        queryKey: userKeys.byOrganization(orgId!),
        queryFn: () => userService.getUsersByOrganization(orgId!),
        enabled: !!orgId,
    });
}

/**
 * Creates a new user with a manually set document ID (Firebase Auth UID).
 *
 * Invalidates the organization users query on success.
 */
export function useCreateUser(): UseMutationResult<void, FirestoreServiceError, {userId: string; data: CreateAppUserInput}> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, {userId: string; data: CreateAppUserInput}>({
        mutationFn: ({userId, data}) => userService.createUser(userId, data),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({queryKey: userKeys.byOrganization(variables.data.organizationId)});
            queryClient.invalidateQueries({queryKey: userKeys.all});
        },
    });
}

/**
 * Creates a new user with an auto-generated Firestore document ID.
 *
 * Unlike `useCreateUser` (which requires a Firebase Auth UID), this hook
 * generates the document ID automatically. Ideal for creating staff members
 * who don't have Auth accounts yet.
 *
 * Returns the generated document ID on success.
 * Invalidates the organization users query on success.
 */
export function useCreateUserAutoId(): UseMutationResult<string, FirestoreServiceError, CreateAppUserInput> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, CreateAppUserInput>({
        mutationFn: (data) => userService.createUserAutoId(data),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({queryKey: userKeys.byOrganization(variables.organizationId)});
            queryClient.invalidateQueries({queryKey: userKeys.all});
        },
    });
}

/**
 * Updates an existing user with partial data.
 *
 * Invalidates the specific user detail query and the organization users query on success.
 */
export function useUpdateUser(): UseMutationResult<void, FirestoreServiceError, {userId: string; data: UpdateAppUserInput}> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, {userId: string; data: UpdateAppUserInput}>({
        mutationFn: ({userId, data}) => userService.updateUser(userId, data),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({queryKey: userKeys.detail(variables.userId)});
            queryClient.invalidateQueries({queryKey: userKeys.all});
        },
    });
}

/**
 * Deletes a user by ID.
 *
 * Invalidates all user queries on success.
 */
export function useDeleteUser(): UseMutationResult<void, FirestoreServiceError, string> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, string>({
        mutationFn: (userId: string) => userService.deleteUser(userId),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: userKeys.all});
        },
    });
}
