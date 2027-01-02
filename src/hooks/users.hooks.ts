import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {QueryClient, UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as userService from '@/services/users';
import type {CreatedAccount} from '@/services/users';
import {FirestoreServiceError, InvalidInputError} from '@/services/errors';
import {sendPasswordEmail} from '@/services/identityToolkit';
import {passwordEmailKeys, userKeys} from '@/hooks/queryKeys';
import type {AppUser, CreateAppUserInput, UpdateAppUserInput} from '@/types/firestore';

function refreshOrganizationUsers(queryClient: QueryClient, organizationId: string): void {
    queryClient.invalidateQueries({queryKey: userKeys.byOrganization(organizationId)});
    queryClient.invalidateQueries({queryKey: userKeys.all});
}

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
 * The given people, for a list that only names who did something. A team can have many more, and nobody waits for all of them.
 * Whoever was named before stays while a new name is read, and a team that is loaded already is not asked for again.
 */
export function useUsersByIds(orgId: string | undefined | null, userIds: readonly string[]): UseQueryResult<AppUser[], FirestoreServiceError> {
    const client = useQueryClient();
    const ids = [...new Set(userIds)].sort();

    return useQuery<AppUser[], FirestoreServiceError>({
        queryKey: userKeys.byIds(orgId!, ids),
        queryFn: async () => {
            const team = client.getQueryState<AppUser[]>(userKeys.byOrganization(orgId!));
            const known = team?.data && !team.isInvalidated ? team.data.filter(({id}) => ids.includes(id)) : [];
            const unknown = ids.filter((id) => !known.some((person) => person.id === id));

            return unknown.length ? [...known, ...await userService.getUsersByIds(orgId!, unknown)] : known;
        },
        enabled: !!orgId && ids.length > 0,
        placeholderData: (previous, previousQuery) => previousQuery?.queryKey[2] === orgId ? previous : undefined,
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
            refreshOrganizationUsers(queryClient, variables.data.organizationId);
        },
    });
}

/** Another email within this time would only bury the first one. */
const PASSWORD_EMAIL_PAUSE_MS = 60_000;

/** Forgotten together with everything else when somebody logs out. */
function rememberPasswordEmail(queryClient: QueryClient, email: string): void {
    queryClient.setQueryData<number>(passwordEmailKeys.sentTo(email), Date.now());
}

/**
 * Creates a Firebase Auth account AND the matching user document, and sends the email with which the new colleague chooses a
 * password.
 *
 * Succeeds with `emailSent: false` when only the email failed.
 * Invalidates the organization users query on success.
 */
export function useCreateUserAccount(): UseMutationResult<CreatedAccount, FirestoreServiceError, CreateAppUserInput> {
    const queryClient = useQueryClient();

    return useMutation<CreatedAccount, FirestoreServiceError, CreateAppUserInput>({
        mutationFn: (data) => userService.createUserAccount(data),
        onSuccess: ({emailSent}, {email, organizationId}) => {
            if (emailSent) rememberPasswordEmail(queryClient, email);
            refreshOrganizationUsers(queryClient, organizationId);
        },
    });
}

/** Sends the email with the link to choose a password once more. It changes nothing else about the account. */
export function useResendPasswordEmail(): UseMutationResult<void, FirestoreServiceError, string> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, string>({
        mutationFn: async (email) => {
            const sentAt = queryClient.getQueryData<number>(passwordEmailKeys.sentTo(email)) ?? 0;

            if (Date.now() - sentAt < PASSWORD_EMAIL_PAUSE_MS) {
                throw new InvalidInputError('An email was sent less than a minute ago. Please wait a moment before you send another one.');
            }

            // Counted before the answer, so that a second tap in the meantime sends nothing.
            rememberPasswordEmail(queryClient, email);

            try {
                await sendPasswordEmail(email);
            } catch (error) {
                queryClient.removeQueries({queryKey: passwordEmailKeys.sentTo(email)});

                throw error;
            }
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
