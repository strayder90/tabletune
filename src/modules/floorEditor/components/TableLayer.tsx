import React, {useMemo} from 'react';
import {Layer} from 'react-konva';
import {useQueryClient} from '@tanstack/react-query';

import {useTablesByFloorMap, useUpdateTable} from '@/hooks/tables.hooks';
import {tableKeys} from '@/hooks/queryKeys';
import type {TableLayerProps} from '@modules/floorEditor/types';
import {useDraftTables} from '@modules/floorEditor/hooks/useFloorDraft';
import {useStableCallback} from '@/hooks/useStableCallback';
import type {UpdateTableInput} from '@/types/firestore';
import type {CanvasKey} from '@modules/floorEditor/utils/canvasTools';

import TableShape from './TableShape';

/**
 * Renders all tables for a floor map as Konva shapes on a dedicated Layer.
 *
 * Handles loading, error, and empty states by rendering nothing.
 * Tables with null positionX or positionY are skipped.
 *
 * When a table is dragged, its position is persisted via useUpdateTable.
 * In preview mode, tables are rendered as non-interactive shapes. The same
 * kill-switch applies to a read-only canvas (`interactive={false}`), so a role
 * without the `tables` UPDATE bit cannot fire a write the rules will refuse.
 */
function TableLayer({
    layoutTables, multiSelectedKeys, groupedKeys, lockedTableIds, onGroupMove,
    editor, panMode, onEditTable, renderScene,
    floorMapId,
    venueId,
    gridStep,
    selectedTableId,
    highlightedTableId,
    highlightedTableIds,
    highlightSelectedTable = true,
    visibleTableIds,
    previewMode = false,
    tableClickable = false,
    interactive = true,
    onTableClick,
    onTableDragStart,
    onTableDragEnd,
    onFloorMapChange,
    onTableWriteError,
    panBoundsConfig,
    tableStatusOverride,
}: TableLayerProps): React.JSX.Element | null {
    const draft = useDraftTables();
    // A caller-supplied level or snapshot is authoritative, even if it is empty.
    // Do not subscribe to a second copy of the live floor underneath it.
    const supplied = layoutTables ?? draft;
    const query = useTablesByFloorMap(venueId, supplied ? undefined : floorMapId);
    const tables = supplied ?? query.data;
    const isLoading = !supplied && query.isLoading;
    const isError = !supplied && query.isError;
    const updateTable = useUpdateTable();
    const queryClient = useQueryClient();

    const {roomWidth, roomHeight, padding} = panBoundsConfig;
    const bounds = useMemo(() => ({roomWidth, roomHeight, padding}), [roomWidth, roomHeight, padding]);
    const selection = new Set<string>(multiSelectedKeys);
    const visible = visibleTableIds && new Set(visibleTableIds);
    const clickTable = useStableCallback((tableId: string) => onTableClick?.(tableId));
    const startTableDrag = useStableCallback((tableId: string) => onTableDragStart?.(tableId));
    const editTable = useStableCallback((tableId: string, changes: UpdateTableInput) => onEditTable?.(tableId, changes));

    const handleTableDragEnd = useStableCallback(
        (tableId: string, x: number, y: number) => {
            if (previewMode || !interactive) return;

            const key: CanvasKey = `table:${tableId}`;

            if (selection.has(key) || groupedKeys?.has(key)) {
                onGroupMove?.(key, x, y);
                onTableDragEnd?.(tableId);

                return;
            }

            if (onEditTable) {
                onEditTable(tableId, {positionX: x, positionY: y});
                onTableDragEnd?.(tableId);

                return;
            }

            // Optimistically update the floor map query cache immediately.
            // This prevents a visual flicker when setTableIsDragging(false) triggers
            // a re-render before the mutation completes and the query refetches.
            queryClient.setQueryData<import('@/types/firestore').Table[]>(
                tableKeys.byFloorMap(venueId, floorMapId),
                (old) =>
                    old?.map((t) =>
                        t.id === tableId ? {...t, positionX: x, positionY: y} : t
                    ) ?? []
            );

            updateTable.mutate(
                {tableId, data: {positionX: x, positionY: y}},
                {
                    onError: (error: Error) => {
                        // Invalidate to restore server state on error
                        queryClient.invalidateQueries({queryKey: tableKeys.byFloorMap(venueId, floorMapId)});
                        // …and say so. A rules denial (or a lost connection)
                        // otherwise reverts the table with no explanation, which
                        // reads as a glitch rather than a refused write.
                        onTableWriteError?.(error);
                    },
                }
            );
            onFloorMapChange?.();
            onTableDragEnd?.(tableId);
        }
    );

    const positionedTables = isLoading || isError ? [] : (tables ?? []).filter(
        (t) => t.positionX !== null && t.positionY !== null
    );

    // Apply status/visibility filter if specified
    const visibleTables = visible
        ? positionedTables.filter((t) => visible.has(t.id))
        : positionedTables;

    if (!visibleTables.length && !renderScene) return null;

    const nodes = new Map(visibleTables.map((table) => [table.id,
        <TableShape
            key={'table:' + table.id}
            editor={editor}
            panMode={panMode}
            onEditTable={onEditTable ? editTable : undefined}
            table={table}
            gridStep={gridStep}
            isSelected={selection.has('table:' + table.id) ||
                !!highlightedTableIds?.includes(table.id) || table.id === (highlightedTableId ?? (highlightSelectedTable ? selectedTableId : undefined))}
            multiSelection={selection.has('table:' + table.id) || !!groupedKeys?.has('table:' + table.id)}
            previewMode={previewMode}
            tableClickable={tableClickable}
            interactive={interactive && !lockedTableIds?.includes(table.id)}
            onTableClick={onTableClick && (!previewMode || tableClickable) ? clickTable : undefined}
            onDragEnd={handleTableDragEnd}
            onDragStart={onTableDragStart ? startTableDrag : undefined}
            panBoundsConfig={bounds}
            statusOverride={tableStatusOverride?.[table.id]}
        />,
    ] as const));

    return <Layer>{renderScene ? renderScene(nodes, tables ?? []) : Array.from(nodes.values())}</Layer>;
}

export default TableLayer;
