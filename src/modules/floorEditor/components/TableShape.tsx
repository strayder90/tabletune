import {useCallback} from 'react';
import type React from 'react';
import {Group, Circle, Rect, Text} from 'react-konva';

import type {KonvaDragEvent, TableShapeProps} from '@modules/floorEditor/types';
import {DEFAULT_STATUS_COLORS, getTableDimensions, getCircleDimensions, getCornerRadius} from '@modules/floorEditor/utils/tableUtils';
import {snapToGrid, clampToRoomBounds} from '@modules/floorEditor/utils/snapUtils';

/**
 * Renders a single table as a Konva Group, color-coded by reservation status
 * and shaped by table type.
 *
 * Tables are draggable — on drag end, the position snaps to the nearest
 * grid step, is clamped to room bounds, and fires `onDragEnd`.
 *
 * During drag, the position is clamped to room bounds in real time.
 * In preview mode, tables are non-interactive (listening=false, no selection ring).
 */
function TableShape({
    table,
    gridStep,
    isSelected,
    previewMode = false,
    tableClickable = false,
    onTableClick,
    onDragEnd,
    onDragStart,
    panBoundsConfig,
}: TableShapeProps): React.JSX.Element {
    const {shape, status, label, capacity, positionX, positionY, rotation, width, height} = table;

    const colors = DEFAULT_STATUS_COLORS[status];
    const cornerRadius = getCornerRadius(shape);

    // Use getCircleDimensions for round tables (radius is always non-nullable)
    // and getTableDimensions for rectangular shapes.
    // Splitting on shape lets TypeScript narrow types without non-null assertions.
    const dims = shape === 'round'
        ? getCircleDimensions(capacity)
        : getTableDimensions(shape, capacity, width, height);

    const shapeEl: React.JSX.Element = shape === 'round'
        ? (
            <Circle
                radius={dims.radius}
                fill={colors.fill}
                stroke={colors.stroke}
                strokeWidth={2}
            />
        )
        : (
            <Rect
                width={dims.width}
                height={dims.height}
                fill={colors.fill}
                stroke={colors.stroke}
                strokeWidth={2}
                cornerRadius={cornerRadius}
            />
        );

    // Gold selection ring — rendered slightly larger than the main shape.
    // The inner shape uses the same dimension source, so we cast dims to access
    // the radius property since shape === 'round' guarantees CircleDimensions.
    const selectionRingEl: React.JSX.Element | null = isSelected && !previewMode
        ? shape === 'round'
            ? (
                <Circle
                    radius={(dims as {radius: number}).radius + 6}
                    stroke='#d4a853'
                    strokeWidth={3}
                />
            )
            : (
                <Rect
                    x={-3}
                    y={-3}
                    width={dims.width + 6}
                    height={dims.height + 6}
                    stroke='#d4a853'
                    strokeWidth={3}
                    cornerRadius={cornerRadius}
                />
            )
        : null;

    // Compute bounding-box center for text placement
    let centerX: number;
    let centerY: number;

    if (shape === 'round') {
        // Circle is centered at (0, 0) relative to the Group
        centerX = 0;
        centerY = 0;
    } else {
        // Rect starts at (0, 0); center is at (width/2, height/2)
        centerX = dims.width / 2;
        centerY = dims.height / 2;
    }

    const textWidth = dims.width;

    const handleDragStart = useCallback(
        (e: KonvaDragEvent) => {
            e.target.setAttrs({draggable: true});
            onDragStart?.(table.id);
        },
        [onDragStart, table.id]
    );

    const handleDragEnd = useCallback(
        (e: KonvaDragEvent) => {
            const rawX = e.target.x();
            const rawY = e.target.y();
            const snappedX = snapToGrid(rawX, gridStep);
            const snappedY = snapToGrid(rawY, gridStep);

            let effectiveWidth: number;
            let effectiveHeight: number;
            const isRound = shape === 'round';

            if (isRound) {
                const circleDims = getCircleDimensions(capacity);
                effectiveWidth = circleDims.radius * 2;
                effectiveHeight = circleDims.radius * 2;
            } else {
                const rectDims = getTableDimensions(shape, capacity, width, height);
                effectiveWidth = rectDims.width;
                effectiveHeight = rectDims.height;
            }

            const clamped = clampToRoomBounds({
                x: snappedX,
                y: snappedY,
                width: effectiveWidth,
                height: effectiveHeight,
                isCenterAnchored: isRound,
                roomWidth: panBoundsConfig.roomWidth,
                roomHeight: panBoundsConfig.roomHeight,
            });

            // Snap visual position immediately
            e.target.position({x: clamped.x, y: clamped.y});

            onDragEnd?.(table.id, clamped.x, clamped.y);
        },
        [gridStep, onDragEnd, table.id, shape, capacity, width, height, panBoundsConfig]
    );

    const handleDragMove = useCallback(
        (e: KonvaDragEvent) => {
            const rawX = e.target.x();
            const rawY = e.target.y();

            let effectiveWidth: number;
            let effectiveHeight: number;
            const isRound = shape === 'round';

            if (isRound) {
                const circleDims = getCircleDimensions(capacity);
                effectiveWidth = circleDims.radius * 2;
                effectiveHeight = circleDims.radius * 2;
            } else {
                const rectDims = getTableDimensions(shape, capacity, width, height);
                effectiveWidth = rectDims.width;
                effectiveHeight = rectDims.height;
            }

            const clamped = clampToRoomBounds({
                x: rawX,
                y: rawY,
                width: effectiveWidth,
                height: effectiveHeight,
                isCenterAnchored: isRound,
                roomWidth: panBoundsConfig.roomWidth,
                roomHeight: panBoundsConfig.roomHeight,
            });

            e.target.position({x: clamped.x, y: clamped.y});
        },
        [shape, capacity, width, height, panBoundsConfig]
    );

    return (
        <Group
            x={positionX ?? 0}
            y={positionY ?? 0}
            rotation={rotation ?? 0}
            listening={!previewMode || tableClickable}
            draggable={!previewMode}
            onClick={(!previewMode || tableClickable) ? (onTableClick ? () => onTableClick(table.id) : undefined) : undefined}
            onTap={(!previewMode || tableClickable) ? (onTableClick ? () => onTableClick(table.id) : undefined) : undefined}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragMove={handleDragMove}
        >
            {shapeEl}

            {selectionRingEl}

            {/* Label — centered horizontally and vertically */}
            <Text
                text={label}
                x={centerX - textWidth / 2}
                y={centerY - 10}
                width={textWidth}
                height={20}
                align='center'
                verticalAlign='middle'
                fill={colors.text}
                fontSize={12}
                fontStyle='bold'
            />

        </Group>
    );
}

export default TableShape;
