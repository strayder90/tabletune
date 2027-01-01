import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import type {FloorMap, FloorMapUsageEvent} from '@/types/firestore';
import {floorMapKeys} from '@/hooks/queryKeys';
import {useFloorMaps} from '@modules/floors/hooks/useFloorMaps';
import {createPermissionGate, createRoleGate} from '@/testing/permissionGate';

// ── Mocks ──
const {mockDuplicateMutate, mockCreateMutate, mockUpdateMutate, mockSetActiveMutate, mockDeleteMutate} = vi.hoisted(() => ({
    mockCreateMutate: vi.fn(),
    mockDuplicateMutate: vi.fn(),
    mockUpdateMutate: vi.fn(),
    mockSetActiveMutate: vi.fn(),
    mockDeleteMutate: vi.fn(),
}));

const mockSelectUser = vi.hoisted(() => vi.fn());
const importPlan = vi.hoisted(() => vi.fn());
const permissions = vi.hoisted(() => vi.fn());

vi.mock('@/services/floorPlanPersistence', () => ({importFloorPlan: importPlan}));
vi.mock('@/hooks/permissions.hooks', () => ({usePermissionGate: permissions}));

const mockGetFloorMapUsage = vi.hoisted(() => vi.fn());

// ── Active venue + org-scoped query ──
// Both are captured as spies (rather than fixed factory returns) so the
// org-resolution window can be driven per test: see the "ORG SCOPE" suite at
// the bottom of this file.
const mockUseActiveVenue = vi.hoisted(() => vi.fn());
const mockUseFloorMapsByVenue = vi.hoisted(() => vi.fn());
const mockUseUsersByOrganization = vi.hoisted(() => vi.fn());

/** A settled active venue, with a RESOLVED organization (the owner's uid). */
function resolvedActiveVenue(overrides: Record<string, unknown> = {}) {
    return {
        id: 'venue-1',
        name: 'Venue 1',
        organizationId: 'org-1',
        isLoading: false,
        venuesError: false,
        // Resolved org ⇒ the list settled successfully.
        venuesResolved: true,
        venues: [{id: 'venue-1', name: 'Venue 1'}],
        ...overrides,
    };
}

/** A disabled-query result — what TanStack v5 reports for `enabled: false`. */
function disabledFloorMapQuery(overrides: Record<string, unknown> = {}) {
    return {
        data: undefined,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
        ...overrides,
    };
}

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

const mockNavigate = vi.hoisted(() => vi.fn());

vi.mock('react-router-dom', () => ({
    useNavigate: () => mockNavigate,
}));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => mockUseActiveVenue(),
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUsersByOrganization: (...args: unknown[]) => mockUseUsersByOrganization(...args),
}));

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useFloorMapsByVenue: (...args: unknown[]) => mockUseFloorMapsByVenue(...args),
    useDuplicateFloorMap: () => ({mutate: mockDuplicateMutate, isPending: false}),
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

const mockFloorMap: FloorMap = {
    id: 'map-1',
    venueId: 'venue-1',
    organizationId: 'org-1',
    name: 'Main Floor',
    activeMap: false,
    canvasWidth: 1200,
    canvasHeight: 800,
    gridStep: 24,
    backgroundColor: '#000000',
    createdAt: '2026-06-18T10:00:00Z',
    updatedAt: '2026-06-18T10:00:00Z',
};

/**
 * A fresh query client, optionally seeded with the venue+org-scoped cache entry
 * `handleSetActive` optimistically writes to.
 */
function createTestQueryClient(seed?: FloorMap[]): QueryClient {
    const queryClient = new QueryClient({
        defaultOptions: {queries: {retry: false}},
    });

    if (seed) {
        queryClient.setQueryData(floorMapKeys.byVenue('venue-1', 'org-1'), seed);
    }

    return queryClient;
}

function createWrapper(queryClient: QueryClient = createTestQueryClient()): ({children}: {children: React.ReactNode}) => React.JSX.Element {
    return function Wrapper({children}: {children: React.ReactNode}): React.JSX.Element {
        return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    };
}

describe('useFloorMaps', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        deleteOptions = {};
        mockSelectUser.mockReturnValue({uid: 'user-1'});
        permissions.mockReturnValue(createPermissionGate());
        // Settled-by-default venue/org, matching every pre-existing row in this
        // suite (which is about the delete/usage behaviour, not org resolution).
        mockUseActiveVenue.mockReturnValue(resolvedActiveVenue());
        mockUseFloorMapsByVenue.mockReturnValue(
            disabledFloorMapQuery({data: [], refetch: vi.fn()})
        );
        mockUseUsersByOrganization.mockReturnValue({data: [], isLoading: false, isError: false});
    });

    test('requires both create permissions and imports the layout into the active venue as an inactive copy', async () => {
        permissions.mockReturnValue(createRoleGate({resources: ['floors']}));
        const {result, rerender} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        expect(result.current.floorImport).toBeUndefined();
        permissions.mockReturnValue(createPermissionGate());
        rerender();
        const floor = {canvasWidth: 800, canvasHeight: 700, name: 'Old', backgroundColor: '#333333', gridStep: 24, structureElements: []};

        await act(async () => {
            await result.current.floorImport!.create({format: 'tabletune-floor-plan', version: 2, floor, tables: []}, 'New');
        });
        expect(importPlan).toHaveBeenCalledWith({...floor, name: 'New', venueId: 'venue-1', organizationId: 'org-1',
            createdBy: 'user-1', activeMap: false}, []);
        expect(result.current.successMessage).toContain('inactive');
    });

    test('duplicates under a free name and reports the inactive copy, or the reason it failed', () => {
        mockUseFloorMapsByVenue.mockReturnValue(disabledFloorMapQuery({data: [{name: 'Terrace'}, {name: 'terrace copy'}]}));
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => result.current.handleDuplicate({...mockFloorMap, name: 'Terrace'}));
        expect(mockDuplicateMutate).toHaveBeenCalledWith({mapId: 'map-1', name: 'Terrace copy 2', createdBy: 'user-1'}, expect.anything());
        const [, options] = mockDuplicateMutate.mock.calls[0];

        act(() => options.onSuccess());
        expect(result.current.successMessage).toBe('Created Terrace copy 2. The copy is inactive.');
        act(() => options.onError(new Error('Offline')));
        expect(result.current.setActiveError).toMatchObject({title: 'The floor map wasn’t created'});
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
        const guardError = Object.assign(new Error('x'), {code: 'floor-map-reserved'});
        act(() => {
            deleteOptions.onError?.(guardError);
        });
        expect(result.current.deleteError).toMatchObject({title: 'This floor map has reservations'});

        // 3. closeDelete clears target but RETAINS error — prevents confirm-view
        // flash during MUI Dialog exit animation (mirrors closeEdit pattern).
        act(() => {
            result.current.closeDelete();
        });
        expect(result.current.deleteTarget).toBeNull();
        expect(result.current.deleteError).toMatchObject({title: 'This floor map has reservations'});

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

        // Mutation receives the expected payload scoped to the active venue + org.
        expect(mockDeleteMutate).toHaveBeenCalledWith(
            {venueId: 'venue-1', mapId: 'map-1', organizationId: 'org-1'},
            expect.anything()
        );

        const guardError = Object.assign(new Error('x'), {code: 'floor-map-reserved'});

        act(() => {
            deleteOptions.onError?.(guardError);
        });

        expect(result.current.deleteError).toMatchObject({title: 'This floor map has reservations'});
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
        expect(result.current.deleteError).toMatchObject({title: 'This floor map is still in use'});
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
        expect(result.current.deleteError).toMatchObject({title: 'The floor map wasn’t deleted'});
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
        expect(result.current.deleteError).toMatchObject({title: 'This floor map is still in use'});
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

    // ── ORG SCOPE (ISSUE-1 regression) ──
    //
    // The rules gate the floor map read on `resource.data.organizationId`, and
    // the organization is the ACTIVE VENUE's owner uid. For an org-assigned
    // team member (manager / hostess / staff) that owner uid is NOT `user.uid`,
    // so falling back to the operator's own uid issued a cross-tenant
    // org-scoped query on a cold load (hard refresh) — before `useActiveVenue()`
    // had resolved — and Firestore DENIED it. Client-side navigation only
    // appeared to work because the query was already cached.
    //
    // These rows pin the two halves of the fix:
    //   1. the org comes from `useActiveVenue()` ALONE — never a user-uid
    //      fallback — so the query waits instead of querying the wrong tenant;
    //   2. the org-resolution window reports `isLoading === true` (a loader),
    //      not TanStack v5's false-isLoading-on-a-disabled-query (which rendered
    //      as the EMPTY state), while a FAILED venue read stays settled so the
    //      page can surface an error instead of spinning forever.

    /**
     * The org actually handed to the org-scoped query on its last invocation.
     *
     * Reading the arg (rather than the query's return value) is the assertion
     * that matters: it is the value Firestore would have been asked to filter
     * on, and the cross-tenant bug lived exactly there.
     */
    function lastQueryOrg(): unknown {
        const args = mockUseFloorMapsByVenue.mock.calls.at(-1) as [unknown, unknown] | undefined;

        return args?.[1];
    }

    test('given an org-assigned team member on a cold load, when the org is unresolved, then the org-scoped query is NOT run against the signed-in user uid', () => {
        // The operator is a MANAGER / HOSTESS / STAFF member: their uid is NOT
        // the organization (the venue owner's uid).
        mockSelectUser.mockReturnValue({uid: 'team-member-uid'});
        mockUseActiveVenue.mockReturnValue(resolvedActiveVenue({
            organizationId: undefined,
            isLoading: true,
            // Still resolving: the profile/venue reads are in flight.
            venuesResolved: false,
        }));

        renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        // The org is `undefined` — which is what makes the real hook's
        // `enabled: !!venueId && !!organizationId` disable itself — and crucially
        // it is NEVER the signed-in user's uid.
        expect(mockUseFloorMapsByVenue).toHaveBeenCalledWith('venue-1', undefined);
        expect(lastQueryOrg()).toBeUndefined();
        expect(mockUseFloorMapsByVenue).not.toHaveBeenCalledWith('venue-1', 'team-member-uid');
        expect(mockUseFloorMapsByVenue).not.toHaveBeenCalledWith(
            'venue-1',
            expect.any(String)
        );
    });

    test('given an org-assigned team member on a cold load, when the org is unresolved, then the hook reports a loader rather than an error or the empty state', () => {
        mockSelectUser.mockReturnValue({uid: 'team-member-uid'});
        mockUseActiveVenue.mockReturnValue(resolvedActiveVenue({
            organizationId: undefined,
            isLoading: true,
            // Still resolving: the profile/venue reads are in flight.
            venuesResolved: false,
        }));
        // TanStack v5 reports isLoading === false for a DISABLED query.
        mockUseFloorMapsByVenue.mockReturnValue(disabledFloorMapQuery());

        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        expect(result.current.floorMapsQuery.isLoading).toBe(true);
        expect(result.current.floorMapsQuery.isError).toBe(false);
        expect(result.current.floorMapsQuery.error).toBeNull();
        // No data yet, so a page that gated on data would show the EMPTY state.
        expect(result.current.floorMapsQuery.data).toBeUndefined();
    });

    test('given an org-assigned team member, when the org resolves, then the query runs with exactly that org', () => {
        mockSelectUser.mockReturnValue({uid: 'team-member-uid'});
        mockUseActiveVenue.mockReturnValue(resolvedActiveVenue({organizationId: 'owner-uid'}));

        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        expect(mockUseFloorMapsByVenue).toHaveBeenCalledWith('venue-1', 'owner-uid');
        // Not the operator's own uid — the org is the VENUE's owner uid.
        expect(mockUseFloorMapsByVenue).not.toHaveBeenCalledWith('venue-1', 'team-member-uid');
        expect(result.current.floorMapsQuery.isLoading).toBe(false);
    });

    test('given the org resolves after a cold load, when the hook re-renders, then the query switches to the resolved org and clears the loader', () => {
        mockSelectUser.mockReturnValue({uid: 'team-member-uid'});
        mockUseActiveVenue.mockReturnValue(resolvedActiveVenue({
            organizationId: undefined,
            isLoading: true,
            // Still resolving: the profile/venue reads are in flight.
            venuesResolved: false,
        }));

        const {result, rerender} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        expect(lastQueryOrg()).toBeUndefined();
        expect(result.current.floorMapsQuery.isLoading).toBe(true);

        // The venue read settles.
        mockUseActiveVenue.mockReturnValue(resolvedActiveVenue({organizationId: 'owner-uid'}));
        rerender();

        expect(lastQueryOrg()).toBe('owner-uid');
        expect(result.current.floorMapsQuery.isLoading).toBe(false);
    });

    test('given an OWNER whose venue resolves the org, then the query behaves identically — no special-casing by role', () => {
        // For an owner `user.uid` HAPPENS to equal the org. The fix must not
        // read that coincidence as permission to skip the resolution window.
        mockSelectUser.mockReturnValue({uid: 'owner-uid'});
        mockUseActiveVenue.mockReturnValue(resolvedActiveVenue({organizationId: 'owner-uid'}));

        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        expect(mockUseFloorMapsByVenue).toHaveBeenCalledWith('venue-1', 'owner-uid');
        expect(result.current.floorMapsQuery.isLoading).toBe(false);
    });

    test('given an OWNER on a cold load, when the org is unresolved, then the query still waits instead of substituting the owner uid', () => {
        mockSelectUser.mockReturnValue({uid: 'owner-uid'});
        mockUseActiveVenue.mockReturnValue(resolvedActiveVenue({
            organizationId: undefined,
            isLoading: true,
            // Still resolving: the profile/venue reads are in flight.
            venuesResolved: false,
        }));

        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        expect(lastQueryOrg()).toBeUndefined();
        expect(result.current.floorMapsQuery.isLoading).toBe(true);
    });

    test('given the venue list RESOLVED but is legitimately EMPTY, then the hook is settled — not an endless loader', () => {
        // A staff member whose `venueIds` is `[]`/missing: `useVenuesByIds` is
        // DISABLED (`enabled: venueIds.length > 0`), and a disabled v5 query
        // reports `data === undefined`, `isError === false` AND
        // `isLoading === false`. Gating the loader on `venuesError` therefore
        // matched "no error" and left this user on `<LoadingSpinner/>` forever,
        // with no error, no retry and no escape. Resolved-and-empty is SETTLED.
        mockSelectUser.mockReturnValue({uid: 'team-member-uid'});
        mockUseActiveVenue.mockReturnValue(
            resolvedActiveVenue({
                id: undefined,
                name: undefined,
                organizationId: undefined,
                isLoading: false,
                venuesError: false,
                venuesResolved: true,
                venues: [],
            })
        );
        mockUseFloorMapsByVenue.mockReturnValue(disabledFloorMapQuery());

        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        expect(result.current.floorMapsQuery.isLoading).toBe(false);
        expect(result.current.floorMapsQuery.isError).toBe(false);
        expect(result.current.floorMapsQuery.error).toBeNull();
        // Not a venue-read failure either — the page may render its empty state.
        expect(result.current.venuesError).toBe(false);
    });

    test('given the venue read FAILED and no org resolved, then the hook is NOT an endless pending loader', () => {
        mockSelectUser.mockReturnValue({uid: 'team-member-uid'});
        mockUseActiveVenue.mockReturnValue(
            resolvedActiveVenue({
                id: undefined,
                name: undefined,
                organizationId: undefined,
                isLoading: false,
                venuesError: true,
                venuesResolved: false,
                venues: [],
            })
        );
        mockUseFloorMapsByVenue.mockReturnValue(disabledFloorMapQuery());

        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        // A FAILED read is SETTLED: the page must be free to surface its error
        // rather than spin forever.
        expect(result.current.floorMapsQuery.isLoading).toBe(false);
        expect(result.current.floorMapsQuery.isError).toBe(false);
        expect(result.current.floorMapsQuery.error).toBeNull();
        // ...and the failure is REPORTED, so the page can tell "could not read"
        // from "resolved, nothing here" and render a retry instead of the empty
        // state's Add Floor CTA.
        expect(result.current.venuesError).toBe(true);
    });

    test('given the venue read FAILED and no org resolved, then a stale query error is surfaced instead of being masked as loading', () => {
        mockSelectUser.mockReturnValue({uid: 'team-member-uid'});
        mockUseActiveVenue.mockReturnValue(
            resolvedActiveVenue({organizationId: undefined, venuesError: true})
        );
        const staleError = new Error('previous request failed');
        mockUseFloorMapsByVenue.mockReturnValue(
            disabledFloorMapQuery({isError: true, error: staleError})
        );

        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        expect(result.current.floorMapsQuery.isLoading).toBe(false);
        expect(result.current.floorMapsQuery.isError).toBe(true);
        expect(result.current.floorMapsQuery.error).toBe(staleError);
    });

    test('given an unresolved org, when create is attempted, then the write fails closed rather than scoping to an empty org', () => {
        mockUseActiveVenue.mockReturnValue(resolvedActiveVenue({organizationId: undefined}));

        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleCreate({
                name: 'Main Floor',
                canvasWidth: 1200,
                canvasHeight: 800,
                gridStep: 24,
                backgroundColor: '#333333',
            });
        });

        expect(mockCreateMutate).not.toHaveBeenCalled();
    });

    test('given a resolved org, when create is attempted, then the mutation carries that org', () => {
        mockUseActiveVenue.mockReturnValue(resolvedActiveVenue({organizationId: 'owner-uid'}));

        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleCreate({
                name: '  Main Floor  ',
                canvasWidth: 1200,
                canvasHeight: 800,
                gridStep: 24,
                backgroundColor: '',
            });
        });

        expect(mockCreateMutate).toHaveBeenCalledWith(
            expect.objectContaining({
                venueId: 'venue-1',
                organizationId: 'owner-uid',
                name: 'Main Floor',
                // Empty background falls back rather than persisting ''.
                backgroundColor: '#333333',
            }),
            expect.anything()
        );
    });

    test('given a resolved org, when the creator lookup runs, then it is scoped to that same org', () => {
        mockUseActiveVenue.mockReturnValue(resolvedActiveVenue({organizationId: 'owner-uid'}));

        renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        expect(mockUseUsersByOrganization).toHaveBeenCalledWith('owner-uid');
    });

    test('given an unresolved org, when the creator lookup runs, then it waits for that org rather than using the signed-in user uid', () => {
        mockSelectUser.mockReturnValue({uid: 'team-member-uid'});
        mockUseActiveVenue.mockReturnValue(resolvedActiveVenue({organizationId: undefined}));

        renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        expect(mockUseUsersByOrganization).toHaveBeenCalledWith(undefined);
        expect(mockUseUsersByOrganization).not.toHaveBeenCalledWith('team-member-uid');
    });

    test('given users have resolved, then the edit-mode userLookup maps ids to full names', () => {
        mockUseActiveVenue.mockReturnValue(resolvedActiveVenue({organizationId: 'owner-uid'}));
        mockUseUsersByOrganization.mockReturnValue({
            data: [
                {id: 'user-1', firstName: 'Ada', lastName: 'Lovelace'},
                {id: 'user-2', firstName: 'Alan', lastName: 'Turing'},
            ],
            isLoading: false,
            isError: false,
        });

        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        expect(result.current.userLookup).toEqual({
            'user-1': 'Ada Lovelace',
            'user-2': 'Alan Turing',
        });
    });

    test('given users have NOT resolved, then the edit-mode userLookup is an empty map', () => {
        mockUseUsersByOrganization.mockReturnValue({data: undefined, isLoading: true, isError: false});

        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        expect(result.current.userLookup).toEqual({});
    });

    // ── Dialog state + CRUD handlers ──
    //
    // The delete/usage window above is the regression-critical part of this
    // hook; these rows cover the remaining surface so the hook as a whole is
    // exercised rather than one branch of it.

    /** The mutate options the hook handed to its mutation hook on last call. */
    function lastMutateOptions(mock: {mock: {calls: unknown[][]}}): {
        onSuccess?: () => void;
        onError?: (error: Error) => void;
    } {
        return (mock.mock.calls.at(-1)?.[1] ?? {}) as {
            onSuccess?: () => void;
            onError?: (error: Error) => void;
        };
    }

    const formValues = {
        name: 'Main Floor',
        canvasWidth: 1200,
        canvasHeight: 800,
        gridStep: 24,
        backgroundColor: '#333333',
    };

    test('openCreate / closeCreate drive the create dialog and clear its error', () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.openCreate();
        });
        expect(result.current.isCreateOpen).toBe(true);

        act(() => {
            result.current.closeCreate();
        });
        expect(result.current.isCreateOpen).toBe(false);
    });

    test('openRename sets the target and closeRename clears it and its error', () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.openRename(mockFloorMap);
        });
        expect(result.current.renameTarget).toEqual(mockFloorMap);

        act(() => {
            result.current.closeRename();
        });
        expect(result.current.renameTarget).toBeNull();
        expect(result.current.renameError).toBeNull();
    });

    test('openEdit sets the edit target and closeEdit keeps it during the exit animation', () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.openEdit(mockFloorMap);
        });
        expect(result.current.isEditOpen).toBe(true);
        expect(result.current.editTarget).toEqual(mockFloorMap);

        act(() => {
            result.current.closeEdit();
        });
        expect(result.current.isEditOpen).toBe(false);
        // Retained: clearing it here would flash the create form while MUI Dialog
        // is still visible during its close transition.
        expect(result.current.editTarget).toEqual(mockFloorMap);
    });

    test('clearSuccessMessage and clearSetActiveError reset their feedback', () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.clearSuccessMessage();
            result.current.clearSetActiveError();
        });

        expect(result.current.successMessage).toBeNull();
        expect(result.current.setActiveError).toBeNull();
    });

    test('handleCreate on success closes the dialog and reports success', () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleCreate(formValues);
        });
        const onSuccess = vi.fn();

        act(() => {
            lastMutateOptions(mockCreateMutate).onSuccess?.();
            onSuccess();
        });

        expect(result.current.isCreateOpen).toBe(false);
        expect(result.current.successMessage).toBe('Floor map created successfully');
    });

    test('handleCreate on error keeps the dialog open and surfaces the message', () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.openCreate();
            result.current.handleCreate(formValues);
        });
        act(() => {
            lastMutateOptions(mockCreateMutate).onError?.(new Error('Create failed'));
        });

        expect(result.current.isCreateOpen).toBe(true);
        expect(result.current.createError).toMatchObject({title: 'The floor map wasn’t created'});
    });

    test('handleCreate runs its onSuccess callback when the caller supplies one', () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});
        const onSuccess = vi.fn();

        act(() => {
            result.current.handleCreate(formValues, onSuccess);
        });
        act(() => {
            lastMutateOptions(mockCreateMutate).onSuccess?.();
        });

        expect(onSuccess).toHaveBeenCalledOnce();
    });

    test('handleCreate with no venue or user falls back to empty scope fields rather than throwing', () => {
        mockSelectUser.mockReturnValue(null);
        mockUseActiveVenue.mockReturnValue(
            resolvedActiveVenue({id: undefined, organizationId: 'owner-uid'})
        );

        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleCreate(formValues);
        });

        expect(mockCreateMutate).toHaveBeenCalledWith(
            expect.objectContaining({venueId: '', createdBy: ''}),
            expect.anything()
        );
    });

    test('handleRename on success clears the target and reports success', () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.openRename(mockFloorMap);
            result.current.handleRename('map-1', '  VIP Lounge  ');
        });

        expect(mockUpdateMutate).toHaveBeenCalledWith(
            {mapId: 'map-1', data: {name: 'VIP Lounge'}},
            expect.anything()
        );

        act(() => {
            lastMutateOptions(mockUpdateMutate).onSuccess?.();
        });

        expect(result.current.renameTarget).toBeNull();
        expect(result.current.successMessage).toBe('Floor map renamed successfully');
    });

    test('handleRename on error surfaces the message', () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.openRename(mockFloorMap);
            result.current.handleRename('map-1', 'VIP Lounge');
        });
        act(() => {
            lastMutateOptions(mockUpdateMutate).onError?.(new Error('Rename failed'));
        });

        expect(result.current.renameError).toMatchObject({title: 'The floor wasn’t saved'});
        // Dialog stays open so the operator can correct and retry.
        expect(result.current.renameTarget).toEqual(mockFloorMap);
    });

    test('handleUpdate on success closes the edit dialog, clears the target and runs its callback', () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});
        const onSuccess = vi.fn();

        act(() => {
            result.current.openEdit(mockFloorMap);
            result.current.handleUpdate('map-1', {...formValues, name: 'Renamed'}, onSuccess);
        });

        expect(mockUpdateMutate).toHaveBeenCalledWith(
            {
                mapId: 'map-1',
                data: {
                    name: 'Renamed',
                    canvasWidth: 1200,
                    canvasHeight: 800,
                    gridStep: 24,
                    backgroundColor: '#333333',
                },
            },
            expect.anything()
        );

        act(() => {
            lastMutateOptions(mockUpdateMutate).onSuccess?.();
        });

        expect(result.current.isEditOpen).toBe(false);
        expect(result.current.editTarget).toBeNull();
        expect(result.current.successMessage).toBe('Floor map updated successfully');
        expect(onSuccess).toHaveBeenCalledOnce();
    });

    test('handleUpdate on error surfaces the message and keeps the edit dialog open', () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.openEdit(mockFloorMap);
            result.current.handleUpdate('map-1', {...formValues, name: 'Renamed'});
        });
        act(() => {
            lastMutateOptions(mockUpdateMutate).onError?.(new Error('Update failed'));
        });

        expect(result.current.updateError).toMatchObject({title: 'The floor wasn’t saved'});
        expect(result.current.isEditOpen).toBe(true);
    });

    test('handleSetActive makes the chosen floor the only main one at once and reports success', () => {
        const seeded = [mockFloorMap, {...mockFloorMap, id: 'map-2', activeMap: true}];
        const queryClient = createTestQueryClient(seeded);
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper(queryClient)});

        act(() => {
            result.current.handleSetActive('map-1', true);
        });

        expect(mockSetActiveMutate).toHaveBeenCalledWith(
            {venueId: 'venue-1', mapId: 'map-1', organizationId: 'org-1', isActive: true},
            expect.anything()
        );
        const cached = queryClient.getQueryData<FloorMap[]>(floorMapKeys.byVenue('venue-1', 'org-1'));
        expect(cached?.find((m) => m.id === 'map-1')?.activeMap).toBe(true);
        expect(cached?.find((m) => m.id === 'map-2')?.activeMap).toBe(false);

        act(() => {
            lastMutateOptions(mockSetActiveMutate).onSuccess?.();
        });
        expect(result.current.successMessage).toBe('Floor map status updated');
    });

    test('handleSetActive on error rolls the optimistic update back and surfaces the message', () => {
        const queryClient = createTestQueryClient([mockFloorMap]);
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper(queryClient)});

        act(() => {
            result.current.handleSetActive('map-1', true);
        });
        act(() => {
            lastMutateOptions(mockSetActiveMutate).onError?.(new Error('Toggle failed'));
        });

        expect(result.current.setActiveError).toMatchObject({title: 'The floor in use wasn’t changed'});
        const cached = queryClient.getQueryData<FloorMap[]>(floorMapKeys.byVenue('venue-1', 'org-1'));
        expect(cached?.find((m) => m.id === 'map-1')?.activeMap).toBe(false);
    });

    test('handleSetActive with an empty cache still fires, and a failure cannot roll back a snapshot that never existed', () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleSetActive('map-1', true);
        });

        // No cached list to flip: the optimistic updater bails on `!old`, so the
        // write still goes to Firestore (which is what actually flips the flag).
        expect(mockSetActiveMutate).toHaveBeenCalledWith(
            {venueId: 'venue-1', mapId: 'map-1', organizationId: 'org-1', isActive: true},
            expect.anything()
        );

        act(() => {
            lastMutateOptions(mockSetActiveMutate).onError?.(new Error('Toggle failed'));
        });

        // No `previous` snapshot exists, so there is nothing to restore — and the
        // failure must still surface.
        expect(result.current.setActiveError).toMatchObject({title: 'The floor in use wasn’t changed'});
    });

    test('handleSetActive with no venue and no org still scopes the mutation to empty strings', () => {
        mockUseActiveVenue.mockReturnValue(
            resolvedActiveVenue({id: undefined, organizationId: undefined})
        );

        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleSetActive('map-1', true);
        });

        // Optimistic write is skipped (no cache under that key), but the mutation
        // itself still fires — the rules refuse the write, which is the guard.
        expect(mockSetActiveMutate).toHaveBeenCalledWith(
            {venueId: '', mapId: 'map-1', organizationId: '', isActive: true},
            expect.anything()
        );
    });

    test('handleOpenEditor navigates to the floor editor for the map', () => {
        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleOpenEditor('map-1');
        });

        expect(mockNavigate).toHaveBeenCalledWith('/floor-maps/floors/map-1/edit');
    });

    test('handleRetry refetches the underlying floor maps query', () => {
        const refetch = vi.fn();
        mockUseFloorMapsByVenue.mockReturnValue(disabledFloorMapQuery({data: [], refetch}));

        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleRetry();
        });

        expect(refetch).toHaveBeenCalledOnce();
        expect(result.current.floorMapsQuery.refetch).toBe(refetch);
    });

    test('given the VENUE read failed, when retry is requested, then the venue list is refetched — not the disabled floor map query', () => {
        // The floor map query is disabled while the org is unknown, so retrying
        // it would be a no-op that left the operator stuck on the error state.
        const refetchVenues = vi.fn();
        const floorMapRefetch = vi.fn();
        mockUseActiveVenue.mockReturnValue(
            resolvedActiveVenue({
                id: undefined,
                name: undefined,
                organizationId: undefined,
                isLoading: false,
                venuesError: true,
                venuesResolved: false,
                refetchVenues,
                venues: [],
            })
        );
        mockUseFloorMapsByVenue.mockReturnValue(
            disabledFloorMapQuery({data: undefined, refetch: floorMapRefetch})
        );

        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.handleRetry();
        });

        expect(refetchVenues).toHaveBeenCalledOnce();
        expect(floorMapRefetch).not.toHaveBeenCalled();
    });

    test('given no venue resolved, when delete is attempted, then the mutation is still scoped to empty strings', () => {
        mockUseActiveVenue.mockReturnValue(
            resolvedActiveVenue({id: undefined, organizationId: undefined})
        );

        const {result} = renderHook(() => useFloorMaps(), {wrapper: createWrapper()});

        act(() => {
            result.current.openDelete(mockFloorMap);
            result.current.handleDelete('map-1');
        });

        expect(mockDeleteMutate).toHaveBeenCalledWith(
            {venueId: '', mapId: 'map-1', organizationId: ''},
            expect.anything()
        );
    });
});
