import React, {useCallback} from 'react';
import {Layer} from 'react-konva';

import {useTablesByFloorMap, useUpdateTable} from '@/hooks/tables.hooks';

import TableShape from './TableShape';
import type {TableLayerProps} from '../types';

/**
 * Renders all tables for a floor map as Konva shapes on a dedicated Layer.
 *
 * Handles loading, error, and empty states by rendering nothing.
 * Tables with null positionX or positionY are skipped.
 *
 * When a table is dragged, its position is persisted via useUpdateTable.
 * In preview mode, tables are rendered as non-interactive shapes.
 */
function TableLayer({
    floorMapId,
    gridStep,
    selectedTableId,
    previewMode = false,
    onTableClick,
    onTableDragStart,
    onTableDragEnd,
    panBoundsConfig,
}: TableLayerProps): React.JSX.Element | null {
    const {data: tables, isLoading, isError} = useTablesByFloorMap(floorMapId);
    const updateTable = useUpdateTable();

    const handleTableDragEnd = useCallback(
        (tableId: string, x: number, y: number) => {
            if (previewMode) return;

            updateTable.mutate(
                {tableId, data: {positionX: x, positionY: y}},
                {
                    onError: (err: Error) => {
                        // eslint-disable-next-line no-console
                        console.error('Failed to persist table position:', err?.message);
                        // When undo/redo is implemented, revert position on error
                    },
                }
            );
            onTableDragEnd?.(tableId);
        },
        [updateTable, onTableDragEnd, previewMode]
    );

    // Loading state: render nothing (no flash)
    if (isLoading) {
        return null;
    }

    // Error state: render nothing (proper error UI will be added when needed)
    if (isError) {
        return null;
    }

    // Empty state: render nothing
    if (!tables || tables.length === 0) {
        return null;
    }

    // Filter out tables with null position (they can't be placed on the canvas)
    const positionedTables = tables.filter(
        (t) => t.positionX !== null && t.positionY !== null
    );

    if (positionedTables.length === 0) {
        return null;
    }

    return (
        <Layer>
            {positionedTables.map((table) => (
                <TableShape
                    key={table.id}
                    table={table}
                    gridStep={gridStep}
                    isSelected={table.id === selectedTableId}
                    previewMode={previewMode}
                    onTableClick={previewMode ? undefined : onTableClick}
                    onDragEnd={handleTableDragEnd}
                    onDragStart={onTableDragStart ? (tableId: string) => onTableDragStart(tableId) : undefined}
                    panBoundsConfig={panBoundsConfig}
                />
            ))}
        </Layer>
    );
}

export default TableLayer;
