import {useQueries, useMutation, useQueryClient} from '@tanstack/react-query';
import type {UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as floorMapService from '@/services/floorMaps';
import {duplicateFloorMap} from '@/services/floorPlanPersistence';
import {FirestoreServiceError} from '@/services/errors';
import type {FloorMap, CreateFloorMapInput, UpdateFloorMapInput} from '@/types/firestore';

import {useLiveQuery} from './liveQuery';
import {floorMapKeys, tableKeys} from './queryKeys';

export {FirestoreServiceError} from '@/services/errors';

/** A floor map with the venue and organization whose lists it appears in. */
interface VenueFloorMap {
    venueId: string;
    mapId: string;
    organizationId: string;
}

/**
 * Fetches a single floor map by ID.
 * Live: a change by anybody shows at once.
 *
 * Returns `null` when the document does not exist.
 * Disabled when `mapId` is `undefined` or `null`.
 */
export function useFloorMap(
    mapId: string | undefined | null
): UseQueryResult<FloorMap | null, FirestoreServiceError> {
    return useLiveQuery<FloorMap | null>({
        queryKey: floorMapKeys.detail(mapId!),
        read: () => floorMapService.getFloorMap(mapId!),
        watch: floorMapService.watchFloorMap(mapId!),
        enabled: !!mapId,
    });
}

/**
 * Fetches all floor maps for a given venue.
 * Live: a change by anybody shows at once.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate floor map
 * reads on `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query.
 *
 * Returns an empty array when no floor maps are found.
 * Disabled when `venueId` or `organizationId` is `undefined` / `null`.
 */
export function useFloorMapsByVenue(
    venueId: string | undefined | null,
    organizationId: string | undefined | null
): UseQueryResult<FloorMap[], FirestoreServiceError> {
    return useLiveQuery<FloorMap[]>({
        queryKey: floorMapKeys.byVenue(venueId!, organizationId!),
        read: () => floorMapService.getFloorMapsByVenue(venueId!, organizationId!),
        watch: floorMapService.watchFloorMapsByVenue(venueId!, organizationId!),
        enabled: !!venueId && !!organizationId,
    });
}

/** Number of floor maps of all these venues together. Undefined until every venue is read. */
export function useFloorMapCount(venues: readonly {id: string; organizationId: string}[] | undefined): number | undefined {
    return useQueries({
        queries: (venues ?? []).map(({id, organizationId}) => ({
            queryKey: floorMapKeys.byVenue(id, organizationId),
            queryFn: () => floorMapService.getFloorMapsByVenue(id, organizationId),
        })),
        combine: (results) => venues && results.every(({isSuccess}) => isSuccess)
            ? results.reduce((total, {data}) => total + (data?.length ?? 0), 0)
            : undefined,
    });
}

/**
 * Fetches the active floor map for a given venue.
 * Live: a change by anybody shows at once.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate floor map
 * reads on `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query.
 *
 * Returns `null` when no map is marked as active.
 * Disabled when `venueId` or `organizationId` is `undefined` / `null`.
 */
export function useActiveFloorMap(
    venueId: string | undefined | null,
    organizationId: string | undefined | null
): UseQueryResult<FloorMap | null, FirestoreServiceError> {
    return useLiveQuery<FloorMap | null>({
        queryKey: floorMapKeys.active(venueId!, organizationId!),
        read: () => floorMapService.getActiveFloorMap(venueId!, organizationId!),
        watch: floorMapService.watchActiveFloorMap(venueId!, organizationId!),
        enabled: !!venueId && !!organizationId,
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
 * Copies a floor map with its tables into a new, inactive one. Reservations are not copied.
 *
 * Invalidates all floor map queries on success.
 */
export function useDuplicateFloorMap(): UseMutationResult<string, FirestoreServiceError, {mapId: string; name: string; createdBy?: string}> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, {mapId: string; name: string; createdBy?: string}>({
        mutationFn: ({mapId, name, createdBy}: {mapId: string; name: string; createdBy?: string}) => duplicateFloorMap(mapId, name, createdBy),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: floorMapKeys.all});
            queryClient.invalidateQueries({queryKey: tableKeys.all});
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
            params.data.secondLevel
                ? floorMapService.addSecondFloor(params.mapId, params.data)
                : floorMapService.updateFloorMap(params.mapId, params.data),
        onSuccess: (_data: void, params: {mapId: string; data: UpdateFloorMapInput}) => {
            queryClient.invalidateQueries({queryKey: floorMapKeys.detail(params.mapId)});
            queryClient.invalidateQueries({queryKey: floorMapKeys.all});
        },
    });
}

/**
 * Sets the given floor map as the active map for its venue.
 *
 * Invalidates the venue + organization scoped floor map list and active map
 * query on success (query keys carry the organizationId scope).
 */
export function useSetActiveFloorMap(): UseMutationResult<void, FirestoreServiceError, VenueFloorMap> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, VenueFloorMap>({
        mutationFn: (params: VenueFloorMap) =>
            floorMapService.setActiveFloorMap(params.venueId, params.mapId),
        onSuccess: (_data: void, params: VenueFloorMap) => {
            queryClient.invalidateQueries({queryKey: floorMapKeys.byVenue(params.venueId, params.organizationId)});
            queryClient.invalidateQueries({queryKey: floorMapKeys.active(params.venueId, params.organizationId)});
        },
    });
}

/**
 * Deletes a floor map.
 *
 * Invalidates the venue + organization scoped floor map list and all floor map
 * queries on success (query keys carry the organizationId scope).
 */
export function useDeleteFloorMap(): UseMutationResult<void, FirestoreServiceError, VenueFloorMap> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, VenueFloorMap>({
        mutationFn: (params: VenueFloorMap) =>
            floorMapService.deleteFloorMap(params.mapId),
        onSuccess: (_data: void, params: VenueFloorMap) => {
            queryClient.invalidateQueries({queryKey: floorMapKeys.byVenue(params.venueId, params.organizationId)});
            queryClient.invalidateQueries({queryKey: floorMapKeys.all});
            queryClient.invalidateQueries({queryKey: tableKeys.all});
        },
    });
}
