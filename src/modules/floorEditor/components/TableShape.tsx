import React, {useCallback} from 'react';
import {Group, Circle, Rect, Text} from 'react-konva';
import type Konva from 'konva';

import {DEFAULT_STATUS_COLORS, getTableDimensions, getCircleDimensions, getCornerRadius} from '../utils/tableUtils';
import {snapToGrid} from '../utils/snapUtils';
import type {TableShapeProps} from '../types';

interface KonvaDragEvent {
    target: {
        x: () => number;
        y: () => number;
        // eslint-disable-next-line no-unused-vars
        position: (pos: {x: number; y: number}) => void;
    };
    currentTarget: Konva.Node;
}

/**
 * Renders a single table as a Konva Group, color-coded by reservation status
 * and shaped by table type.
 *
 * Tables are draggable — on drag end, the position snaps to the nearest
 * grid step and fires `onDragEnd`.
 */
function TableShape({table, gridStep, isSelected, onTableClick, onDragEnd}: TableShapeProps): React.JSX.Element {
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
    const selectionRingEl: React.JSX.Element | null = isSelected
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

    const handleDragEnd = useCallback(
        (e: KonvaDragEvent) => {
            const rawX = e.target.x();
            const rawY = e.target.y();
            const snappedX = snapToGrid(rawX, gridStep);
            const snappedY = snapToGrid(rawY, gridStep);

            // Snap visual position immediately
            e.target.position({x: snappedX, y: snappedY});

            onDragEnd?.(table.id, snappedX, snappedY);
        },
        [gridStep, onDragEnd, table.id]
    );

    return (
        <Group
            x={positionX ?? 0}
            y={positionY ?? 0}
            rotation={rotation ?? 0}
            listening={true}
            draggable={true}
            onClick={onTableClick ? () => onTableClick(table.id) : undefined}
            onTap={onTableClick ? () => onTableClick(table.id) : undefined}
            onDragEnd={handleDragEnd}
        >
            {shapeEl}

            {selectionRingEl}

            {/* Label — centered horizontally, above vertical center */}
            <Text
                text={label}
                x={centerX - textWidth / 2}
                y={centerY - 14}
                width={textWidth}
                height={20}
                align='center'
                fill={colors.text}
                fontSize={12}
                fontStyle='bold'
            />

            {/* Capacity — centered horizontally, below label */}
            <Text
                text={`(${capacity})`}
                x={centerX - textWidth / 2}
                y={centerY + 2}
                width={textWidth}
                height={16}
                align='center'
                fill={colors.text}
                fontSize={10}
            />
        </Group>
    );
}

export default TableShape;
