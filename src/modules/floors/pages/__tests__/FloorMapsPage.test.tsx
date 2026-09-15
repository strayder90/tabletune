import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {Provider} from 'react-redux';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';

import type {FloorMap} from '@/types/firestore';
import FloorMapsPage from '@modules/floors/pages/FloorMapsPage';
import {login} from '@redux/authentication/AuthenticationSlice';
import {store} from '@redux/store';
import {ThemeProvider} from '@utils/mui';

const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

// ── Build default mock return for useFloorMaps ──
function buildMockUseFloorMapsOverrides(overrides: Record<string, unknown> = {}) {
    return {
        floorMapsQuery: {
            data: undefined,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        },
        isCreateOpen: false,
        renameTarget: null,
        deleteTarget: null,
        deleteUsage: null,
        isCreating: false,
        isRenaming: false,
        isDeleting: false,
        isSettingActive: false,
        createError: null,
        renameError: null,
        deleteError: null,
        setActiveError: null,
        openCreate: vi.fn(),
        closeCreate: vi.fn(),
        openRename: vi.fn(),
        closeRename: vi.fn(),
        openDelete: vi.fn(),
        closeDelete: vi.fn(),
        handleCreate: vi.fn(),
        handleRename: vi.fn(),
        handleDelete: vi.fn(),
        handleSetActive: vi.fn(),
        handleOpenEditor: vi.fn(),
        handleRetry: vi.fn(),
        successMessage: null,
        clearSuccessMessage: vi.fn(),
        clearSetActiveError: vi.fn(),

        // Edit mode
        userLookup: {},
        isEditOpen: false,
        editTarget: null,
        isUpdating: false,
        updateError: null,
        openEdit: vi.fn(),
        closeEdit: vi.fn(),
        handleUpdate: vi.fn(),
        ...overrides,
    };
}

const mockUseFloorMaps = vi.hoisted(() => vi.fn(() => buildMockUseFloorMapsOverrides()));

vi.mock('@modules/floors/hooks/useFloorMaps', () => ({
    useFloorMaps: mockUseFloorMaps,
}));

const mockUser = {uid: 'user-1', email: 'test@example.com', name: 'Test User'};

function createMockFloorMap(id: string, name: string, overrides: Partial<FloorMap> = {}): FloorMap {
    return {
        id,
        venueId: 'venue-1',
        organizationId: 'org-1',
        name,
        activeMap: false,
        canvasWidth: 1200,
        canvasHeight: 800,
        gridStep: 24,
        backgroundColor: '#333333',
        createdAt: '2026-06-18T10:00:00Z',
        updatedAt: '2026-06-18T10:00:00Z',
        ...overrides,
    };
}

function renderComponent(initialEntries: string[] = ['/']) {
    store.dispatch(login(mockUser));

    return render(
        <MemoryRouter initialEntries={initialEntries}>
            <Provider store={store}>
                <QueryClientProvider client={queryClient}>
                    <ThemeProvider>
                        <Routes>
                            <Route path='floor-maps/add' element={<FloorMapsPage />} />
                            <Route path='floor-maps/:floorMapId/edit' element={<FloorMapsPage />} />
                            <Route path='floor-maps' element={<FloorMapsPage />} />
                            <Route path='*' element={<FloorMapsPage />} />
                        </Routes>
                    </ThemeProvider>
                </QueryClientProvider>
            </Provider>
        </MemoryRouter>
    );
}

describe('FloorMapsPage', () => {
    const originalMatchMedia = window.matchMedia;

    function setMatchMedia(matches: boolean): void {
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
            matches,
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })) as unknown as typeof window.matchMedia;
    }

    beforeEach(() => {
        vi.clearAllMocks();
        mockUseFloorMaps.mockReturnValue(buildMockUseFloorMapsOverrides());
        // Default to desktop
        setMatchMedia(false);
    });

    afterEach(() => {
        window.matchMedia = originalMatchMedia;
    });

    // ── Loading state ──
    test('renders loading state', () => {
        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                floorMapsQuery: {
                    data: undefined,
                    isLoading: true,
                    isError: false,
                    error: null,
                    refetch: vi.fn(),
                },
            })
        );

        const {container} = renderComponent();

        expect(container.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
    });

    // ── Error state ──
    test('renders error state', () => {
        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                floorMapsQuery: {
                    data: undefined,
                    isLoading: false,
                    isError: true,
                    error: new Error('Failed to load'),
                    refetch: vi.fn(),
                },
            })
        );

        renderComponent();

        expect(screen.getByText('Unable to Load Floor Maps')).toBeInTheDocument();
    });

    test('calls handleRetry when retry button clicked in error state', () => {
        const handleRetry = vi.fn();
        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                floorMapsQuery: {
                    data: undefined,
                    isLoading: false,
                    isError: true,
                    error: new Error('Failed to load'),
                    refetch: vi.fn(),
                },
                handleRetry,
            })
        );

        renderComponent();

        const retryButton = screen.getByText('Retry');
        fireEvent.click(retryButton);

        expect(handleRetry).toHaveBeenCalled();
    });

    // ── Empty state ──
    test('renders empty state when no floor maps', () => {
        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                floorMapsQuery: {
                    data: [],
                    isLoading: false,
                    isError: false,
                    error: null,
                    refetch: vi.fn(),
                },
            })
        );

        renderComponent();

        expect(screen.getByText('No floor maps yet')).toBeInTheDocument();
        expect(screen.getByText('Floor Maps')).toBeInTheDocument();
    });

    // ── Desktop data state (table) ──
    test('renders title with floor maps data', () => {
        const floorMaps = [
            createMockFloorMap('f1', 'Main Floor'),
            createMockFloorMap('f2', 'VIP Lounge'),
        ];

        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                floorMapsQuery: {
                    data: floorMaps,
                    isLoading: false,
                    isError: false,
                    error: null,
                    refetch: vi.fn(),
                },
            })
        );

        renderComponent();

        expect(screen.getByText('Floor Maps')).toBeInTheDocument();
    });

    // ── Desktop data state (table) — table row text check ──
    test('renders table with floor map name', () => {
        const floorMaps = [
            createMockFloorMap('f1', 'Main Floor'),
        ];

        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                floorMapsQuery: {
                    data: floorMaps,
                    isLoading: false,
                    isError: false,
                    error: null,
                    refetch: vi.fn(),
                },
            })
        );

        renderComponent();

        // The FloorMapsTable component renders the name
        expect(screen.getByText('Main Floor')).toBeInTheDocument();
    });

    // ── Mobile data state (cards) ──
    test('renders mobile cards on small viewport', () => {
        setMatchMedia(true);

        const floorMaps = [
            createMockFloorMap('f1', 'Main Floor'),
            createMockFloorMap('f2', 'VIP Lounge'),
        ];

        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                floorMapsQuery: {
                    data: floorMaps,
                    isLoading: false,
                    isError: false,
                    error: null,
                    refetch: vi.fn(),
                },
            })
        );

        renderComponent();

        // Mobile cards render names
        const nameElements = screen.getAllByText(/Main Floor|VIP Lounge/);
        expect(nameElements.length).toBeGreaterThanOrEqual(2);

        // Should show action menus (MoreVert buttons = 2 cards)
        const actionButtons = screen.getAllByLabelText(/Actions for/);
        expect(actionButtons).toHaveLength(2);
    });

    test('renders title with single floor map', () => {
        const floorMaps = [
            createMockFloorMap('f1', 'Main Floor'),
        ];

        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                floorMapsQuery: {
                    data: floorMaps,
                    isLoading: false,
                    isError: false,
                    error: null,
                    refetch: vi.fn(),
                },
            })
        );

        renderComponent();

        expect(screen.getByText('Floor Maps')).toBeInTheDocument();
    });

    // ── URL-driven dialog state ──
    test('opens create dialog when at /floor-maps/add', () => {
        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                floorMapsQuery: {
                    data: [],
                    isLoading: false,
                    isError: false,
                    error: null,
                    refetch: vi.fn(),
                },
            })
        );

        renderComponent(['/floor-maps/add']);

        expect(screen.getByText('New Floor Map')).toBeInTheDocument();
    });

    test('opens edit dialog when at /floor-maps/:floorMapId/edit with valid ID', () => {
        const floorMap = createMockFloorMap('f1', 'Main Floor');

        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                floorMapsQuery: {
                    data: [floorMap],
                    isLoading: false,
                    isError: false,
                    error: null,
                    refetch: vi.fn(),
                },
            })
        );

        renderComponent(['/floor-maps/f1/edit']);

        expect(screen.getByText('Edit Floor Map')).toBeInTheDocument();
    });

    test('redirects to /floor-maps when floorMapId does not exist', () => {
        const floorMap = createMockFloorMap('f1', 'Main Floor');

        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                floorMapsQuery: {
                    data: [floorMap],
                    isLoading: false,
                    isError: false,
                    error: null,
                    refetch: vi.fn(),
                },
            })
        );

        renderComponent(['/floor-maps/invalid-id/edit']);

        // After redirect, should show floor maps list without edit dialog
        expect(screen.getByText('Floor Maps')).toBeInTheDocument();
        expect(screen.queryByText('Edit Floor Map')).not.toBeInTheDocument();
    });

    test('does not open create dialog at base /floor-maps route', () => {
        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                floorMapsQuery: {
                    data: [],
                    isLoading: false,
                    isError: false,
                    error: null,
                    refetch: vi.fn(),
                },
            })
        );

        renderComponent(['/floor-maps']);

        expect(screen.queryByText('New Floor Map')).not.toBeInTheDocument();
    });

    test('opens rename dialog when renameTarget is set', () => {
        const floorMap = createMockFloorMap('f1', 'Main Floor');

        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                renameTarget: floorMap,
                floorMapsQuery: {
                    data: [floorMap],
                    isLoading: false,
                    isError: false,
                    error: null,
                    refetch: vi.fn(),
                },
            })
        );

        renderComponent();

        expect(screen.getByText('Rename Floor Map')).toBeInTheDocument();
    });

    test('opens delete dialog when deleteTarget is set', () => {
        const floorMap = createMockFloorMap('f1', 'Main Floor');

        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                deleteTarget: floorMap,
                floorMapsQuery: {
                    data: [floorMap],
                    isLoading: false,
                    isError: false,
                    error: null,
                    refetch: vi.fn(),
                },
            })
        );

        renderComponent();

        expect(screen.getByText('Delete Floor Map?')).toBeInTheDocument();
    });

    test('passes deleteUsage to DeleteFloorMapDialog as usageEvents', () => {
        const floorMap = createMockFloorMap('f1', 'Main Floor');

        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                deleteTarget: floorMap,
                deleteError: 'This floor map cannot be deleted because it is already in use by events.',
                deleteUsage: [
                    {
                        eventId: 'evt-1',
                        eventName: 'Alpha Bash',
                        referenceType: 'direct',
                        isOrphan: false,
                    },
                ],
                floorMapsQuery: {
                    data: [floorMap],
                    isLoading: false,
                    isError: false,
                    error: null,
                    refetch: vi.fn(),
                },
            })
        );

        renderComponent();

        // Wiring: DeleteFloorMapDialog receives usageEvents={deleteUsage} and
        // renders the used-by list in the in-use error branch.
        expect(screen.getByText('Used by events (1):')).toBeInTheDocument();
        expect(screen.getByText('Alpha Bash')).toBeInTheDocument();
    });

    test('shows success snackbar when successMessage is set', () => {
        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                successMessage: 'Floor map created successfully',
                floorMapsQuery: {
                    data: [],
                    isLoading: false,
                    isError: false,
                    error: null,
                    refetch: vi.fn(),
                },
            })
        );

        renderComponent();

        expect(screen.getByText('Floor map created successfully')).toBeInTheDocument();
    });

    test('shows setActiveError snackbar when setActiveError is set', () => {
        mockUseFloorMaps.mockReturnValue(
            buildMockUseFloorMapsOverrides({
                setActiveError: 'Failed to set active map',
                floorMapsQuery: {
                    data: [],
                    isLoading: false,
                    isError: false,
                    error: null,
                    refetch: vi.fn(),
                },
            })
        );

        renderComponent();

        expect(screen.getByText('Failed to set active map')).toBeInTheDocument();
    });
});
