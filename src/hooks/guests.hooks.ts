import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as guestService from '@/services/guests';
import {FirestoreServiceError} from '@/services/errors';
import type {GuestProfile, CreateGuestProfileInput, UpdateGuestProfileInput} from '@/types/firestore';
import {guestKeys} from '@/hooks/queryKeys';

/**
 * Fetches a single guest profile by ID.
 *
 * Returns `null` when the document does not exist.
 * Disabled when `guestId` is `undefined` or `null`.
 */
export function useGuest(guestId: string | undefined | null): UseQueryResult<GuestProfile | null, FirestoreServiceError> {
    return useQuery<GuestProfile | null, FirestoreServiceError>({
        queryKey: guestKeys.detail(guestId!),
        queryFn: () => guestService.getGuest(guestId!),
        enabled: !!guestId,
    });
}

/**
 * Fetches all guest profiles belonging to the given organization.
 *
 * Returns an empty array when no guests are found.
 * Disabled when `orgId` is `undefined` or `null`.
 *
 * `options.refetchInterval` enables polling for live views (e.g. the dashboard).
 */
export function useGuestsByOrganization(
    orgId: string | undefined | null,
    options?: {refetchInterval?: number}
): UseQueryResult<GuestProfile[], FirestoreServiceError> {
    return useQuery<GuestProfile[], FirestoreServiceError>({
        queryKey: guestKeys.byOrganization(orgId!),
        queryFn: () => guestService.getGuestsByOrganization(orgId!),
        enabled: !!orgId,
        refetchInterval: options?.refetchInterval,
    });
}

/**
 * Finds a guest profile by phone number within an organization.
 *
 * Returns `null` when no guest with that phone number exists in the organization.
 * Disabled when `orgId` or `phoneNumber` is absent/blank.
 */
export function useGuestByPhone(
    orgId: string | undefined | null,
    phoneNumber: string | undefined | null
): UseQueryResult<GuestProfile | null, FirestoreServiceError> {
    return useQuery<GuestProfile | null, FirestoreServiceError>({
        queryKey: guestKeys.byOrganizationWithPhone(orgId!, phoneNumber!),
        queryFn: () => guestService.getGuestByPhone(orgId!, phoneNumber!),
        enabled: !!orgId && !!phoneNumber?.trim(),
    });
}

/**
 * Creates a new guest profile with auto-generated Firestore ID.
 *
 * Returns the newly created guest profile document ID.
 * Invalidates all guest queries on success.
 */
export function useCreateGuest(): UseMutationResult<string, FirestoreServiceError, CreateGuestProfileInput> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, CreateGuestProfileInput>({
        mutationFn: (data: CreateGuestProfileInput) => guestService.createGuest(data),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: guestKeys.all});
        },
    });
}

/**
 * Finds an existing guest by phone or creates a new one.
 *
 * Phone-based dedup (ADR-012). Returns the guest ID from either
 * the existing match or the newly created document.
 * Invalidates all guest queries on success.
 */
export function useFindOrCreateGuest(): UseMutationResult<string, FirestoreServiceError, CreateGuestProfileInput> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, CreateGuestProfileInput>({
        mutationFn: (data: CreateGuestProfileInput) => guestService.findOrCreateGuest(data),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: guestKeys.all});
        },
    });
}

/**
 * Updates an existing guest profile with partial data.
 *
 * Invalidates the specific guest detail query and all guest queries on success.
 */
export function useUpdateGuest(): UseMutationResult<void, FirestoreServiceError, {guestId: string; data: UpdateGuestProfileInput}> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, {guestId: string; data: UpdateGuestProfileInput}>({
        mutationFn: ({guestId, data}) => guestService.updateGuest(guestId, data),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({queryKey: guestKeys.detail(variables.guestId)});
            queryClient.invalidateQueries({queryKey: guestKeys.all});
        },
    });
}

/**
 * Deletes a guest profile by ID.
 *
 * Invalidates all guest queries on success.
 */
export function useDeleteGuest(): UseMutationResult<void, FirestoreServiceError, string> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, string>({
        mutationFn: (guestId: string) => guestService.deleteGuest(guestId),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: guestKeys.all});
        },
    });
}
