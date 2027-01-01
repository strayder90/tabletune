/* eslint-disable import/order */
import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen} from '@testing-library/react';
import type {PanBoundsConfig} from '@modules/floorEditor/types';
import TableLayer from '@modules/floorEditor/components/TableLayer';
/* eslint-enable import/order */

vi.mock('react-konva', () => ({
    Layer: ({children}: React.PropsWithChildren) => React.createElement('layer', {'data-testid': 'konva-layer'}, children),
    Group: 'group',
    Circle: 'circle',
    Rect: 'rect',
    Text: 'text',
}));

// Mock useQueryClient for optimistic updates
const mockQueryClient = {
    setQueryData: vi.fn(),
    invalidateQueries: vi.fn(),
};

vi.mock('@tanstack/react-query', async () => {
    const actual = await vi.importActual('@tanstack/react-query');

    return {
        ...actual,
        useQueryClient: () => mockQueryClient,
    };
});

// Mock the tables hook
const mockUseTablesByFloorMap = vi.fn();
const mockUseUpdateTable = vi.fn();

vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByFloorMap: (...args: unknown[]) => mockUseTablesByFloorMap(...args),
    useUpdateTable: (...args: unknown[]) => mockUseUpdateTable(...args),
}));

// Mock TableShape so we can verify it renders
// eslint-disable-next-line no-unused-vars
let tableShapeOnDragEnd: ((tableId: string, x: number, y: number) => void) | null = null;
let shapeProps: {onTableClick?: (id: string) => void; onDragStart?: (id: string) => void; onEditTable?: (id: string, changes: object) => void} = {};

vi.mock('@modules/floorEditor/components/TableShape', () => ({
    default: function MockTableShape({
        table,
        gridStep,
        onDragEnd,
        isSelected,
        previewMode,
        tableClickable: _tableClickable,
        interactive,
        onTableClick,
        onDragStart,
        onEditTable,
        panBoundsConfig,
    }: {
        table: {id: string; label: string};
        gridStep: number;
        onDragEnd?: (tableId: string, x: number, y: number) => void;
        isSelected?: boolean;
        previewMode?: boolean;
        tableClickable?: boolean;
        interactive?: boolean;
        onTableClick?: (tableId: string) => void;
        onDragStart?: (tableId: string) => void;
        onEditTable?: (tableId: string, changes: object) => void;
        panBoundsConfig: PanBoundsConfig;
    }) {
        shapeProps = {onTableClick, onDragStart, onEditTable};

        // Expose onDragEnd for test access
        if (onDragEnd) {
            tableShapeOnDragEnd = onDragEnd;
        }

        return React.createElement('group', {
            'data-testid': 'konva-group',
            'data-table-id': table.id,
            'data-table-label': table.label,
            'data-grid-step': String(gridStep),
            'data-has-drag-handler': String(!!onDragEnd),
            'data-is-selected': String(!!isSelected),
            'data-preview-mode': String(!!previewMode),
            'data-table-clickable': String(!!_tableClickable),
            'data-interactive': String(interactive ?? true),
            'data-has-click-handler': String(!!onTableClick),
            'data-has-drag-start': String(!!onDragStart),
            'data-room-width': String(panBoundsConfig?.roomWidth ?? ''),
            'data-room-height': String(panBoundsConfig?.roomHeight ?? ''),
            'data-padding': String(panBoundsConfig?.padding ?? ''),
        });
    },
}));

const DEFAULT_PAN_BOUNDS: PanBoundsConfig = {
    roomWidth: 900,
    roomHeight: 1305,
    padding: 50,
};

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
        tableShapeOnDragEnd = null;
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

    test('calls useTablesByFloorMap with the provided venueId and floorMapId', () => {
        render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} />);

        expect(mockUseTablesByFloorMap).toHaveBeenCalledWith('venue-1', 'floor-map-001');
    });

    test('an empty supplied level does not load or display live tables from another level', () => {
        const props = {floorMapId: 'floor-map-001', venueId: 'venue-1', gridStep: 8, panBoundsConfig: DEFAULT_PAN_BOUNDS};
        const {rerender} = render(<TableLayer {...props} layoutTables={[]} />);

        expect(mockUseTablesByFloorMap).toHaveBeenLastCalledWith('venue-1', undefined);
        expect(screen.queryAllByTestId('konva-group')).toHaveLength(0);
        rerender(<TableLayer {...props} />);
        expect(mockUseTablesByFloorMap).toHaveBeenLastCalledWith('venue-1', 'floor-map-001');
        expect(screen.getAllByTestId('konva-group')).toHaveLength(mockTables.length);
    });

    test('renders a Layer element when tables are loaded', () => {
        render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} />);

        const layer = screen.queryByTestId('konva-layer');

        expect(layer).toBeInTheDocument();
    });

    test('renders a TableShape Group for each positioned table', () => {
        render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} />);

        const groups = screen.queryAllByTestId('konva-group');

        expect(groups).toHaveLength(3);
    });

    test('passes correct table IDs to TableShape', () => {
        render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} />);

        const groups = screen.queryAllByTestId('konva-group');

        expect(groups[0]).toHaveAttribute('data-table-id', 'table-1');
        expect(groups[1]).toHaveAttribute('data-table-id', 'table-2');
        expect(groups[2]).toHaveAttribute('data-table-id', 'table-3');
    });

    test('passes previewMode to TableShape', () => {
        render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} previewMode />);

        const groups = screen.queryAllByTestId('konva-group');

        groups.forEach((group) => {
            expect(group).toHaveAttribute('data-preview-mode', 'true');
        });
    });

    test('does NOT pass click handler when previewMode is true', () => {
        render(
            <TableLayer
                floorMapId='floor-map-001'
                venueId='venue-1'
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                previewMode
                onTableClick={vi.fn()}
            />
        );

        const groups = screen.queryAllByTestId('konva-group');

        groups.forEach((group) => {
            expect(group).toHaveAttribute('data-has-click-handler', 'false');
        });
    });

    test('passes click handler when previewMode=true and tableClickable=true', () => {
        render(
            <TableLayer
                floorMapId='floor-map-001'
                venueId='venue-1'
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                previewMode
                tableClickable
                onTableClick={vi.fn()}
            />
        );

        const groups = screen.queryAllByTestId('konva-group');

        groups.forEach((group) => {
            expect(group).toHaveAttribute('data-has-click-handler', 'true');
        });
    });

    test('passes tableClickable prop to TableShape', () => {
        render(
            <TableLayer
                floorMapId='floor-map-001'
                venueId='venue-1'
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                tableClickable
            />
        );

        const groups = screen.queryAllByTestId('konva-group');

        groups.forEach((group) => {
            expect(group).toHaveAttribute('data-table-clickable', 'true');
        });
    });

    test('passes tableClickable=false to TableShape by default', () => {
        render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} />);

        const groups = screen.queryAllByTestId('konva-group');

        groups.forEach((group) => {
            expect(group).toHaveAttribute('data-table-clickable', 'false');
        });
    });

    test('renders nothing during loading state', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
            error: null,
        });

        const {container} = render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} />);

        expect(container.innerHTML).toBe('');
    });

    test('renders nothing on error', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
            error: new Error('Firestore error'),
        });

        const {container} = render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} />);

        expect(container.innerHTML).toBe('');
    });

    test('renders nothing when tables array is empty', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
        });

        const {container} = render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} />);

        expect(container.innerHTML).toBe('');
    });

    test('renders nothing when data is undefined', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: false,
            error: null,
        });

        const {container} = render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} />);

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

        render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} />);

        const groups = screen.queryAllByTestId('konva-group');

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

        render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} />);

        const groups = screen.queryAllByTestId('konva-group');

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

        const {container} = render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} />);

        expect(container.innerHTML).toBe('');
    });

    test('passes panBoundsConfig to each TableShape', () => {
        render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} />);

        const groups = screen.queryAllByTestId('konva-group');

        groups.forEach((group) => {
            expect(group).toHaveAttribute('data-room-width', '900');
            expect(group).toHaveAttribute('data-room-height', '1305');
            expect(group).toHaveAttribute('data-padding', '50');
        });
    });

    describe('selection passthrough', () => {
        test('passes isSelected=true to the selected table', () => {
            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    selectedTableId='table-1'
                    onTableClick={vi.fn()}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                />
            );

            const groups = screen.queryAllByTestId('konva-group');

            expect(groups[0]).toHaveAttribute('data-is-selected', 'true');
            expect(groups[1]).toHaveAttribute('data-is-selected', 'false');
            expect(groups[2]).toHaveAttribute('data-is-selected', 'false');
        });

        test('highlights the card target instead of a different map-interaction selection', () => {
            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    selectedTableId='table-2'
                    highlightedTableId='table-1'
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                />
            );

            const groups = screen.queryAllByTestId('konva-group');
            const highlightedGroups = Array.from(groups).filter((group) => group.getAttribute('data-is-selected') === 'true');

            expect(groups[0]).toHaveAttribute('data-is-selected', 'true');
            expect(groups[1]).toHaveAttribute('data-is-selected', 'false');
            expect(groups[2]).toHaveAttribute('data-is-selected', 'false');
            expect(highlightedGroups).toHaveLength(1);
        });

        test('does not highlight a map selection when selection highlighting is disabled', () => {
            const {rerender} = render(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    selectedTableId='table-2'
                    highlightSelectedTable={false}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                />
            );

            expect(screen.queryAllByTestId('konva-group').every(
                (group) => group.getAttribute('data-is-selected') === 'false'
            )).toBe(true);

            rerender(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    selectedTableId='table-2'
                    highlightedTableId='table-1'
                    highlightSelectedTable={false}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                />
            );

            const groups = screen.queryAllByTestId('konva-group');

            expect(groups[0]).toHaveAttribute('data-is-selected', 'true');
            expect(groups[1]).toHaveAttribute('data-is-selected', 'false');
        });

        test('passes isSelected=false to all tables when selectedTableId is undefined', () => {
            render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} />);

            const groups = screen.queryAllByTestId('konva-group');

            groups.forEach((group) => {
                expect(group).toHaveAttribute('data-is-selected', 'false');
            });
        });

        test('passes onTableClick handler to each TableShape', () => {
            const onTableClick = vi.fn();

            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    onTableClick={onTableClick}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                />
            );

            const groups = screen.queryAllByTestId('konva-group');

            groups.forEach((group) => {
                expect(group).toHaveAttribute('data-has-click-handler', 'true');
            });
        });

        test('does not set click handler when onTableClick is undefined', () => {
            render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} />);

            const groups = screen.queryAllByTestId('konva-group');

            groups.forEach((group) => {
                expect(group).toHaveAttribute('data-has-click-handler', 'false');
            });
        });

        test('passes onDragStart handler to each TableShape', () => {
            const onTableDragStart = vi.fn();

            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    onTableDragStart={onTableDragStart}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                />
            );

            const groups = screen.queryAllByTestId('konva-group');

            groups.forEach((group) => {
                expect(group).toHaveAttribute('data-has-drag-start', 'true');
            });
        });
    });

    // ── F4: onError on table drag mutation ──

    describe('F4 table drag mutation error handling', () => {
        test('calls updateTable.mutate with onError handler on drag end', () => {
            const mockMutate = vi.fn();

            mockUseUpdateTable.mockReturnValue({
                mutate: mockMutate,
                isPending: false,
            });

            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                />
            );

            // Trigger the drag end handler exposed by the mock
            expect(tableShapeOnDragEnd).not.toBeNull();

            tableShapeOnDragEnd!('table-1', 150, 250);

            // Verify mutate was called with onError
            expect(mockMutate).toHaveBeenCalledWith(
                {tableId: 'table-1', data: {positionX: 150, positionY: 250}},
                expect.objectContaining({
                    onError: expect.any(Function),
                })
            );
        });

        test('invalidates query cache when drag mutation fails (F4)', () => {
            const mockMutate = vi.fn((_args, options) => {
                options?.onError?.(new Error('Firestore write failed'));
            });

            mockUseUpdateTable.mockReturnValue({
                mutate: mockMutate,
                isPending: false,
            });

            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                />
            );

            tableShapeOnDragEnd!('table-1', 150, 250);

            expect(mockQueryClient.invalidateQueries).toHaveBeenCalledWith({
                queryKey: ['tables', 'venue', 'venue-1', 'floorMap', 'floor-map-001'],
            });
        });

        test('calls onTableDragEnd callback after mutation', () => {
            const onTableDragEnd = vi.fn();
            const mockMutate = vi.fn((_args, options) => {
                options?.onSuccess?.();
            });

            mockUseUpdateTable.mockReturnValue({
                mutate: mockMutate,
                isPending: false,
            });

            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    onTableDragEnd={onTableDragEnd}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                />
            );

            tableShapeOnDragEnd!('table-1', 150, 250);

            expect(onTableDragEnd).toHaveBeenCalledWith('table-1');
        });
    });

    // ── Optimistic update tests ──

    describe('optimistic update', () => {
        test('updates query cache optimistically before mutation', () => {
            mockUseUpdateTable.mockReturnValue({
                mutate: vi.fn(),
                isPending: false,
            });

            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                />
            );

            tableShapeOnDragEnd!('table-1', 150, 250);

            expect(mockQueryClient.setQueryData).toHaveBeenCalledWith(
                ['tables', 'venue', 'venue-1', 'floorMap', 'floor-map-001'],
                expect.any(Function)
            );

            // Verify the updater function transforms the correct table
            /* eslint-disable no-unused-vars -- TS type annotation params aren't real variables */
            const updaterFn = mockQueryClient.setQueryData.mock.calls[0][1] as (
                _old: unknown[]
            ) => unknown[];
            /* eslint-enable no-unused-vars */

            const oldTables = [
                {id: 'table-1', positionX: 100, positionY: 200},
                {id: 'table-2', positionX: 300, positionY: 400},
            ];

            const updated = updaterFn(oldTables);

            expect(updated).toHaveLength(2);
            expect(updated[0]).toEqual({
                id: 'table-1',
                positionX: 150,
                positionY: 250,
            });
            expect(updated[1]).toEqual({
                id: 'table-2',
                positionX: 300,
                positionY: 400,
            });
        });

        test('returns empty array when cache has no data', () => {
            mockUseUpdateTable.mockReturnValue({
                mutate: vi.fn(),
                isPending: false,
            });

            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                />
            );

            tableShapeOnDragEnd!('table-1', 150, 250);

            /* eslint-disable no-unused-vars -- TS type annotation params aren't real variables */
            const updaterFn = mockQueryClient.setQueryData.mock.calls[0][1] as (
                _old: unknown[] | undefined
            ) => unknown[];
            /* eslint-enable no-unused-vars */

            const result = updaterFn(undefined);

            expect(result).toEqual([]);
        });

        test('does not update cache or mutate in preview mode', () => {
            const mockMutate = vi.fn();

            mockUseUpdateTable.mockReturnValue({
                mutate: mockMutate,
                isPending: false,
            });

            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                    previewMode
                />
            );

            // Handler is exposed but should short-circuit internally
            expect(tableShapeOnDragEnd).not.toBeNull();

            tableShapeOnDragEnd!('table-1', 150, 250);

            expect(mockQueryClient.setQueryData).not.toHaveBeenCalled();
            expect(mockMutate).not.toHaveBeenCalled();
        });
    });

    // ── FIX-2: read-only canvas (`interactive={false}`) ──
    //
    // A role without the `tables` UPDATE bit opens the floor editor read-only.
    // Before the fix, tables stayed draggable there: the drag wrote, the rules
    // refused it, and the table snapped back with no message.
    describe('read-only canvas (interactive={false})', () => {
        test('defaults to interactive=true so an existing caller keeps writing', () => {
            render(<TableLayer floorMapId='floor-map-001' venueId='venue-1' gridStep={8} panBoundsConfig={DEFAULT_PAN_BOUNDS} />);

            screen.queryAllByTestId('konva-group').forEach((group) => {
                expect(group).toHaveAttribute('data-interactive', 'true');
            });
        });

        test('forwards interactive=false to every TableShape', () => {
            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                    interactive={false}
                />
            );

            screen.queryAllByTestId('konva-group').forEach((group) => {
                expect(group).toHaveAttribute('data-interactive', 'false');
            });
        });

        test('a drag-end on a read-only canvas writes nothing', () => {
            const mockMutate = vi.fn();

            mockUseUpdateTable.mockReturnValue({mutate: mockMutate, isPending: false});

            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                    interactive={false}
                />
            );

            tableShapeOnDragEnd!('table-1', 150, 250);

            expect(mockQueryClient.setQueryData).not.toHaveBeenCalled();
            expect(mockMutate).not.toHaveBeenCalled();
        });

        test('read-only keeps click and drag-start handlers (the properties panel is a read view)', () => {
            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                    interactive={false}
                    onTableClick={vi.fn()}
                    onTableDragStart={vi.fn()}
                />
            );

            screen.queryAllByTestId('konva-group').forEach((group) => {
                expect(group).toHaveAttribute('data-has-click-handler', 'true');
                expect(group).toHaveAttribute('data-has-drag-start', 'true');
            });
        });
    });

    // ── FIX-2: the silent-revert surface ──
    describe('onTableWriteError', () => {
        test('surfaces the mutation error so a refused write is not a silent revert', () => {
            const onTableWriteError = vi.fn();
            const writeError = new Error('Missing or insufficient permissions.');
            const mockMutate = vi.fn((_args, options) => {
                options?.onError?.(writeError);
            });

            mockUseUpdateTable.mockReturnValue({mutate: mockMutate, isPending: false});

            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                    onTableWriteError={onTableWriteError}
                />
            );

            tableShapeOnDragEnd!('table-1', 150, 250);

            expect(onTableWriteError).toHaveBeenCalledWith(writeError);
        });

        test('does not throw when no onTableWriteError handler is supplied', () => {
            const mockMutate = vi.fn((_args, options) => {
                options?.onError?.(new Error('offline'));
            });

            mockUseUpdateTable.mockReturnValue({mutate: mockMutate, isPending: false});

            render(
                <TableLayer
                    floorMapId='floor-map-001'
                    venueId='venue-1'
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                />
            );

            expect(() => tableShapeOnDragEnd!('table-1', 150, 250)).not.toThrow();
        });
    });
});

describe('tables in the editor', () => {
    const mutate = vi.fn();
    const on = {edit: vi.fn(), group: vi.fn(), end: vi.fn()};
    const layer = (props: Partial<React.ComponentProps<typeof TableLayer>> = {}) => render(<TableLayer floorMapId='f' venueId='v' gridStep={8}
        panBoundsConfig={DEFAULT_PAN_BOUNDS} onEditTable={on.edit} onGroupMove={on.group} onTableDragEnd={on.end} {...props}/>);

    beforeEach(() => {
        vi.clearAllMocks();
        mockUseTablesByFloorMap.mockReturnValue({data: mockTables, isLoading: false, isError: false, error: null});
        mockUseUpdateTable.mockReturnValue({mutate, isPending: false});
    });

    test('a moved table goes into the draft and not into the database', () => {
        layer();
        tableShapeOnDragEnd!('table-1', 150, 250);
        expect(on.edit).toHaveBeenCalledExactlyOnceWith('table-1', {positionX: 150, positionY: 250});
        expect(on.end).toHaveBeenCalledExactlyOnceWith('table-1');
        expect(mutate).not.toHaveBeenCalled();
        expect(mockQueryClient.setQueryData).not.toHaveBeenCalled();
    });

    test.each([
        ['selected', {multiSelectedKeys: ['table:table-1', 'table:table-2']}],
        ['grouped', {groupedKeys: new Set(['table:table-1'])}],
    ] as const)('a %s table takes the others along when it is moved', (_name, props) => {
        layer(props as Partial<React.ComponentProps<typeof TableLayer>>);
        tableShapeOnDragEnd!('table-1', 150, 250);
        expect(on.group).toHaveBeenCalledExactlyOnceWith('table:table-1', 150, 250);
        expect(on.edit).not.toHaveBeenCalled();
        expect(mutate).not.toHaveBeenCalled();
        expect(on.end).toHaveBeenCalledOnce();
    });

    test('shows only the tables that pass the filter', () => {
        layer({visibleTableIds: ['table-2']});
        expect(screen.getAllByTestId('konva-group').map((node) => node.getAttribute('data-table-id'))).toEqual(['table-2']);
    });

    test('tells the editor which table was clicked, picked up or resized', () => {
        const click = vi.fn();
        const start = vi.fn();

        layer({onTableClick: click, onTableDragStart: start, visibleTableIds: ['table-2']});
        shapeProps.onTableClick!('table-2');
        shapeProps.onDragStart!('table-2');
        shapeProps.onEditTable!('table-2', {width: 90});
        expect(click).toHaveBeenCalledExactlyOnceWith('table-2');
        expect(start).toHaveBeenCalledExactlyOnceWith('table-2');
        expect(on.edit).toHaveBeenCalledExactlyOnceWith('table-2', {width: 90});
    });

    test('draws walls and furniture also when the floor has no tables, or they are not there yet', () => {
        mockUseTablesByFloorMap.mockReturnValue({data: undefined, isLoading: true, isError: false, error: null});
        layer({renderScene: (nodes, tables) => <p>{nodes.size} tables of {tables.length} and the walls</p>});
        expect(screen.getByText('0 tables of 0 and the walls')).toBeInTheDocument();
    });
});
