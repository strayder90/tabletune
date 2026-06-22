import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as floorService from '@/services/floors';
import {FirestoreServiceError} from '@/services/errors';
import type {OnboardingFloorMap, CreateOnboardingFloorMapInput, UpdateOnboardingFloorMapInput} from '@/types/firestore';

const floorKeys = {
    all: ['floorMaps'] as const,
    byOwner: (ownerId: string) => [...floorKeys.all, 'owner', ownerId] as const,
};

/**
 * Fetches all floor maps owned by the given user.
 *
 * Returns an empty array when no floor maps are found.
 * Disabled when `ownerId` is `undefined` or `null`.
 */
export function useFloorMapsByOwner(ownerId: string | undefined | null): UseQueryResult<OnboardingFloorMap[], FirestoreServiceError> {
    return useQuery<OnboardingFloorMap[], FirestoreServiceError>({
        queryKey: floorKeys.byOwner(ownerId!),
        queryFn: () => floorService.getFloorMapsByOwner(ownerId!),
        enabled: !!ownerId,
    });
}

/**
 * Creates a new floor map with auto-generated Firestore ID.
 *
 * Returns the newly created floor map document ID.
 * Invalidates all floor map queries on success.
 */
export function useCreateFloorMap(): UseMutationResult<string, FirestoreServiceError, CreateOnboardingFloorMapInput> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, CreateOnboardingFloorMapInput>({
        mutationFn: (data: CreateOnboardingFloorMapInput) => floorService.createFloorMap(data),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: floorKeys.all});
        },
    });
}


/**
 * Updates an existing floor map with partial data.
 *
 * Invalidates all floor map queries on success.
 */
export function useUpdateFloorMap(): UseMutationResult<void, FirestoreServiceError, {floorMapId: string; data: UpdateOnboardingFloorMapInput}> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, {floorMapId: string; data: UpdateOnboardingFloorMapInput}>({
        mutationFn: ({floorMapId, data}) => floorService.updateFloorMap(floorMapId, data),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: floorKeys.all});
        },
    });
}

/**
 * Deletes a floor map by ID.
 *
 * Invalidates all floor map queries on success.
 */
export function useDeleteFloorMap(): UseMutationResult<void, FirestoreServiceError, string> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, string>({
        mutationFn: (floorMapId: string) => floorService.deleteFloorMap(floorMapId),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: floorKeys.all});
        },
    });
}
