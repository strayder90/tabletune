import React from 'react';
import {Group, Circle, Rect, Text} from 'react-konva';

import {DEFAULT_STATUS_COLORS, getTableDimensions, getCircleDimensions, getCornerRadius} from '../utils/tableUtils';
import type {TableShapeProps} from '../types';

/**
 * Renders a single table as a Konva Group, color-coded by reservation status
 * and shaped by table type.
 *
 * Read-only in Step 4 — no drag, no selection, no click handlers.
 * `listening={true}` prepares for pointer events in Step 5+.
 */
function TableShape({table, onClick}: TableShapeProps): React.JSX.Element {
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

    return (
        <Group
            x={positionX ?? 0}
            y={positionY ?? 0}
            rotation={rotation ?? 0}
            listening={true}
            onClick={onClick ? () => onClick(table.id) : undefined}
        >
            {shapeEl}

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
