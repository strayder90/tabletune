import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as tableService from '@/services/tables';
import {FirestoreServiceError} from '@/services/errors';
import type {Table, CreateTableInput, UpdateTableInput} from '@/types/firestore';

import {tableKeys} from './queryKeys';

export {FirestoreServiceError} from '@/services/errors';

/**
 * Fetches a single table by ID.
 *
 * Returns `null` when the document does not exist.
 * Disabled when `tableId` is `undefined` or `null`.
 */
export function useTable(tableId: string | undefined | null): UseQueryResult<Table | null, FirestoreServiceError> {
    return useQuery<Table | null, FirestoreServiceError>({
        queryKey: tableKeys.detail(tableId!),
        queryFn: () => tableService.getTable(tableId!),
        enabled: !!tableId,
    });
}

/**
 * Fetches all tables for a given venue.
 *
 * Returns an empty array when no tables are found.
 * Disabled when `venueId` is `undefined` or `null`.
 */
export function useTablesByVenue(
    venueId: string | undefined | null
): UseQueryResult<Table[], FirestoreServiceError> {
    return useQuery<Table[], FirestoreServiceError>({
        queryKey: tableKeys.byVenue(venueId!),
        queryFn: () => tableService.getTablesByVenue(venueId!),
        enabled: !!venueId,
    });
}

/**
 * Fetches all tables assigned to a given floor map within a venue.
 *
 * The `venueId` filter is MANDATORY — the security rules gate table reads on
 * `resource.data.venueId` (venue → org lookup), so list queries must constrain
 * it or Firestore denies the query.
 *
 * Returns an empty array when no tables are found.
 * Disabled when `venueId` or `floorMapId` is `undefined` / `null`.
 *
 * `options.refetchInterval` enables polling for live views (e.g. the dashboard).
 */
export function useTablesByFloorMap(
    venueId: string | undefined | null,
    floorMapId: string | undefined | null,
    options?: {refetchInterval?: number}
): UseQueryResult<Table[], FirestoreServiceError> {
    return useQuery<Table[], FirestoreServiceError>({
        queryKey: tableKeys.byFloorMap(venueId!, floorMapId!),
        queryFn: () => tableService.getTablesByFloorMap(venueId!, floorMapId!),
        enabled: !!venueId && !!floorMapId,
        refetchInterval: options?.refetchInterval,
    });
}

/**
 * Creates a new table.
 *
 * Invalidates all table queries on success.
 */
export function useCreateTable(): UseMutationResult<string, FirestoreServiceError, CreateTableInput> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, CreateTableInput>({
        mutationFn: (data: CreateTableInput) => tableService.createTable(data),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: tableKeys.all});
        },
    });
}

/**
 * Updates an existing table.
 *
 * Invalidates the specific table detail and all table queries on success.
 */
export function useUpdateTable(): UseMutationResult<void, FirestoreServiceError, {tableId: string; data: UpdateTableInput}> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, {tableId: string; data: UpdateTableInput}>({
        mutationFn: (params: {tableId: string; data: UpdateTableInput}) =>
            tableService.updateTable(params.tableId, params.data),
        onSuccess: (_data: void, params: {tableId: string; data: UpdateTableInput}) => {
            queryClient.invalidateQueries({queryKey: tableKeys.detail(params.tableId)});
            queryClient.invalidateQueries({queryKey: tableKeys.all});
        },
    });
}

/**
 * Deletes a table.
 *
 * Invalidates all table queries on success.
 */
export function useDeleteTable(): UseMutationResult<void, FirestoreServiceError, {tableId: string}> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, {tableId: string}>({
        mutationFn: (params: {tableId: string}) => tableService.deleteTable(params.tableId),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: tableKeys.all});
        },
    });
}
