import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import type {FloorMap, FloorMapUsageEvent} from '@/types/firestore';

// ── Mocks ──
const {mockCreateMutate, mockUpdateMutate, mockSetActiveMutate, mockDeleteMutate} = vi.hoisted(() => ({
    mockCreateMutate: vi.fn(),
    mockUpdateMutate: vi.fn(),
    mockSetActiveMutate: vi.fn(),
    mockDeleteMutate: vi.fn(),
}));

const mockSelectUser = vi.hoisted(() => vi.fn());

const mockGetFloorMapUsage = vi.hoisted(() => vi.fn());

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

vi.mock('@/services/floorMaps', () => ({
    getFloorMapUsage: mockGetFloorMapUsage,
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

    function createInUseError(): Error {
        return Object.assign(
            new Error('This floor map cannot be deleted because it is already in use by events.'),
            {code: 'floor-map-in-use'}
        );
    }

    const usageEntry: FloorMapUsageEvent = {
        eventId: 'evt-1',
        eventName: 'Alpha Bash',
        referenceType: 'direct',
        isOrphan: false,
    };

    test('in-use error fetches usage and sets deleteUsage', async () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.openDelete(mockFloorMap);
        });
        act(() => {
            result.current.handleDelete('map-1');
        });

        mockGetFloorMapUsage.mockResolvedValue([usageEntry]);

        act(() => {
            deleteOptions.onError?.(createInUseError());
        });
        await act(async () => {});

        expect(mockGetFloorMapUsage).toHaveBeenCalledWith('map-1');
        expect(result.current.deleteError).toBe(
            'This floor map cannot be deleted because it is already in use by events.'
        );
        expect(result.current.deleteUsage).toEqual([usageEntry]);
        // Dialog stays open — the in-use target is NOT cleared on rejection.
        expect(result.current.deleteTarget).toEqual(mockFloorMap);
    });

    test('generic error (no code) leaves deleteUsage untouched and shows deleteError', async () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.openDelete(mockFloorMap);
        });
        act(() => {
            result.current.handleDelete('map-1');
        });

        act(() => {
            deleteOptions.onError?.(new Error('Something exploded'));
        });
        await act(async () => {});

        expect(mockGetFloorMapUsage).not.toHaveBeenCalled();
        expect(result.current.deleteError).toBe('Something exploded');
        expect(result.current.deleteUsage).toBeNull();
    });

    test('openDelete clears stale deleteUsage from a previous in-use error', async () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        // Seed usage via an in-use error.
        act(() => {
            result.current.openDelete(mockFloorMap);
            result.current.handleDelete('map-1');
        });
        mockGetFloorMapUsage.mockResolvedValue([usageEntry]);
        act(() => {
            deleteOptions.onError?.(createInUseError());
        });
        await act(async () => {});
        expect(result.current.deleteUsage).toEqual([usageEntry]);

        // Reopening for the next delete resets the usage list.
        act(() => {
            result.current.openDelete(mockFloorMap);
        });
        expect(result.current.deleteUsage).toBeNull();
    });

    test('closeDelete retains deleteUsage but voids the in-flight usage claim', async () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.openDelete(mockFloorMap);
            result.current.handleDelete('map-1');
        });

        let resolveUsage!: (usage: FloorMapUsageEvent[]) => void;
        mockGetFloorMapUsage.mockReturnValue(
            new Promise<FloorMapUsageEvent[]>((resolve) => {
                resolveUsage = resolve;
            })
        );

        act(() => {
            deleteOptions.onError?.(createInUseError());
        });
        await act(async () => {});

        act(() => {
            result.current.closeDelete();
        });
        expect(result.current.deleteTarget).toBeNull();

        // The in-flight resolution is voided after close — no stale write.
        act(() => {
            resolveUsage([usageEntry]);
        });
        await act(async () => {});
        expect(result.current.deleteUsage).toBeNull();
    });

    test('closeDelete retains pre-populated deleteUsage (no clear on close)', async () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        // Seed usage via an in-use error.
        act(() => {
            result.current.openDelete(mockFloorMap);
            result.current.handleDelete('map-1');
        });
        mockGetFloorMapUsage.mockResolvedValue([usageEntry]);
        act(() => {
            deleteOptions.onError?.(createInUseError());
        });
        await act(async () => {});
        expect(result.current.deleteUsage).toEqual([usageEntry]);

        // closeDelete must NOT clear the populated usage list — it is retained
        // during the dialog exit animation (mirrors deleteError retention).
        act(() => {
            result.current.closeDelete();
        });
        expect(result.current.deleteUsage).toEqual([usageEntry]);
    });

    test('in-use error with usage fetch rejection keeps guard error and leaves deleteUsage null', async () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.openDelete(mockFloorMap);
            result.current.handleDelete('map-1');
        });

        mockGetFloorMapUsage.mockRejectedValue(new Error('usage fetch failed'));

        act(() => {
            deleteOptions.onError?.(createInUseError());
        });
        await act(async () => {});

        // Silent catch path: guard error message stays, no usage list populated,
        // no unhandled rejection (the awaited act would surface it).
        expect(mockGetFloorMapUsage).toHaveBeenCalledWith('map-1');
        expect(result.current.deleteError).toBe(
            'This floor map cannot be deleted because it is already in use by events.'
        );
        expect(result.current.deleteUsage).toBeNull();
    });

    test('stale in-flight usage resolution does not overwrite a newer delete', async () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        let resolveA!: (usage: FloorMapUsageEvent[]) => void;
        let resolveB!: (usage: FloorMapUsageEvent[]) => void;
        mockGetFloorMapUsage
            .mockReturnValueOnce(
                new Promise<FloorMapUsageEvent[]>((resolve) => {
                    resolveA = resolve;
                })
            )
            .mockReturnValueOnce(
                new Promise<FloorMapUsageEvent[]>((resolve) => {
                    resolveB = resolve;
                })
            );

        // Delete A → in-use error → usage fetch A in flight.
        act(() => {
            result.current.openDelete(mockFloorMap);
            result.current.handleDelete('map-a');
        });
        act(() => {
            deleteOptions.onError?.(createInUseError());
        });
        await act(async () => {});

        // Close → reopen → delete B → usage fetch B in flight.
        act(() => {
            result.current.closeDelete();
            result.current.openDelete(mockFloorMap);
            result.current.handleDelete('map-b');
        });
        act(() => {
            deleteOptions.onError?.(createInUseError());
        });
        await act(async () => {});

        expect(mockGetFloorMapUsage).toHaveBeenCalledTimes(2);

        // Resolve A (stale) — discarded, deleteUsage stays null.
        act(() => {
            resolveA([{...usageEntry, eventId: 'evt-a'}]);
        });
        await act(async () => {});
        expect(result.current.deleteUsage).toBeNull();

        // Resolve B (current) — applied.
        act(() => {
            resolveB([{...usageEntry, eventId: 'evt-b'}]);
        });
        await act(async () => {});
        expect(result.current.deleteUsage).toEqual([{...usageEntry, eventId: 'evt-b'}]);
    });

    test('stale in-flight usage resolution does not overwrite a newer delete when resolve order is reversed', async () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        let resolveA!: (usage: FloorMapUsageEvent[]) => void;
        let resolveB!: (usage: FloorMapUsageEvent[]) => void;
        mockGetFloorMapUsage
            .mockReturnValueOnce(
                new Promise<FloorMapUsageEvent[]>((resolve) => {
                    resolveA = resolve;
                })
            )
            .mockReturnValueOnce(
                new Promise<FloorMapUsageEvent[]>((resolve) => {
                    resolveB = resolve;
                })
            );

        // Delete A → in-use error → usage fetch A in flight.
        act(() => {
            result.current.openDelete(mockFloorMap);
            result.current.handleDelete('map-a');
        });
        act(() => {
            deleteOptions.onError?.(createInUseError());
        });
        await act(async () => {});

        // Close → reopen → delete B → usage fetch B in flight.
        act(() => {
            result.current.closeDelete();
            result.current.openDelete(mockFloorMap);
            result.current.handleDelete('map-b');
        });
        act(() => {
            deleteOptions.onError?.(createInUseError());
        });
        await act(async () => {});

        expect(mockGetFloorMapUsage).toHaveBeenCalledTimes(2);

        // Resolve B (current) FIRST — applied.
        act(() => {
            resolveB([{...usageEntry, eventId: 'evt-b'}]);
        });
        await act(async () => {});
        expect(result.current.deleteUsage).toEqual([{...usageEntry, eventId: 'evt-b'}]);

        // Resolve A (stale) LATER — discarded, deleteUsage still shows B.
        act(() => {
            resolveA([{...usageEntry, eventId: 'evt-a'}]);
        });
        await act(async () => {});
        expect(result.current.deleteUsage).toEqual([{...usageEntry, eventId: 'evt-b'}]);
    });
});
