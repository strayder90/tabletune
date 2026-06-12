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
const mockUseUpdateTable = vi.fn();

vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByFloorMap: (...args: unknown[]) => mockUseTablesByFloorMap(...args),
    useUpdateTable: (...args: unknown[]) => mockUseUpdateTable(...args),
}));

// Mock TableShape so we can verify it renders
vi.mock('@modules/floorEditor/components/TableShape', () => ({
    default: function MockTableShape({
        table,
        gridStep,
        onDragEnd,
        isSelected,
        onTableClick,
    }: {
        table: {id: string; label: string};
        gridStep: number;
        onDragEnd?: () => void;
        isSelected?: boolean;
        // eslint-disable-next-line no-unused-vars
        onTableClick?: (tableId: string) => void;
    }) {
        return (
            <group
                data-table-id={table.id}
                data-table-label={table.label}
                data-grid-step={String(gridStep)}
                data-has-drag-handler={String(!!onDragEnd)}
                data-is-selected={String(!!isSelected)}
                data-has-click-handler={String(!!onTableClick)}
            />
        );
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
        mockUseUpdateTable.mockReturnValue({
            mutate: vi.fn(),
            isPending: false,
        });
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    test('calls useTablesByFloorMap with the provided floorMapId', () => {
        render(<TableLayer floorMapId='floor-map-001' gridStep={24} />);

        expect(mockUseTablesByFloorMap).toHaveBeenCalledWith('floor-map-001');
    });

    test('renders a Layer element when tables are loaded', () => {
        render(<TableLayer floorMapId='floor-map-001' gridStep={24} />);

        const layer = document.querySelector('layer');

        expect(layer).toBeInTheDocument();
    });

    test('renders a TableShape Group for each positioned table', () => {
        render(<TableLayer floorMapId='floor-map-001' gridStep={24} />);

        const groups = document.querySelectorAll('group');

        expect(groups).toHaveLength(3);
    });

    test('passes correct table IDs to TableShape', () => {
        render(<TableLayer floorMapId='floor-map-001' gridStep={24} />);

        const groups = document.querySelectorAll('group');

        expect(groups[0]).toHaveAttribute('data-table-id', 'table-1');
        expect(groups[1]).toHaveAttribute('data-table-id', 'table-2');
        expect(groups[2]).toHaveAttribute('data-table-id', 'table-3');
    });

    test('passes gridStep to TableShape', () => {
        render(<TableLayer floorMapId='floor-map-001' gridStep={48} />);

        const groups = document.querySelectorAll('group');

        // All should have gridStep=48
        groups.forEach((group) => {
            expect(group).toHaveAttribute('data-grid-step', '48');
        });
    });

    test('passes onDragEnd handler to TableShape', () => {
        render(<TableLayer floorMapId='floor-map-001' gridStep={24} />);

        const groups = document.querySelectorAll('group');

        groups.forEach((group) => {
            expect(group).toHaveAttribute('data-has-drag-handler', 'true');
        });
    });

    test('renders nothing during loading state', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
            error: null,
        });

        const {container} = render(<TableLayer floorMapId='floor-map-001' gridStep={24} />);

        expect(container.innerHTML).toBe('');
    });

    test('renders nothing on error', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
            error: new Error('Firestore error'),
        });

        const {container} = render(<TableLayer floorMapId='floor-map-001' gridStep={24} />);

        expect(container.innerHTML).toBe('');
    });

    test('renders nothing when tables array is empty', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
        });

        const {container} = render(<TableLayer floorMapId='floor-map-001' gridStep={24} />);

        expect(container.innerHTML).toBe('');
    });

    test('renders nothing when data is undefined', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: false,
            error: null,
        });

        const {container} = render(<TableLayer floorMapId='floor-map-001' gridStep={24} />);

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

        render(<TableLayer floorMapId='floor-map-001' gridStep={24} />);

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

        render(<TableLayer floorMapId='floor-map-001' gridStep={24} />);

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

        const {container} = render(<TableLayer floorMapId='floor-map-001' gridStep={24} />);

        expect(container.innerHTML).toBe('');
    });

    describe('selection passthrough', () => {
        test('passes isSelected=true to the selected table', () => {
            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    gridStep={24}
                    selectedTableId='table-1'
                    onTableClick={vi.fn()}
                />
            );

            const groups = document.querySelectorAll('group');

            expect(groups[0]).toHaveAttribute('data-is-selected', 'true');
            expect(groups[1]).toHaveAttribute('data-is-selected', 'false');
            expect(groups[2]).toHaveAttribute('data-is-selected', 'false');
        });

        test('passes isSelected=false to all tables when selectedTableId is undefined', () => {
            render(<TableLayer floorMapId='floor-map-001' gridStep={24} />);

            const groups = document.querySelectorAll('group');

            groups.forEach((group) => {
                expect(group).toHaveAttribute('data-is-selected', 'false');
            });
        });

        test('passes onTableClick handler to each TableShape', () => {
            const onTableClick = vi.fn();

            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    gridStep={24}
                    onTableClick={onTableClick}
                />
            );

            const groups = document.querySelectorAll('group');

            groups.forEach((group) => {
                expect(group).toHaveAttribute('data-has-click-handler', 'true');
            });
        });

        test('does not set click handler when onTableClick is undefined', () => {
            render(<TableLayer floorMapId='floor-map-001' gridStep={24} />);

            const groups = document.querySelectorAll('group');

            groups.forEach((group) => {
                expect(group).toHaveAttribute('data-has-click-handler', 'false');
            });
        });
    });
});
