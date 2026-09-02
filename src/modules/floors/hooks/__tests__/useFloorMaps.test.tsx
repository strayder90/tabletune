import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import type {FloorMap} from '@/types/firestore';

// ── Mocks ──
const {mockCreateMutate, mockUpdateMutate, mockSetActiveMutate, mockDeleteMutate} = vi.hoisted(() => ({
    mockCreateMutate: vi.fn(),
    mockUpdateMutate: vi.fn(),
    mockSetActiveMutate: vi.fn(),
    mockDeleteMutate: vi.fn(),
}));

const mockSelectUser = vi.hoisted(() => vi.fn());

// Captured options (callbacks) for the delete mutation, so tests can drive
// success / failure of the underlying mutation.
let deleteOptions: {onSuccess?: () => void; onError?: (error: Error) => void} = {};

// Mutation modes: we only test handleDelete wiring here, but the hook calls
// `useQueryClient` and all the domain hooks, so mock the full dependency set.
vi.mock('@redux/hooks', () => ({
    useAppSelector: (selector: unknown) => mockSelectUser(selector),
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectUser: (state: unknown) => state,
}));

vi.mock('react-router-dom', () => ({
    useNavigate: () => vi.fn(),
}));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => ({id: 'venue-1', name: 'Venue 1', isLoading: false, venues: []}),
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useVenue: () => ({data: {id: 'venue-1', organizationId: 'org-1'}, isLoading: false, isError: false}),
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUsersByOrganization: () => ({data: [], isLoading: false, isError: false}),
}));

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useFloorMapsByVenue: () => ({
        data: [],
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
    }),
    useCreateFloorMap: () => ({mutate: mockCreateMutate, isPending: false}),
    useUpdateFloorMap: () => ({mutate: mockUpdateMutate, isPending: false}),
    useSetActiveFloorMap: () => ({mutate: mockSetActiveMutate, isPending: false}),
    useDeleteFloorMap: () => ({
        mutate: (
            args: unknown,
            options?: {onSuccess?: () => void; onError?: (error: Error) => void}
        ) => {
            deleteOptions = options ?? {};
            mockDeleteMutate(args, options);
        },
        isPending: false,
    }),
}));

import {useFloorMaps} from '@modules/floors/hooks/useFloorMaps';

const mockFloorMap: FloorMap = {
    id: 'map-1',
    venueId: 'venue-1',
    organizationId: 'org-1',
    name: 'Main Floor',
    activeMap: false,
    canvasWidth: 1200,
    canvasHeight: 800,
    gridStep: 24,
    createdAt: '2026-06-18T10:00:00Z',
    updatedAt: '2026-06-18T10:00:00Z',
};

function createWrapper(): ({children}: {children: React.ReactNode}) => React.JSX.Element {
    const queryClient = new QueryClient({
        defaultOptions: {queries: {retry: false}},
    });

    return function Wrapper({children}: {children: React.ReactNode}): React.JSX.Element {
        return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    };
}

describe('useFloorMaps', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        deleteOptions = {};
        mockSelectUser.mockReturnValue({uid: 'user-1'});
    });

    test('openDelete sets deleteTarget / closeDelete clears it (error retained during exit)', () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        // 1. openDelete sets target, no error yet
        act(() => {
            result.current.openDelete(mockFloorMap);
        });
        expect(result.current.deleteTarget).toEqual(mockFloorMap);
        expect(result.current.deleteError).toBeNull();

        // 2. Simulate a guard error (in-use floor map rejection)
        act(() => {
            result.current.handleDelete('map-1');
        });
        const guardError = new Error(
            'This floor map cannot be deleted because it is already in use by events.'
        );
        act(() => {
            deleteOptions.onError?.(guardError);
        });
        expect(result.current.deleteError).toBe(
            'This floor map cannot be deleted because it is already in use by events.'
        );

        // 3. closeDelete clears target but RETAINS error — prevents confirm-view
        // flash during MUI Dialog exit animation (mirrors closeEdit pattern).
        act(() => {
            result.current.closeDelete();
        });
        expect(result.current.deleteTarget).toBeNull();
        expect(result.current.deleteError).toBe(
            'This floor map cannot be deleted because it is already in use by events.'
        );

        // 4. Next openDelete clears stale error and sets new target
        act(() => {
            result.current.openDelete(mockFloorMap);
        });
        expect(result.current.deleteTarget).toEqual(mockFloorMap);
        expect(result.current.deleteError).toBeNull();
    });

    test('handleDelete on rejection sets deleteError to the guard message and keeps dialog open', () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.openDelete(mockFloorMap);
        });
        expect(result.current.deleteTarget).toEqual(mockFloorMap);

        act(() => {
            result.current.handleDelete('map-1');
        });

        // Mutation receives the expected payload scoped to the active venue.
        expect(mockDeleteMutate).toHaveBeenCalledWith(
            {venueId: 'venue-1', mapId: 'map-1'},
            expect.anything()
        );

        const guardError = new Error(
            'This floor map cannot be deleted because it is already in use by events.'
        );

        act(() => {
            deleteOptions.onError?.(guardError);
        });

        expect(result.current.deleteError).toBe(
            'This floor map cannot be deleted because it is already in use by events.'
        );
        // Dialog stays open — the in-use target is NOT cleared on rejection.
        expect(result.current.deleteTarget).toEqual(mockFloorMap);
    });

    test('handleDelete on success clears deleteTarget and sets successMessage', () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.openDelete(mockFloorMap);
        });

        act(() => {
            result.current.handleDelete('map-1');
        });

        act(() => {
            deleteOptions.onSuccess?.();
        });

        expect(result.current.deleteTarget).toBeNull();
        expect(result.current.successMessage).toBe('Floor map deleted successfully');
    });
});
