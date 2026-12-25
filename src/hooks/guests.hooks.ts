import {keepPreviousData, useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {QueryClient, UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as guestService from '@/services/guests';
import {FirestoreServiceError} from '@/services/errors';
import type {GuestProfile, CreateGuestProfileInput, UpdateGuestProfileInput} from '@/types/firestore';
import {guestKeys} from '@/hooks/queryKeys';

/** A guest somebody else changed shows after this time at the latest. */
const GUEST_FRESH_MS = 5 * 60_000;

/** The changed guest and every list are read again; the other loaded guests stay as they are. */
function invalidateGuest(client: QueryClient, guestId: string): void {
    void client.invalidateQueries({queryKey: guestKeys.detail(guestId)});
    void client.invalidateQueries({queryKey: guestKeys.lists});
}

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
 * Reads the whole guest book, so it is for reports only. Pages that show bookings use `useBookingGuests`.
 */
export function useGuestsByOrganization(
    orgId: string | undefined | null
): UseQueryResult<GuestProfile[], FirestoreServiceError> {
    return useQuery<GuestProfile[], FirestoreServiceError>({
        queryKey: guestKeys.byOrganization(orgId!),
        queryFn: () => guestService.getGuestsByOrganization(orgId!),
        enabled: !!orgId,
    });
}

/**
 * The guests of the given bookings, and nobody else: a guest book of thousands is too much to load for one evening.
 *
 * Each guest is kept on its own, so a new booking reads one guest instead of the whole evening again. Until that read is
 * done the guests from before stay available.
 */
export function useBookingGuests(
    orgId: string | undefined | null,
    bookings: readonly {guestId?: string | null}[] | undefined
): UseQueryResult<GuestProfile[], FirestoreServiceError> {
    const client = useQueryClient();
    const ids = [...new Set((bookings ?? []).map(({guestId}) => guestId))].filter((id): id is string => Boolean(id)).sort();

    return useQuery<GuestProfile[], FirestoreServiceError>({
        queryKey: guestKeys.byIds(orgId!, ids),
        queryFn: async () => {
            const known = new Map<string, GuestProfile>();

            for (const id of ids) {
                const state = client.getQueryState<GuestProfile | null>(guestKeys.detail(id));

                if (state?.data && !state.isInvalidated && Date.now() - state.dataUpdatedAt < GUEST_FRESH_MS) known.set(id, state.data);
            }

            const read = await guestService.getGuestsByIds(orgId!, ids.filter((id) => !known.has(id)));

            for (const guest of read) client.setQueryData(guestKeys.detail(guest.id), guest);

            return [...known.values(), ...read];
        },
        enabled: !!orgId && ids.length > 0,
        placeholderData: keepPreviousData,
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
 */
export function useCreateGuest(): UseMutationResult<string, FirestoreServiceError, CreateGuestProfileInput> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, CreateGuestProfileInput>({
        mutationFn: (data: CreateGuestProfileInput) => guestService.createGuest(data),
        onSuccess: (guestId) => invalidateGuest(queryClient, guestId),
    });
}

/**
 * Finds an existing guest by phone or creates a new one.
 *
 * Phone-based dedup (ADR-012). Returns the guest ID from either
 * the existing match or the newly created document.
 */
export function useFindOrCreateGuest(): UseMutationResult<string, FirestoreServiceError, CreateGuestProfileInput> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, CreateGuestProfileInput>({
        mutationFn: (data: CreateGuestProfileInput) => guestService.findOrCreateGuest(data),
        onSuccess: (guestId) => invalidateGuest(queryClient, guestId),
    });
}

/** Updates an existing guest profile with partial data. */
export function useUpdateGuest(): UseMutationResult<void, FirestoreServiceError, {guestId: string; data: UpdateGuestProfileInput}> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, {guestId: string; data: UpdateGuestProfileInput}>({
        mutationFn: ({guestId, data}) => guestService.updateGuest(guestId, data),
        onSuccess: (_data, {guestId}) => invalidateGuest(queryClient, guestId),
    });
}

/** Deletes a guest profile by ID. */
export function useDeleteGuest(): UseMutationResult<void, FirestoreServiceError, string> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, string>({
        mutationFn: (guestId: string) => guestService.deleteGuest(guestId),
        onSuccess: (_data, guestId) => invalidateGuest(queryClient, guestId),
    });
}
