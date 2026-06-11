import {vi, describe, test, expect, beforeEach} from 'vitest';
import {renderHook, waitFor, act} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {createElement} from 'react';
import type {ReactNode} from 'react';
import type {Table} from '@/types/firestore';

// Mock the service module before any imports from the hooks
vi.mock('@/services/tables', () => ({
    getTable: vi.fn(),
    getTablesByVenue: vi.fn(),
    getTablesByFloorMap: vi.fn(),
    createTable: vi.fn(),
    updateTable: vi.fn(),
    deleteTable: vi.fn(),
}));

import * as tableService from '@/services/tables';
import {FirestoreServiceError} from '@/services/errors';

import {
    useTable,
    useTablesByVenue,
    useTablesByFloorMap,
    useCreateTable,
    useUpdateTable,
    useDeleteTable,
} from '../tables.hooks';

// ── Helpers ──

function createTestQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            queries: {retry: false, gcTime: Infinity},
        },
    });
}

/**
 * Creates a test wrapper with a fresh QueryClient.
 * Avoids JSX to stay compliant with `.ts` file extension.
 */
function createWrapper() {
    const queryClient = createTestQueryClient();

    return function Wrapper({children}: {children: ReactNode}): React.JSX.Element {
        return createElement(QueryClientProvider, {client: queryClient}, children);
    };
}

/**
 * Creates a test context with an exposed QueryClient for cache inspection.
 */
function createTestContext() {
    const queryClient = createTestQueryClient();

    const Wrapper = function Wrapper({children}: {children: ReactNode}): React.JSX.Element {
        return createElement(QueryClientProvider, {client: queryClient}, children);
    };

    return {queryClient, Wrapper};
}

// ── Data fixtures ──

const mockTable = {
    id: 'table-1',
    venueId: 'venue-1',
    floorMapId: null,
    label: 'T1',
    capacity: 4,
    shape: 'round' as const,
    status: 'free' as const,
    currentReservationId: null,
    positionX: null,
    positionY: null,
    width: null,
    height: null,
    rotation: null,
    createdAt: {seconds: 1000, nanoseconds: 0},
    updatedAt: {seconds: 1000, nanoseconds: 0},
} as Table;

const mockTables = [
    mockTable,
    {
        ...mockTable,
        id: 'table-2',
        label: 'T2',
        status: 'reserved' as const,
    },
];

// ── Tests ──

describe('useTable', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns table data when service resolves', async () => {
        vi.mocked(tableService.getTable).mockResolvedValue(mockTable);

        const {result} = renderHook(() => useTable('table-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockTable);
        expect(tableService.getTable).toHaveBeenCalledWith('table-1');
    });

    test('returns null when service returns null', async () => {
        vi.mocked(tableService.getTable).mockResolvedValue(null);

        const {result} = renderHook(() => useTable('nonexistent'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toBeNull();
    });

    test('shows loading state initially', () => {
        vi.mocked(tableService.getTable).mockReturnValue(new Promise(() => {}));

        const {result} = renderHook(() => useTable('table-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(true);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/not-found', 'Not found');
        vi.mocked(tableService.getTable).mockRejectedValue(testError);

        const {result} = renderHook(() => useTable('table-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/not-found');
    });

    test('is disabled when tableId is null', () => {
        vi.mocked(tableService.getTable).mockResolvedValue(mockTable);

        const {result} = renderHook(() => useTable(null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(tableService.getTable).not.toHaveBeenCalled();
    });

    test('is disabled when tableId is undefined', () => {
        vi.mocked(tableService.getTable).mockResolvedValue(mockTable);

        const {result} = renderHook(() => useTable(undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(tableService.getTable).not.toHaveBeenCalled();
    });

    test('refetches when ID changes', async () => {
        vi.mocked(tableService.getTable).mockResolvedValue(mockTable);

        const {result, rerender} = renderHook(
            ({id}: {id: string}) => useTable(id),
            {initialProps: {id: 'table-1'}, wrapper: createWrapper()}
        );

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(tableService.getTable).toHaveBeenCalledTimes(1);

        // Change ID
        vi.mocked(tableService.getTable).mockResolvedValue({...mockTable, id: 'table-2'});
        rerender({id: 'table-2'});

        await waitFor(() => {
            expect(tableService.getTable).toHaveBeenCalledWith('table-2');
        });
    });
});

describe('useTablesByVenue', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns tables when service resolves', async () => {
        vi.mocked(tableService.getTablesByVenue).mockResolvedValue(mockTables);

        const {result} = renderHook(() => useTablesByVenue('venue-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockTables);
        expect(tableService.getTablesByVenue).toHaveBeenCalledWith('venue-1', undefined);
    });

    test('passes status filter when provided', async () => {
        vi.mocked(tableService.getTablesByVenue).mockResolvedValue([mockTable]);

        const {result} = renderHook(() => useTablesByVenue('venue-1', 'free'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(tableService.getTablesByVenue).toHaveBeenCalledWith('venue-1', 'free');
    });

    test('returns empty array when service returns empty', async () => {
        vi.mocked(tableService.getTablesByVenue).mockResolvedValue([]);

        const {result} = renderHook(() => useTablesByVenue('venue-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([]);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(tableService.getTablesByVenue).mockRejectedValue(testError);

        const {result} = renderHook(() => useTablesByVenue('venue-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('is disabled when venueId is null', () => {
        vi.mocked(tableService.getTablesByVenue).mockResolvedValue(mockTables);

        const {result} = renderHook(() => useTablesByVenue(null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(tableService.getTablesByVenue).not.toHaveBeenCalled();
    });

    test('is disabled when venueId is undefined', () => {
        vi.mocked(tableService.getTablesByVenue).mockResolvedValue(mockTables);

        const {result} = renderHook(() => useTablesByVenue(undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(tableService.getTablesByVenue).not.toHaveBeenCalled();
    });
});

describe('useTablesByFloorMap', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns tables when service resolves', async () => {
        vi.mocked(tableService.getTablesByFloorMap).mockResolvedValue(mockTables);

        const {result} = renderHook(() => useTablesByFloorMap('map-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockTables);
        expect(tableService.getTablesByFloorMap).toHaveBeenCalledWith('map-1');
    });

    test('returns empty array when service returns empty', async () => {
        vi.mocked(tableService.getTablesByFloorMap).mockResolvedValue([]);

        const {result} = renderHook(() => useTablesByFloorMap('map-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([]);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/unavailable', 'Unavailable');
        vi.mocked(tableService.getTablesByFloorMap).mockRejectedValue(testError);

        const {result} = renderHook(() => useTablesByFloorMap('map-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('is disabled when floorMapId is null', () => {
        vi.mocked(tableService.getTablesByFloorMap).mockResolvedValue(mockTables);

        const {result} = renderHook(() => useTablesByFloorMap(null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(tableService.getTablesByFloorMap).not.toHaveBeenCalled();
    });

    test('is disabled when floorMapId is undefined', () => {
        vi.mocked(tableService.getTablesByFloorMap).mockResolvedValue(mockTables);

        const {result} = renderHook(() => useTablesByFloorMap(undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(tableService.getTablesByFloorMap).not.toHaveBeenCalled();
    });
});

describe('useCreateTable', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters and returns ID', async () => {
        const newId = 'new-table-1';
        vi.mocked(tableService.createTable).mockResolvedValue(newId);

        const {result} = renderHook(() => useCreateTable(), {wrapper: createWrapper()});

        const input = {venueId: 'venue-1', label: 'New Table', capacity: 6, shape: 'round' as const};

        await act(async () => {
            const responseId = await result.current.mutateAsync(input);
            expect(responseId).toBe(newId);
        });

        expect(tableService.createTable).toHaveBeenCalledWith(input);
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(tableService.createTable).mockRejectedValue(testError);

        const {result} = renderHook(() => useCreateTable(), {wrapper: createWrapper()});

        const input = {venueId: 'venue-1', label: 'T1', capacity: 4, shape: 'round' as const};

        await act(async () => {
            try {
                await result.current.mutateAsync(input);
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });
});

describe('useUpdateTable', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters', async () => {
        vi.mocked(tableService.updateTable).mockResolvedValue(undefined);

        const {result} = renderHook(() => useUpdateTable(), {wrapper: createWrapper()});

        const params = {tableId: 'table-1', data: {label: 'Updated'}};

        await act(async () => {
            await result.current.mutateAsync(params);
        });

        expect(tableService.updateTable).toHaveBeenCalledWith('table-1', {label: 'Updated'});
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/not-found', 'Not found');
        vi.mocked(tableService.updateTable).mockRejectedValue(testError);

        const {result} = renderHook(() => useUpdateTable(), {wrapper: createWrapper()});

        const params = {tableId: 'table-99', data: {label: 'Updated'}};

        await act(async () => {
            try {
                await result.current.mutateAsync(params);
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });
});

describe('useDeleteTable', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters', async () => {
        vi.mocked(tableService.deleteTable).mockResolvedValue(undefined);

        const {result} = renderHook(() => useDeleteTable(), {wrapper: createWrapper()});

        const params = {tableId: 'table-1'};

        await act(async () => {
            await result.current.mutateAsync(params);
        });

        expect(tableService.deleteTable).toHaveBeenCalledWith('table-1');
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(tableService.deleteTable).mockRejectedValue(testError);

        const {result} = renderHook(() => useDeleteTable(), {wrapper: createWrapper()});

        const params = {tableId: 'table-1'};

        await act(async () => {
            try {
                await result.current.mutateAsync(params);
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });
});

// ── Invalidation Tests ──

describe('mutation cache invalidation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('useCreateTable invalidates tableKeys.all on success', async () => {
        vi.mocked(tableService.createTable).mockResolvedValue('new-id');
        vi.mocked(tableService.getTable).mockResolvedValue(mockTable);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the cache with a detail query
        await queryClient.fetchQuery({
            queryKey: ['tables', 'table-1'],
            queryFn: () => tableService.getTable('table-1'),
        });

        // Verify cache is primed
        expect(queryClient.getQueryData(['tables', 'table-1'])).toEqual(mockTable);

        // Run mutation
        const {result} = renderHook(() => useCreateTable(), {wrapper: Wrapper});
        const input = {venueId: 'venue-1', label: 'New Table', capacity: 6, shape: 'round' as const};

        await act(async () => {
            await result.current.mutateAsync(input);
        });

        // All table queries should be invalidated
        const queryState = queryClient.getQueryState(['tables', 'table-1']);
        expect(queryState?.isInvalidated).toBe(true);
    });

    test('useUpdateTable invalidates detail and all on success', async () => {
        vi.mocked(tableService.updateTable).mockResolvedValue(undefined);
        vi.mocked(tableService.getTable).mockResolvedValue(mockTable);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the cache
        await queryClient.fetchQuery({
            queryKey: ['tables', 'table-1'],
            queryFn: () => tableService.getTable('table-1'),
        });

        expect(queryClient.getQueryData(['tables', 'table-1'])).toEqual(mockTable);

        // Run mutation
        const {result} = renderHook(() => useUpdateTable(), {wrapper: Wrapper});
        const params = {tableId: 'table-1', data: {label: 'Updated'}};

        await act(async () => {
            await result.current.mutateAsync(params);
        });

        // Detail query should be invalidated
        const queryState = queryClient.getQueryState(['tables', 'table-1']);
        expect(queryState?.isInvalidated).toBe(true);
    });

    test('useDeleteTable invalidates tableKeys.all on success', async () => {
        vi.mocked(tableService.deleteTable).mockResolvedValue(undefined);
        vi.mocked(tableService.getTable).mockResolvedValue(mockTable);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the cache
        await queryClient.fetchQuery({
            queryKey: ['tables', 'table-1'],
            queryFn: () => tableService.getTable('table-1'),
        });

        expect(queryClient.getQueryData(['tables', 'table-1'])).toEqual(mockTable);

        // Run mutation
        const {result} = renderHook(() => useDeleteTable(), {wrapper: Wrapper});
        const params = {tableId: 'table-1'};

        await act(async () => {
            await result.current.mutateAsync(params);
        });

        // All should be invalidated
        const queryState = queryClient.getQueryState(['tables', 'table-1']);
        expect(queryState?.isInvalidated).toBe(true);
    });
});
