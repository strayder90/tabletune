import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as floorMapService from '@/services/floorMaps';
import {FirestoreServiceError} from '@/services/errors';
import type {FloorMap, CreateFloorMapInput, UpdateFloorMapInput} from '@/types/firestore';

import {floorMapKeys} from './queryKeys';

export {FirestoreServiceError} from '@/services/errors';

/**
 * Fetches a single floor map by ID.
 *
 * Returns `null` when the document does not exist.
 * Disabled when `mapId` is `undefined` or `null`.
 *
 * `options.refetchInterval` enables polling for live views (e.g. the dashboard).
 */
export function useFloorMap(
    mapId: string | undefined | null,
    options?: {refetchInterval?: number}
): UseQueryResult<FloorMap | null, FirestoreServiceError> {
    return useQuery<FloorMap | null, FirestoreServiceError>({
        queryKey: floorMapKeys.detail(mapId!),
        queryFn: () => floorMapService.getFloorMap(mapId!),
        enabled: !!mapId,
        refetchInterval: options?.refetchInterval,
    });
}

/**
 * Fetches all floor maps for a given venue.
 *
 * Returns an empty array when no floor maps are found.
 * Disabled when `venueId` is `undefined` or `null`.
 */
export function useFloorMapsByVenue(venueId: string | undefined | null): UseQueryResult<FloorMap[], FirestoreServiceError> {
    return useQuery<FloorMap[], FirestoreServiceError>({
        queryKey: floorMapKeys.byVenue(venueId!),
        queryFn: () => floorMapService.getFloorMapsByVenue(venueId!),
        enabled: !!venueId,
    });
}

/**
 * Fetches the active floor map for a given venue.
 *
 * Returns `null` when no map is marked as active.
 * Disabled when `venueId` is `undefined` or `null`.
 */
export function useActiveFloorMap(venueId: string | undefined | null): UseQueryResult<FloorMap | null, FirestoreServiceError> {
    return useQuery<FloorMap | null, FirestoreServiceError>({
        queryKey: floorMapKeys.active(venueId!),
        queryFn: () => floorMapService.getActiveFloorMap(venueId!),
        enabled: !!venueId,
    });
}

/**
 * Creates a new floor map.
 *
 * Invalidates all floor map queries on success.
 */
export function useCreateFloorMap(): UseMutationResult<string, FirestoreServiceError, CreateFloorMapInput> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, CreateFloorMapInput>({
        mutationFn: (data: CreateFloorMapInput) => floorMapService.createFloorMap(data),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: floorMapKeys.all});
        },
    });
}

/**
 * Updates an existing floor map.
 *
 * Invalidates the specific floor map detail and all floor map queries on success.
 */
export function useUpdateFloorMap(): UseMutationResult<void, FirestoreServiceError, {mapId: string; data: UpdateFloorMapInput}> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, {mapId: string; data: UpdateFloorMapInput}>({
        mutationFn: (params: {mapId: string; data: UpdateFloorMapInput}) =>
            floorMapService.updateFloorMap(params.mapId, params.data),
        onSuccess: (_data: void, params: {mapId: string; data: UpdateFloorMapInput}) => {
            queryClient.invalidateQueries({queryKey: floorMapKeys.detail(params.mapId)});
            queryClient.invalidateQueries({queryKey: floorMapKeys.all});
        },
    });
}

/**
 * Sets the given floor map as the active map for its venue.
 *
 * Invalidates the venue-specific floor map list and active map query on success.
 */
export function useSetActiveFloorMap(): UseMutationResult<void, FirestoreServiceError, {venueId: string; mapId: string}> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, {venueId: string; mapId: string}>({
        mutationFn: (params: {venueId: string; mapId: string}) =>
            floorMapService.setActiveFloorMap(params.venueId, params.mapId),
        onSuccess: (_data: void, params: {venueId: string; mapId: string}) => {
            queryClient.invalidateQueries({queryKey: floorMapKeys.byVenue(params.venueId)});
            queryClient.invalidateQueries({queryKey: floorMapKeys.active(params.venueId)});
        },
    });
}

/**
 * Deletes a floor map.
 *
 * Invalidates the venue-specific floor map list and all floor map queries on success.
 */
export function useDeleteFloorMap(): UseMutationResult<void, FirestoreServiceError, {venueId: string; mapId: string}> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, {venueId: string; mapId: string}>({
        mutationFn: (params: {venueId: string; mapId: string}) =>
            floorMapService.deleteFloorMap(params.mapId),
        onSuccess: (_data: void, params: {venueId: string; mapId: string}) => {
            queryClient.invalidateQueries({queryKey: floorMapKeys.byVenue(params.venueId)});
            queryClient.invalidateQueries({queryKey: floorMapKeys.all});
        },
    });
}
