import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as venueService from '@/services/venues';
import {FirestoreServiceError} from '@/services/errors';
import {eventFloorMapKeys, eventKeys, floorMapKeys, reservationKeys, tableKeys, userKeys} from '@/hooks/queryKeys';
import type {Venue, CreateVenueInput, UpdateVenueInput} from '@/types/firestore';

const venueKeys = {
    all: ['venues'] as const,
    byOwner: (ownerId: string) => [...venueKeys.all, 'owner', ownerId] as const,
    byIds: (venueIds: string[]) => [...venueKeys.all, 'ids', venueIds] as const,
    detail: (venueId: string) => [...venueKeys.all, venueId] as const,
};

/**
 * Fetches a single venue by ID.
 *
 * Returns `null` when the document does not exist.
 * Disabled when `venueId` is `undefined` or `null`.
 */
export function useVenue(venueId: string | undefined | null): UseQueryResult<Venue | null, FirestoreServiceError> {
    return useQuery<Venue | null, FirestoreServiceError>({
        queryKey: venueKeys.detail(venueId!),
        queryFn: () => venueService.getVenue(venueId!),
        enabled: !!venueId,
    });
}

/**
 * Fetches all venues owned by the given user.
 *
 * Returns an empty array when no venues are found.
 * Disabled when `ownerId` is `undefined` or `null`.
 */
export function useVenuesByOwner(ownerId: string | undefined | null): UseQueryResult<Venue[], FirestoreServiceError> {
    return useQuery<Venue[], FirestoreServiceError>({
        queryKey: venueKeys.byOwner(ownerId!),
        queryFn: () => venueService.getVenuesByOwner(ownerId!),
        enabled: !!ownerId,
    });
}

/**
 * Fetches the venues assigned to a user by document ID (their `venueIds`).
 *
 * Returns an empty array when no venues are found.
 * Disabled when `venueIds` is `undefined`, `null`, or empty.
 */
export function useVenuesByIds(venueIds: string[] | undefined | null): UseQueryResult<Venue[], FirestoreServiceError> {
    return useQuery<Venue[], FirestoreServiceError>({
        queryKey: venueKeys.byIds(venueIds ?? []),
        queryFn: () => venueService.getVenuesByIds(venueIds!),
        enabled: !!venueIds && venueIds.length > 0,
    });
}

/**
 * Creates a new venue with auto-generated Firestore ID.
 *
 * Returns the newly created venue document ID.
 * Invalidates all venue queries on success.
 */
export function useCreateVenue(): UseMutationResult<string, FirestoreServiceError, CreateVenueInput> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, CreateVenueInput>({
        mutationFn: (data: CreateVenueInput) => venueService.createVenue(data),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: venueKeys.all});
        },
    });
}

/** Creates a venue for the owner and assigns it to the team member who creates it. */
export function useCreateAssignedVenue(): UseMutationResult<string, FirestoreServiceError, {data: CreateVenueInput; userId: string}> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, {data: CreateVenueInput; userId: string}>({
        mutationFn: ({data, userId}) => venueService.createAssignedVenue(data, userId),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: venueKeys.all});
            // The assignment lives on the user document, which decides what the venue list loads.
            queryClient.invalidateQueries({queryKey: userKeys.all});
        },
    });
}

/**
 * Updates an existing venue with partial data.
 *
 * Invalidates the specific venue detail query and all venue queries on success.
 */
export function useUpdateVenue(): UseMutationResult<void, FirestoreServiceError, {venueId: string; data: UpdateVenueInput}> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, {venueId: string; data: UpdateVenueInput}>({
        mutationFn: ({venueId, data}) => venueService.updateVenue(venueId, data),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({queryKey: venueKeys.detail(variables.venueId)});
            queryClient.invalidateQueries({queryKey: venueKeys.all});
        },
    });
}

/**
 * Deletes a venue with its bookings, events, floors and tables.
 *
 * A failed delete may have removed a part already, so the lists are read again either way.
 */
export function useDeleteVenue(): UseMutationResult<void, FirestoreServiceError, string> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, string>({
        mutationFn: (venueId: string) => venueService.deleteVenue(venueId),
        onSettled: () => {
            [venueKeys, userKeys, eventKeys, eventFloorMapKeys, floorMapKeys, tableKeys, reservationKeys]
                .forEach(({all}) => queryClient.invalidateQueries({queryKey: all}));
        },
    });
}
