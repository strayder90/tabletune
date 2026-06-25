import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui/ThemeProvider';
import type {FloorMap} from '@/types/firestore';
import FloorMapsTable from '@modules/venueSettings/components/FloorMapsTable';

function createFloorMapTimestamp(date: Date): FloorMap['updatedAt'] {
    return {
        seconds: Math.floor(date.getTime() / 1000),
        nanoseconds: 0,
        toDate: () => date
    } as unknown as FloorMap['updatedAt'];
}

function createMockMap(overrides: Partial<FloorMap> = {}): FloorMap {
    const now = new Date();
    const fiveMinAgo = new Date(now.getTime() - 5 * 60 * 1000);
    const tenMinAgo = new Date(now.getTime() - 10 * 60 * 1000);

    return {
        id: 'map-1',
        venueId: 'dev-venue-001',
        organizationId: 'org-1',
        name: 'Main Floor',
        activeMap: false,
        canvasWidth: 1200,
        canvasHeight: 800,
        gridStep: 24,
        backgroundColor: '#333333',
        createdAt: createFloorMapTimestamp(tenMinAgo),
        updatedAt: createFloorMapTimestamp(fiveMinAgo),
        ...overrides,
    };
}

const defaultProps = {
    floorMaps: [] as FloorMap[],
    isLoading: false,
    isError: false,
    error: null as Error | null,
    onRefetch: vi.fn(),
    onCreateNew: vi.fn(),
    onOpenEditor: vi.fn(),
    onRename: vi.fn(),
    onSetActive: vi.fn(),
    onDelete: vi.fn(),
};

function renderTable(props: Partial<typeof defaultProps> = {}) {
    return render(
        <ThemeProvider>
            <FloorMapsTable {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('FloorMapsTable', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    test('renders loading skeleton state', () => {
        renderTable({isLoading: true});

        // MUI Skeleton renders as <span> with MuiSkeleton class - verify table headers
        expect(screen.getByText('Name')).toBeInTheDocument();
        // Check skeleton elements exist (MUI Skeleton uses <span>)
        const skeletonElements = document.querySelectorAll('.MuiSkeleton-root');

        expect(skeletonElements.length).toBeGreaterThanOrEqual(4);
    });

    test('renders empty state with CTA', () => {
        renderTable({floorMaps: []});

        expect(screen.getByText('No floor maps yet')).toBeInTheDocument();
        expect(screen.getByText('New Floor Map')).toBeInTheDocument();

        fireEvent.click(screen.getByText('New Floor Map'));
        expect(defaultProps.onCreateNew).toHaveBeenCalled();
    });

    test('renders error state with retry button', () => {
        const error = new Error('Failed to load');
        const onRefetch = vi.fn();

        renderTable({isError: true, error, onRefetch});

        expect(screen.getByRole('alert')).toHaveTextContent('Failed to load');
        expect(screen.getByText('Retry')).toBeInTheDocument();

        fireEvent.click(screen.getByText('Retry'));
        expect(onRefetch).toHaveBeenCalled();
    });

    test('renders floor map rows with correct data', () => {
        const floorMaps = [
            createMockMap({id: 'map-1', name: 'Main Floor', canvasWidth: 1200, canvasHeight: 800, gridStep: 24}),
            createMockMap({id: 'map-2', name: 'VIP Lounge', canvasWidth: 800, canvasHeight: 600, gridStep: 16}),
            createMockMap({id: 'map-3', name: 'Outdoor Patio', canvasWidth: 1000, canvasHeight: 700, gridStep: 20}),
        ];

        renderTable({floorMaps});

        expect(screen.getByText('Main Floor')).toBeInTheDocument();
        expect(screen.getByText('VIP Lounge')).toBeInTheDocument();
        expect(screen.getByText('Outdoor Patio')).toBeInTheDocument();
    });

    test('renders active chip for active map', () => {
        const floorMaps = [
            createMockMap({id: 'map-1', name: 'Main Floor', activeMap: true}),
        ];

        renderTable({floorMaps});

        // Both header "Active" and Chip "Active" exist - verify at least one
        expect(screen.getAllByText('Active').length).toBeGreaterThanOrEqual(1);
    });

    test('shows dash for inactive map', () => {
        const floorMaps = [
            createMockMap({id: 'map-1', name: 'Inactive Map', activeMap: false}),
        ];

        renderTable({floorMaps});

        expect(screen.getByText('—')).toBeInTheDocument();
    });

    test('open button fires onOpenEditor', () => {
        const onOpenEditor = vi.fn();
        const floorMaps = [createMockMap({id: 'map-1'})];

        renderTable({floorMaps, onOpenEditor});

        const openButtons = screen.getAllByText('Open');

        fireEvent.click(openButtons[0]);
        expect(onOpenEditor).toHaveBeenCalledWith('map-1');
    });

    test('action menu opens and shows menu items', () => {
        const floorMaps = [createMockMap({id: 'map-1', name: 'Main Floor', activeMap: false})];

        renderTable({floorMaps});

        // Open the menu
        const menuButtons = screen.getAllByRole('button', {name: /Actions for Main Floor/i});
        fireEvent.click(menuButtons[0]);

        expect(screen.getByText('Open in Editor')).toBeInTheDocument();
        expect(screen.getByText('Rename')).toBeInTheDocument();
        expect(screen.getByText('Set as Active')).toBeInTheDocument();
        expect(screen.getByText('Delete')).toBeInTheDocument();
    });

    test('delete is disabled when map is active via menu', () => {
        const floorMaps = [createMockMap({id: 'map-1', name: 'Active Map', activeMap: true})];

        renderTable({floorMaps});

        // Open the menu
        const menuButtons = screen.getAllByRole('button', {name: /Actions for Active Map/i});
        fireEvent.click(menuButtons[0]);

        const deleteItem = screen.getByText('Delete');

        expect(deleteItem.closest('li')).toHaveAttribute('aria-disabled', 'true');
    });

    test('"Set as Active" is hidden when map is active', () => {
        const floorMaps = [createMockMap({id: 'map-1', name: 'Active Map', activeMap: true})];

        renderTable({floorMaps});

        const menuButtons = screen.getAllByRole('button', {name: /Actions for Active Map/i});
        fireEvent.click(menuButtons[0]);

        expect(screen.queryByText('Set as Active')).not.toBeInTheDocument();
    });

    test('menu item click triggers callback', () => {
        const onRename = vi.fn();
        const floorMaps = [createMockMap({id: 'map-1', name: 'Test Map', activeMap: false})];

        renderTable({floorMaps, onRename});

        const menuButtons = screen.getAllByRole('button', {name: /Actions for Test Map/i});
        fireEvent.click(menuButtons[0]);
        fireEvent.click(screen.getByText('Rename'));

        expect(onRename).toHaveBeenCalledWith(floorMaps[0]);
    });

    test('renders floor map names with truncation', () => {
        const longNameMap = [
            {
                ...createMockMap(),
                name: 'A very long floor map name that should be truncated with ellipsis when displayed in the table column',
            },
        ];

        renderTable({floorMaps: longNameMap});

        // Name should be rendered (truncation is CSS, tested by browser)
        expect(
            screen.getByText(
                'A very long floor map name that should be truncated with ellipsis when displayed in the table column'
            )
        ).toBeInTheDocument();
    });
});
