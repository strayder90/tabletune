import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter} from 'react-router-dom';

// ── Mocks ──
const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');

    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

const mockUseFloorMapsByVenue = vi.fn();
const mockUseCreateFloorMap = vi.fn();
const mockUseUpdateFloorMap = vi.fn();
const mockUseSetActiveFloorMap = vi.fn();
const mockUseDeleteFloorMap = vi.fn();
const mockUseVenue = vi.fn();

const mockCreateMutate = vi.fn();
const mockRenameMutate = vi.fn();
const mockSetActiveMutate = vi.fn();
const mockDeleteMutate = vi.fn();

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useFloorMapsByVenue: (...args: unknown[]) => mockUseFloorMapsByVenue(...args),
    useCreateFloorMap: () => ({mutate: mockCreateMutate, isPending: false}),
    useUpdateFloorMap: () => ({mutate: mockRenameMutate, isPending: false}),
    useSetActiveFloorMap: () => ({mutate: mockSetActiveMutate, isPending: false}),
    useDeleteFloorMap: () => ({mutate: mockDeleteMutate, isPending: false}),
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useVenue: (...args: unknown[]) => mockUseVenue(...args),
}));

vi.mock('@/config/venue', () => ({
    getVenueId: () => 'dev-venue-001',
}));

import {useVenueSettings} from '@modules/venueSettings/hooks/useVenueSettings';
import {FloorMap} from '@/types/firestore';

// eslint-disable-next-line no-unused-vars
function createWrapper(): ({children}: {children: React.ReactNode}) => React.JSX.Element {
    const queryClient = new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: Infinity}},
    });

    return function Wrapper({children}: {children: React.ReactNode}): React.JSX.Element {
        return (
            <QueryClientProvider client={queryClient}>
                <MemoryRouter>
                    {children}
                </MemoryRouter>
            </QueryClientProvider>
        );
    };
}

const mockFloorMaps: FloorMap[] = [
    {
        id: 'map-1',
        organizationId: 'dev-org-001',
        venueId: 'dev-venue-001',
        name: 'Main Floor',
        activeMap: true,
        canvasWidth: 1200,
        canvasHeight: 800,
        gridStep: 24,
        backgroundColor: '#333333',
        createdAt: {seconds: 1000, nanoseconds: 0},
        updatedAt: {seconds: 1000, nanoseconds: 0},
    },
    {
        id: 'map-2',
        organizationId: 'dev-org-001',
        venueId: 'dev-venue-001',
        name: 'VIP Lounge',
        activeMap: false,
        canvasWidth: 800,
        canvasHeight: 600,
        gridStep: 16,
        backgroundColor: '#1a1a1a',
        createdAt: {seconds: 1000, nanoseconds: 0},
        updatedAt: {seconds: 1000, nanoseconds: 0},
    },
];

describe('useVenueSettings', () => {
    const mockRefetch = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();

        mockNavigate.mockClear();
        mockCreateMutate.mockClear();
        mockRenameMutate.mockClear();
        mockSetActiveMutate.mockClear();
        mockDeleteMutate.mockClear();
        mockRefetch.mockClear();

        mockUseFloorMapsByVenue.mockReturnValue({
            data: mockFloorMaps,
            isLoading: false,
            isError: false,
            error: null,
            refetch: mockRefetch,
        });

        mockUseVenue.mockReturnValue({
            data: {id: 'dev-venue-001', organizationId: 'dev-org-001'},
            isLoading: false,
            isError: false,
            error: null,
        });

        mockUseCreateFloorMap.mockReturnValue({
            mutate: mockCreateMutate,
            isPending: false,
        });

        mockUseUpdateFloorMap.mockReturnValue({
            mutate: mockRenameMutate,
            isPending: false,
        });

        mockUseSetActiveFloorMap.mockReturnValue({
            mutate: mockSetActiveMutate,
            isPending: false,
        });

        mockUseDeleteFloorMap.mockReturnValue({
            mutate: mockDeleteMutate,
            isPending: false,
        });
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    test('returns floor maps query result', () => {
        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        expect(result.current.floorMapsQuery.data).toEqual(mockFloorMaps);
        expect(result.current.floorMapsQuery.isLoading).toBe(false);
        expect(result.current.floorMapsQuery.isError).toBe(false);
    });

    test('dialog state: openCreate and closeCreate', () => {
        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        expect(result.current.isCreateOpen).toBe(false);

        act(() => {
            result.current.openCreate();
        });

        expect(result.current.isCreateOpen).toBe(true);

        act(() => {
            result.current.closeCreate();
        });

        expect(result.current.isCreateOpen).toBe(false);
    });

    test('dialog state: openRename and closeRename', () => {
        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        expect(result.current.renameTarget).toBeNull();

        act(() => {
            result.current.openRename(mockFloorMaps[0]);
        });

        expect(result.current.renameTarget).toEqual(mockFloorMaps[0]);

        act(() => {
            result.current.closeRename();
        });

        expect(result.current.renameTarget).toBeNull();
    });

    test('dialog state: openDelete and closeDelete', () => {
        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        expect(result.current.deleteTarget).toBeNull();

        act(() => {
            result.current.openDelete(mockFloorMaps[0]);
        });

        expect(result.current.deleteTarget).toEqual(mockFloorMaps[0]);

        act(() => {
            result.current.closeDelete();
        });

        expect(result.current.deleteTarget).toBeNull();
    });

    test('handleOpenEditor navigates to venue floor editor', () => {
        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleOpenEditor('map-123');
        });

        expect(mockNavigate).toHaveBeenCalledWith('/admin/venue/floors/map-123/edit');
    });

    test('handleCreate adds venueId, organizationId, activeMap=false', () => {
        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleCreate({
                name: 'New Map',
                canvasWidth: 1000,
                canvasHeight: 700,
                gridStep: 20,
                backgroundColor: '#444444',
            });
        });

        expect(mockCreateMutate).toHaveBeenCalledWith(
            {
                venueId: 'dev-venue-001',
                organizationId: 'dev-org-001',
                name: 'New Map',
                activeMap: false,
                canvasWidth: 1000,
                canvasHeight: 700,
                gridStep: 20,
                backgroundColor: '#444444',
            },
            expect.objectContaining({
                onSuccess: expect.any(Function),
                onError: expect.any(Function),
            })
        );
    });

    test('handleRename calls renameMutation with correct params', () => {
        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleRename('map-1', 'Updated Name');
        });

        expect(mockRenameMutate).toHaveBeenCalledWith(
            {mapId: 'map-1', data: {name: 'Updated Name'}},
            expect.objectContaining({
                onSuccess: expect.any(Function),
                onError: expect.any(Function),
            })
        );
    });

    test('handleDelete calls deleteMutation with correct params', () => {
        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleDelete('map-2');
        });

        expect(mockDeleteMutate).toHaveBeenCalledWith(
            {venueId: 'dev-venue-001', mapId: 'map-2'},
            expect.objectContaining({
                onSuccess: expect.any(Function),
                onError: expect.any(Function),
            })
        );
    });

    test('handleSetActive calls setActiveMutation with correct params', () => {
        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleSetActive('map-2');
        });

        expect(mockSetActiveMutate).toHaveBeenCalledWith(
            {venueId: 'dev-venue-001', mapId: 'map-2'},
            expect.objectContaining({
                onSuccess: expect.any(Function),
                onError: expect.any(Function),
            })
        );
    });

    test('handleRetry calls refetch', () => {
        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleRetry();
        });

        expect(mockRefetch).toHaveBeenCalledTimes(1);
    });

    test('create mutation onSuccess closes dialog and sets success', () => {
        mockCreateMutate.mockImplementation((_data, {onSuccess}) => {
            onSuccess();
        });

        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        act(() => {
            result.current.openCreate();
        });

        expect(result.current.isCreateOpen).toBe(true);

        act(() => {
            result.current.handleCreate({
                name: 'New Map',
                canvasWidth: 1000,
                canvasHeight: 700,
                gridStep: 20,
                backgroundColor: '#444444',
            });
        });

        expect(result.current.isCreateOpen).toBe(false);
        expect(result.current.successMessage).toBe('Floor map created successfully');
    });

    test('create mutation onError sets createError', () => {
        mockCreateMutate.mockImplementation((_data, {onError}) => {
            onError(new Error('Creation failed'));
        });

        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleCreate({
                name: 'New Map',
                canvasWidth: 1000,
                canvasHeight: 700,
                gridStep: 20,
                backgroundColor: '#444444',
            });
        });

        expect(result.current.createError).toBe('Creation failed');
    });

    test('clearSuccessMessage resets success message', () => {
        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        act(() => {
            result.current.clearSuccessMessage();
        });

        expect(result.current.successMessage).toBeNull();
    });

    test('handleDelete with active map does not call deleteMutation', () => {
        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        // Set deleteTarget to active map (mockFloorMaps[0] is active)
        act(() => {
            result.current.openDelete(mockFloorMaps[0]);
        });

        expect(result.current.deleteTarget).toEqual(mockFloorMaps[0]);

        act(() => {
            result.current.handleDelete('map-1');
        });

        // Guard should prevent the call
        expect(mockDeleteMutate).not.toHaveBeenCalled();
        expect(result.current.deleteError).toBe(
            'Cannot delete the active floor map. Set a different map as active first.'
        );
    });

    test('handleRename onSuccess closes dialog and sets success', () => {
        mockRenameMutate.mockImplementation((_data, {onSuccess}) => {
            onSuccess();
        });

        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        act(() => {
            result.current.openRename(mockFloorMaps[0]);
        });

        expect(result.current.renameTarget).toEqual(mockFloorMaps[0]);

        act(() => {
            result.current.handleRename('map-1', 'New Name');
        });

        expect(result.current.renameTarget).toBeNull();
        expect(result.current.successMessage).toBe('Floor map renamed successfully');
    });

    test('handleRename onError sets renameError', () => {
        mockRenameMutate.mockImplementation((_data, {onError}) => {
            onError(new Error('Rename failed'));
        });

        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        act(() => {
            result.current.openRename(mockFloorMaps[1]);
        });

        act(() => {
            result.current.handleRename('map-2', 'New Name');
        });

        expect(result.current.renameError).toBe('Rename failed');
    });

    test('handleDelete onSuccess closes dialog and clears success', () => {
        mockDeleteMutate.mockImplementation((_data, {onSuccess}) => {
            onSuccess();
        });

        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        act(() => {
            result.current.openDelete(mockFloorMaps[1]);
        });

        expect(result.current.deleteTarget).toEqual(mockFloorMaps[1]);

        act(() => {
            result.current.handleDelete('map-2');
        });

        expect(result.current.deleteTarget).toBeNull();
        expect(result.current.successMessage).toBe('Floor map deleted successfully');
    });

    test('handleDelete onError sets deleteError', () => {
        mockDeleteMutate.mockImplementation((_data, {onError}) => {
            onError(new Error('Delete failed'));
        });

        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        act(() => {
            result.current.openDelete(mockFloorMaps[1]);
        });

        act(() => {
            result.current.handleDelete('map-2');
        });

        expect(result.current.deleteError).toBe('Delete failed');
    });

    test('handleSetActive onSuccess sets success message', () => {
        mockSetActiveMutate.mockImplementation((_data, {onSuccess}) => {
            onSuccess();
        });

        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleSetActive('map-2');
        });

        expect(result.current.successMessage).toBe('Floor map set as active');
    });

    test('handleSetActive onError sets setActiveError', () => {
        mockSetActiveMutate.mockImplementation((_data, {onError}) => {
            onError(new Error('Set active failed'));
        });

        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleSetActive('map-2');
        });

        expect(result.current.setActiveError).toBe('Set active failed');
    });

    test('clearSetActiveError resets setActiveError', () => {
        const {result} = renderHook(() => useVenueSettings(), {wrapper: createWrapper()});

        // First trigger an error
        mockSetActiveMutate.mockImplementation((_data, {onError}) => {
            onError(new Error('Some error'));
        });

        act(() => {
            result.current.handleSetActive('map-2');
        });

        expect(result.current.setActiveError).toBe('Some error');

        act(() => {
            result.current.clearSetActiveError();
        });

        expect(result.current.setActiveError).toBeNull();
    });
});
