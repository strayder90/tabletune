import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render} from '@testing-library/react';

vi.mock('react-konva', () => ({
    Layer: 'layer',
    Group: 'group',
    Circle: 'circle',
    Rect: 'rect',
    Text: 'text',
}));

// Mock the tables hook
const mockUseTablesByFloorMap = vi.fn();

vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByFloorMap: (...args: unknown[]) => mockUseTablesByFloorMap(...args),
}));

// Mock TableShape so we can verify it renders
vi.mock('@modules/floorEditor/components/TableShape', () => ({
    default: function MockTableShape({table}: {table: {id: string; label: string}}) {
        return <group data-table-id={table.id} data-table-label={table.label} />;
    },
}));

import TableLayer from '@modules/floorEditor/components/TableLayer';

const mockTables = [
    {
        id: 'table-1',
        label: 'T1',
        shape: 'round' as const,
        status: 'free' as const,
        positionX: 100,
        positionY: 200,
        width: null,
        height: null,
        rotation: 0,
        capacity: 4,
    },
    {
        id: 'table-2',
        label: 'T2',
        shape: 'square' as const,
        status: 'reserved' as const,
        positionX: 300,
        positionY: 400,
        width: null,
        height: null,
        rotation: 0,
        capacity: 2,
    },
    {
        id: 'table-3',
        label: 'T3',
        shape: 'rectangle' as const,
        status: 'confirmed' as const,
        positionX: 500,
        positionY: 600,
        width: null,
        height: null,
        rotation: 90,
        capacity: 6,
    },
];

describe('TableLayer', () => {
    beforeEach(() => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: mockTables,
            isLoading: false,
            isError: false,
            error: null,
        });
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    test('calls useTablesByFloorMap with the provided floorMapId', () => {
        render(<TableLayer floorMapId='floor-map-001' />);

        expect(mockUseTablesByFloorMap).toHaveBeenCalledWith('floor-map-001');
    });

    test('renders a Layer element when tables are loaded', () => {
        render(<TableLayer floorMapId='floor-map-001' />);

        const layer = document.querySelector('layer');

        expect(layer).toBeInTheDocument();
    });

    test('renders a TableShape Group for each positioned table', () => {
        render(<TableLayer floorMapId='floor-map-001' />);

        const groups = document.querySelectorAll('group');

        expect(groups).toHaveLength(3);
    });

    test('passes correct table IDs to TableShape', () => {
        render(<TableLayer floorMapId='floor-map-001' />);

        const groups = document.querySelectorAll('group');

        expect(groups[0]).toHaveAttribute('data-table-id', 'table-1');
        expect(groups[1]).toHaveAttribute('data-table-id', 'table-2');
        expect(groups[2]).toHaveAttribute('data-table-id', 'table-3');
    });

    test('passes correct table labels to TableShape', () => {
        render(<TableLayer floorMapId='floor-map-001' />);

        const groups = document.querySelectorAll('group');

        expect(groups[0]).toHaveAttribute('data-table-label', 'T1');
        expect(groups[2]).toHaveAttribute('data-table-label', 'T3');
    });

    test('renders nothing during loading state', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
            error: null,
        });

        const {container} = render(<TableLayer floorMapId='floor-map-001' />);

        expect(container.innerHTML).toBe('');
    });

    test('renders nothing on error', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
            error: new Error('Firestore error'),
        });

        const {container} = render(<TableLayer floorMapId='floor-map-001' />);

        expect(container.innerHTML).toBe('');
    });

    test('renders nothing when tables array is empty', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
        });

        const {container} = render(<TableLayer floorMapId='floor-map-001' />);

        expect(container.innerHTML).toBe('');
    });

    test('renders nothing when data is undefined', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: false,
            error: null,
        });

        const {container} = render(<TableLayer floorMapId='floor-map-001' />);

        expect(container.innerHTML).toBe('');
    });

    test('skips tables with null positionX', () => {
        const tablesWithNullPosition = [
            ...mockTables,
            {
                id: 'table-null-x',
                label: 'NullX',
                shape: 'round' as const,
                status: 'free' as const,
                positionX: null,
                positionY: 100,
                width: null,
                height: null,
                rotation: 0,
                capacity: 4,
            },
        ];

        mockUseTablesByFloorMap.mockReturnValue({
            data: tablesWithNullPosition,
            isLoading: false,
            isError: false,
            error: null,
        });

        render(<TableLayer floorMapId='floor-map-001' />);

        const groups = document.querySelectorAll('group');

        // Should only render the 3 positioned tables, not the null-position one
        expect(groups).toHaveLength(3);
    });

    test('skips tables with null positionY', () => {
        const tablesWithNullY = [
            ...mockTables,
            {
                id: 'table-null-y',
                label: 'NullY',
                shape: 'square' as const,
                status: 'free' as const,
                positionX: 100,
                positionY: null,
                width: null,
                height: null,
                rotation: 0,
                capacity: 2,
            },
        ];

        mockUseTablesByFloorMap.mockReturnValue({
            data: tablesWithNullY,
            isLoading: false,
            isError: false,
            error: null,
        });

        render(<TableLayer floorMapId='floor-map-001' />);

        const groups = document.querySelectorAll('group');

        expect(groups).toHaveLength(3);
    });

    test('renders nothing when all tables have null position', () => {
        const allNullPosition = [
            {
                id: 'table-all-null',
                label: 'AllNull',
                shape: 'round' as const,
                status: 'free' as const,
                positionX: null,
                positionY: null,
                width: null,
                height: null,
                rotation: 0,
                capacity: 4,
            },
        ];

        mockUseTablesByFloorMap.mockReturnValue({
            data: allNullPosition,
            isLoading: false,
            isError: false,
            error: null,
        });

        const {container} = render(<TableLayer floorMapId='floor-map-001' />);

        expect(container.innerHTML).toBe('');
    });
});
