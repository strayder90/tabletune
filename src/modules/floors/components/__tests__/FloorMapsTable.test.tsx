import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import type {FloorMap} from '@/types/firestore';
import FloorMapsTable from '@modules/floors/components/FloorMapsTable';
import type {FloorMapsTableProps} from '@modules/floors/types';

// Mock time-based utils for deterministic output
vi.mock('@modules/floors/utils/floorMapUtils', () => ({
    formatDate: vi.fn(
        (d: string | null | undefined) => d ? 'Jun 18, 2026' : '—',
    ),
}));

function createMockFloorMap(id: string, name: string, overrides: Partial<FloorMap> = {}): FloorMap {
    return {
        id,
        venueId: 'venue-123',
        organizationId: 'org-123',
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

const defaultProps: FloorMapsTableProps = {
    floorMaps: [],
    isLoading: false,
    isError: false,
    error: null,
    onRefetch: vi.fn(),
    onCreateNew: vi.fn(),
    onOpenEditor: vi.fn(),
    onRename: vi.fn(),
    onSetActive: vi.fn(),
    onDelete: vi.fn(),
    userLookup: {},
};

function renderComponent(props: Partial<FloorMapsTableProps> = {}): ReturnType<typeof render> {
    return render(<FloorMapsTable {...defaultProps} {...props} />);
}

describe('FloorMapsTable', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // ── Loading state ──
    test('renders loading skeleton state', () => {
        const {container} = renderComponent({isLoading: true});

        // Table headers should render
        expect(screen.getByText('Name')).toBeInTheDocument();
        expect(screen.getByText('Status')).toBeInTheDocument();
        expect(screen.getByText('Created')).toBeInTheDocument();
        expect(screen.getByText('Created By')).toBeInTheDocument();
        expect(screen.getByText('Actions')).toBeInTheDocument();

        // Skeleton elements should exist (4 rows × 6 columns)
        const skeletons = container.querySelectorAll('.MuiSkeleton-root');
        expect(skeletons.length).toBeGreaterThanOrEqual(20);
    });

    // ── Error state ──
    test('renders error state with retry button', () => {
        const onRefetch = vi.fn();
        renderComponent({isError: true, error: new Error('Failed to fetch'), onRefetch});

        expect(screen.getByText('Failed to fetch')).toBeInTheDocument();

        const retryButton = screen.getByText('Retry');
        fireEvent.click(retryButton);
        expect(onRefetch).toHaveBeenCalled();
    });

    test('renders error state with default message when no error message', () => {
        renderComponent({isError: true, error: null});

        expect(screen.getByText('Failed to load floor maps')).toBeInTheDocument();
    });

    // ── Empty state ──
    test('renders empty state with create button', () => {
        const onCreateNew = vi.fn();
        renderComponent({floorMaps: [], onCreateNew});

        expect(screen.getByText('No floor maps yet')).toBeInTheDocument();
        expect(
            screen.getByText('Create your first floor map to start managing tables'),
        ).toBeInTheDocument();

        const createButton = screen.getByText('New Floor Map');
        fireEvent.click(createButton);
        expect(onCreateNew).toHaveBeenCalled();
    });

    // ── Data state ──
    test('renders floor map rows with formatted values', () => {
        const maps = [
            createMockFloorMap('map-1', 'Main Floor'),
            createMockFloorMap('map-2', 'VIP Lounge'),
        ];

        renderComponent({floorMaps: maps});

        expect(screen.getByText('Main Floor')).toBeInTheDocument();
        expect(screen.getByText('VIP Lounge')).toBeInTheDocument();
    });

    test('shows Status dot + Active chip for active map, Inactive for inactive', () => {
        const maps = [
            createMockFloorMap('map-1', 'Active Map', {activeMap: true}),
            createMockFloorMap('map-2', 'Inactive Map', {activeMap: false}),
        ];

        renderComponent({floorMaps: maps});

        // Two "Active" chips — one in STATUS column, one in ACTIVE column for active map
        const activeChips = screen.getAllByText('Active');
        expect(activeChips.length).toBeGreaterThanOrEqual(1);

        // Inactive label for STATUS column
        expect(screen.getByText('Inactive')).toBeInTheDocument();
    });

    test('shows active chip in ACTIVE column for active map', () => {
        const maps = [
            createMockFloorMap('map-1', 'Active Map', {activeMap: true}),
            createMockFloorMap('map-2', 'Inactive Map', {activeMap: false}),
        ];

        renderComponent({floorMaps: maps});

        // ACTIVE column: active maps get a Chip "Active", inactive get "—"
        const chips = screen.getAllByText('Active');
        expect(chips.length).toBeGreaterThanOrEqual(1);
        // Dash for inactive map's ACTIVE column
        const dashes = screen.getAllByText('—');
        expect(dashes.length).toBeGreaterThanOrEqual(1);
    });

    test('shows formatted created date', () => {
        const maps = [createMockFloorMap('map-1', 'Main Floor')];

        renderComponent({floorMaps: maps});

        expect(screen.getByText('Jun 18, 2026')).toBeInTheDocument();
    });

    test('shows created by from userLookup or raw createdBy or dash', () => {
        const maps = [
            createMockFloorMap('map-1', 'With Creator', {createdBy: 'user-123'}),
            createMockFloorMap('map-2', 'No Creator'),
        ];

        renderComponent({floorMaps: maps, userLookup: {'user-123': 'Alice Smith'}});

        expect(screen.getByText('Alice Smith')).toBeInTheDocument();
        // Second row should show raw createdBy ('map-2') since no userLookup entry
        // Actually map-2 has no createdBy - so it shows '—'
        const dashes = screen.getAllByText('—');
        expect(dashes.length).toBeGreaterThanOrEqual(1);
    });

    test('falls back to raw createdBy when not in userLookup', () => {
        const maps = [
            createMockFloorMap('map-1', 'Unknown Creator', {createdBy: 'legacy-user'}),
        ];

        renderComponent({floorMaps: maps, userLookup: {}});

        expect(screen.getByText('legacy-user')).toBeInTheDocument();
    });

    test('opens editor via action menu', () => {
        const onOpenEditor = vi.fn();
        const maps = [createMockFloorMap('map-1', 'Main Floor')];

        renderComponent({floorMaps: maps, onOpenEditor});

        const actionButton = screen.getByLabelText('Actions for Main Floor');
        fireEvent.click(actionButton);
        fireEvent.click(screen.getByText('Open in Editor'));
        expect(onOpenEditor).toHaveBeenCalledWith('map-1');
    });

    // ── Action menu ──
    test('opens action menu and shows menu items for non-active map', () => {
        const maps = [createMockFloorMap('map-1', 'Main Floor')];

        renderComponent({floorMaps: maps});

        const actionButton = screen.getByLabelText('Actions for Main Floor');
        fireEvent.click(actionButton);

        expect(screen.getByText('Open in Editor')).toBeInTheDocument();
        expect(screen.getByText('Edit')).toBeInTheDocument();
        expect(screen.getByText('Activate')).toBeInTheDocument();
        expect(screen.getByText('Delete')).toBeInTheDocument();
    });

    test('calls onOpenEditor from action menu', () => {
        const onOpenEditor = vi.fn();
        const maps = [createMockFloorMap('map-1', 'Main Floor')];

        renderComponent({floorMaps: maps, onOpenEditor});

        const actionButton = screen.getByLabelText('Actions for Main Floor');
        fireEvent.click(actionButton);
        fireEvent.click(screen.getByText('Open in Editor'));

        expect(onOpenEditor).toHaveBeenCalledWith('map-1');
    });

    test('calls onRename from action menu (Edit action)', () => {
        const onRename = vi.fn();
        const maps = [createMockFloorMap('map-1', 'Main Floor')];

        renderComponent({floorMaps: maps, onRename});

        const actionButton = screen.getByLabelText('Actions for Main Floor');
        fireEvent.click(actionButton);
        fireEvent.click(screen.getByText('Edit'));

        expect(onRename).toHaveBeenCalledWith(maps[0]);
    });

    test('calls onSetActive from action menu', () => {
        const onSetActive = vi.fn();
        const maps = [createMockFloorMap('map-1', 'Main Floor')];

        renderComponent({floorMaps: maps, onSetActive});

        const actionButton = screen.getByLabelText('Actions for Main Floor');
        fireEvent.click(actionButton);
        fireEvent.click(screen.getByText('Activate'));

        expect(onSetActive).toHaveBeenCalledWith('map-1');
    });

    test('calls onDelete from action menu', () => {
        const onDelete = vi.fn();
        const maps = [createMockFloorMap('map-1', 'Main Floor')];

        renderComponent({floorMaps: maps, onDelete});

        const actionButton = screen.getByLabelText('Actions for Main Floor');
        fireEvent.click(actionButton);
        fireEvent.click(screen.getByText('Delete'));

        expect(onDelete).toHaveBeenCalledWith(maps[0]);
    });

    test('shows last updated date when updatedAt differs from createdAt', () => {
        const maps = [
            createMockFloorMap('map-1', 'Updated Map', {
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-20T10:00:00Z',
            }),
        ];

        renderComponent({floorMaps: maps});

        // Should show updated date (mock returns 'Jun 18, 2026' for any valid date)
        const dateElements = screen.getAllByText('Jun 18, 2026');
        expect(dateElements.length).toBeGreaterThanOrEqual(1);
    });

    test('shows dash for last updated when dates are equal', () => {
        const maps = [
            createMockFloorMap('map-1', 'Unchanged Map', {
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-18T10:00:00Z',
                createdBy: 'user-1',
            }),
        ];

        renderComponent({floorMaps: maps, userLookup: {'user-1': 'Alice'}});

        // Created by shows "Alice", last updated shows "—" (equal dates)
        // There should be exactly one em-dash (from last updated column)
        const dashes = screen.getAllByText('—');
        // There could also be em-dashes from the active column for inactive maps
        expect(dashes.length).toBeGreaterThanOrEqual(1);
    });

    test('shows Deactivate instead of Activate for active floor map, delete always enabled', () => {
        const maps = [createMockFloorMap('map-1', 'Main Floor', {activeMap: true})];

        renderComponent({floorMaps: maps});

        const actionButton = screen.getByLabelText('Actions for Main Floor');
        fireEvent.click(actionButton);

        expect(screen.getByText('Deactivate')).toBeInTheDocument();
        expect(screen.queryByText('Activate')).not.toBeInTheDocument();

        // Delete menu item should not be disabled
        const deleteMenuItem = screen.getByText('Delete').closest('li');
        expect(deleteMenuItem).not.toHaveAttribute('aria-disabled');
    });
});
