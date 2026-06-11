import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as tableService from '@/services/tables';
import {FirestoreServiceError} from '@/services/errors';
import type {Table, TableStatus, CreateTableInput, UpdateTableInput} from '@/types/firestore';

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
 * Fetches all tables for a given venue, optionally filtered by status.
 *
 * Returns an empty array when no tables are found.
 * Disabled when `venueId` is `undefined` or `null`.
 */
export function useTablesByVenue(
    venueId: string | undefined | null,
    status?: TableStatus
): UseQueryResult<Table[], FirestoreServiceError> {
    const queryKey = status !== undefined
        ? tableKeys.byVenueWithStatus(venueId!, status)
        : tableKeys.byVenue(venueId!);

    return useQuery<Table[], FirestoreServiceError>({
        queryKey,
        queryFn: () => tableService.getTablesByVenue(venueId!, status),
        enabled: !!venueId,
    });
}

/**
 * Fetches all tables assigned to a given floor map.
 *
 * Returns an empty array when no tables are found.
 * Disabled when `floorMapId` is `undefined` or `null`.
 */
export function useTablesByFloorMap(floorMapId: string | undefined | null): UseQueryResult<Table[], FirestoreServiceError> {
    return useQuery<Table[], FirestoreServiceError>({
        queryKey: tableKeys.byFloorMap(floorMapId!),
        queryFn: () => tableService.getTablesByFloorMap(floorMapId!),
        enabled: !!floorMapId,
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
