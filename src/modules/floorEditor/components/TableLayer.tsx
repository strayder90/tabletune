import React, {useCallback} from 'react';
import {Layer} from 'react-konva';
import {useQueryClient} from '@tanstack/react-query';

import {useTablesByFloorMap, useUpdateTable} from '@/hooks/tables.hooks';
import {tableKeys} from '@/hooks/queryKeys';
import type {TableLayerProps} from '@modules/floorEditor/types';
import {useDraftTables} from '@modules/floorEditor/hooks/useFloorDraft';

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
    layoutTables, multiSelectedKeys, onGroupMove,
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
    const query = useTablesByFloorMap(venueId, floorMapId);
    const draft = useDraftTables();
    const tables = layoutTables ?? draft ?? query.data;
    const isLoading = !layoutTables && !draft && query.isLoading;
    const isError = !layoutTables && !draft && query.isError;
    const updateTable = useUpdateTable();
    const queryClient = useQueryClient();

    const handleTableDragEnd = useCallback(
        (tableId: string, x: number, y: number) => {
            if (previewMode || !interactive) return;

            if (multiSelectedKeys) {
                if (multiSelectedKeys.includes('table:' + tableId as import('@modules/floorEditor/utils/canvasTools').CanvasKey)) {
                    onGroupMove?.('table:' + tableId as import('@modules/floorEditor/utils/canvasTools').CanvasKey, x, y);
                }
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
        },
        [
            onEditTable,
            multiSelectedKeys, onGroupMove,
            updateTable,
            onTableDragEnd,
            onFloorMapChange,
            onTableWriteError,
            previewMode,
            interactive,
            queryClient,
            venueId,
            floorMapId,
        ]
    );

    const positionedTables = isLoading || isError ? [] : (tables ?? []).filter(
        (t) => t.positionX !== null && t.positionY !== null
    );

    // Apply status/visibility filter if specified
    const visibleTables = visibleTableIds
        ? positionedTables.filter((t) => visibleTableIds.includes(t.id))
        : positionedTables;

    if (!visibleTables.length && !renderScene) return null;

    const nodes = new Map(visibleTables.map((table) => [table.id,
        <TableShape
            key={'table:' + table.id}
            editor={editor}
            panMode={panMode}
            onEditTable={onEditTable}
            table={table}
            gridStep={gridStep}
            isSelected={!!multiSelectedKeys?.includes('table:' + table.id as import('@modules/floorEditor/utils/canvasTools').CanvasKey) ||
                !!highlightedTableIds?.includes(table.id) || table.id === (highlightedTableId ?? (highlightSelectedTable ? selectedTableId : undefined))}
            multiSelection={!!multiSelectedKeys}
            previewMode={previewMode}
            tableClickable={tableClickable}
            interactive={interactive && (!multiSelectedKeys || multiSelectedKeys.includes('table:' + table.id as import('@modules/floorEditor/utils/canvasTools').CanvasKey))}
            onTableClick={(!previewMode || tableClickable) ? onTableClick : undefined}
            onDragEnd={handleTableDragEnd}
            onDragStart={onTableDragStart ? (tableId: string) => onTableDragStart(tableId) : undefined}
            panBoundsConfig={panBoundsConfig}
            statusOverride={tableStatusOverride?.[table.id]}
        />,
    ] as const));

    return <Layer>{renderScene ? renderScene(nodes, tables ?? []) : Array.from(nodes.values())}</Layer>;
}

export default TableLayer;
