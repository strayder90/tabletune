import {memo, useCallback, useContext, useEffect, useRef} from 'react';
import type React from 'react';
import Konva from 'konva';
import {Group, Circle, Rect, Text} from 'react-konva';

import type {KonvaDragEvent, TableShapeProps} from '@modules/floorEditor/types';
import {ViewRotation} from '@modules/floorEditor/utils/viewRotation';
import {HIGHLIGHT_BLINK, TABLE_SURFACE, getTableStatusColors, getTableDimensions, getCircleDimensions, getCornerRadius} from '@modules/floorEditor/utils/tableUtils';
import {snapDropped} from '@modules/floorEditor/utils/snapUtils';

import {TableHandles, TableSeats} from './EditorTable';
import {boundTable} from '../utils/editorGeometry';

// Mirrors theme.palette.error.light — Konva shapes need a literal here.
// Reserved for the highlighted reservation on operational floors (previewMode + tableClickable).
const OPERATIONAL_HIGHLIGHT_COLOR = '#F87171';

// Mirrors theme.palette.primary.main — a calm, non-alarming editor selection cue.
const EDITOR_SELECTION_COLOR = '#5B8CFF';

// How far chairs stick out from the tabletop.
const SEAT_REACH = 13;

// Fills the highlighted table so it is easy to spot. The last two digits are 50% opacity.
const OPERATIONAL_HIGHLIGHT_FILL = OPERATIONAL_HIGHLIGHT_COLOR + '80';

/**
 * Renders a single table as a Konva Group, color-coded by reservation status
 * and shaped by table type.
 *
 * Tables are draggable — on drag end, the position snaps to the nearest
 * grid step, is clamped to room bounds, and fires `onDragEnd`.
 *
 * During drag, the position is clamped to room bounds in real time.
 * In preview mode, tables are non-interactive (listening=false, no selection ring).
 * Editor selection is always a static, non-red ring — the blinking red highlight is reserved
 * for operational floors (previewMode + tableClickable). The status border is drawn over it,
 * so the status stays readable.
 * In a read-only (non-interactive) canvas the table is still selectable — the
 * read-only properties panel is a useful read view — but it is NOT draggable,
 * so a viewer can never fire a `tables` UPDATE the rules would refuse.
 */
function TableShape({
    editor, panMode, onEditTable,
    table,
    gridStep,
    isSelected, multiSelection,
    previewMode = false,
    tableClickable = false,
    interactive = true,
    onTableClick,
    onDragEnd,
    onDragStart,
    panBoundsConfig,
    statusOverride,
}: TableShapeProps): React.JSX.Element {
    const {shape, label, capacity, positionX, positionY, rotation, width, height} = table;
    const effectiveStatus = statusOverride ?? 'free';

    // Two independent reasons a table must not move: the user opened the
    // presentation view, or the resolved role has no `tables` write bit.
    const isDraggable = !previewMode && interactive && !panMode;
    const group = useRef<Konva.Group>(null);

    const colors = getTableStatusColors(effectiveStatus);
    const cornerRadius = getCornerRadius(shape);

    // Active status tables get a thicker border and subtle glow matching the status color
    const isStatusActive = effectiveStatus !== 'free';
    const shadow = isStatusActive
        // The last two digits are 30% opacity.
        ? {color: colors.stroke + '4D', blur: 8, offsetY: 0}
        : {color: 'rgba(4, 9, 18, 0.6)', blur: 5, offsetY: 3};
    const borderWidth = isStatusActive ? 3 : 2;

    // Selection is visible in the editor and in preview mode when tables are
    // clickable (operational floors). Only the latter is an operational
    // highlight — the sole path allowed to blink or render red.
    const showSelection = isSelected && (!previewMode || tableClickable);
    const isOperationalHighlight = previewMode && tableClickable;
    const highlightColor = isOperationalHighlight ? OPERATIONAL_HIGHLIGHT_COLOR : EDITOR_SELECTION_COLOR;

    const circleRingRef = useRef<Konva.Circle>(null);
    const rectRingRef = useRef<Konva.Rect>(null);

    // Editor selection is static — a blinking red table reads as an alarm while laying out a floor.
    useEffect(() => {
        const ring = circleRingRef.current ?? rectRingRef.current;

        if (!showSelection || !isOperationalHighlight || !ring) return;

        const blink = new Konva.Tween({
            node: ring,
            opacity: HIGHLIGHT_BLINK.lowOpacity,
            duration: HIGHLIGHT_BLINK.seconds,
            easing: Konva.Easings.EaseInOut,
            yoyo: true,
            repeat: Infinity,
        });
        blink.play();

        return () => {
            blink.destroy();
            ring.opacity(1);
        };
    }, [showSelection, isOperationalHighlight, shape]);

    const dims = shape === 'round'
        ? getCircleDimensions(capacity, table.diameter)
        : getTableDimensions(shape, capacity, width, height);
    const {width: tableWidth, height: tableHeight} = dims;

    const handles = editor && showSelection && isDraggable && !!onEditTable && !multiSelection;
    const appearance = {
        fillLinearGradientStartPoint: {x: 0, y: shape === 'round' ? -tableHeight / 2 : 0},
        fillLinearGradientEndPoint: {x: 0, y: shape === 'round' ? tableHeight / 2 : tableHeight},
        fillLinearGradientColorStops: handles ? [0, '#465F92', 1, '#2B4169'] : [0, TABLE_SURFACE.top, 1, TABLE_SURFACE.bottom],
        stroke: handles ? '#6598FF' : editor ? TABLE_SURFACE.stroke : colors.stroke,
        strokeWidth: editor ? TABLE_SURFACE.strokeWidth : borderWidth,
        // Chairs do not take clicks themselves, so the tabletop reaches out over them.
        hitStrokeWidth: SEAT_REACH * 2,
    };

    const shapeEl: React.JSX.Element = shape === 'round'
        ? (
            <Circle
                radius={dims.radius}
                {...appearance}
            />
        )
        : (
            <Rect
                width={dims.width}
                height={dims.height}
                cornerRadius={cornerRadius}
                {...appearance}
            />
        );

    // Selection ring — rendered slightly larger than the main shape.
    // Blue and static in the editor, filled red and blinking for the operational highlight.
    const ring = {
        stroke: highlightColor, strokeWidth: 3, shadowColor: highlightColor, shadowBlur: 12, shadowOpacity: 0.8,
        ...(isOperationalHighlight ? {fill: OPERATIONAL_HIGHLIGHT_FILL} : {}),
    };
    const selectionRingEl: React.JSX.Element | null = showSelection && !handles
        ? shape === 'round'
            ? (
                <Circle
                    ref={circleRingRef}
                    radius={(dims as {radius: number}).radius + 6}
                    {...ring}
                />
            )
            : (
                <Rect
                    ref={rectRingRef}
                    x={-3}
                    y={-3}
                    width={dims.width + 6}
                    height={dims.height + 6}
                    cornerRadius={cornerRadius}
                    {...ring}
                />
            )
        : null;

    const statusBorder = {stroke: colors.stroke, strokeWidth: borderWidth, listening: false};
    const statusBorderEl = showSelection && isOperationalHighlight && (shape === 'round'
        ? <Circle radius={dims.radius} {...statusBorder}/>
        : <Rect width={dims.width} height={dims.height} cornerRadius={cornerRadius} {...statusBorder}/>);

    // Compute bounding-box center for text placement
    let centerX: number;
    let centerY: number;

    if (shape === 'round') {
        centerX = 0;
        centerY = 0;
    } else {
        centerX = dims.width / 2;
        centerY = dims.height / 2;
    }

    const viewRotation = useContext(ViewRotation);
    const textWidth = dims.width;
    const labelRotation = viewRotation === undefined ? 0 : -viewRotation - (rotation ?? 0);

    const handleDragStart = useCallback(
        (e: KonvaDragEvent) => {
            // Defence in depth behind `draggable`: Konva should never emit a
            // drag start for a non-draggable node, but if a programmatic
            // `setAttrs({draggable:true})` slipped in, do not let the start
            // handler disable stage panning for a gesture that cannot finish.
            if (!isDraggable) return;

            e.target.setAttrs({draggable: true});
            onDragStart?.(table.id);
        },
        [onDragStart, table.id, isDraggable]
    );

    const handleDragEnd = useCallback(
        (e: KonvaDragEvent) => {
            const isRound = shape === 'round';

            const clamped = boundTable({
                ...snapDropped(e.target, gridStep),
                width: tableWidth,
                height: tableHeight,
                round: isRound, rotation: rotation ?? 0,
                roomWidth: panBoundsConfig.roomWidth,
                roomHeight: panBoundsConfig.roomHeight,
            });

            e.target.position(multiSelection ? {x: positionX ?? 0, y: positionY ?? 0} : {x: clamped.x, y: clamped.y});

            onDragEnd?.(table.id, clamped.x, clamped.y);
        },
        [gridStep, onDragEnd, table.id, shape, rotation, tableWidth, tableHeight, panBoundsConfig, multiSelection, positionX, positionY]
    );

    const handleDragMove = useCallback(
        (e: KonvaDragEvent) => {
            const rawX = e.target.x();
            const rawY = e.target.y();

            const isRound = shape === 'round';

            const clamped = boundTable({
                x: rawX,
                y: rawY,
                width: tableWidth,
                height: tableHeight,
                round: isRound, rotation: rotation ?? 0,
                roomWidth: panBoundsConfig.roomWidth,
                roomHeight: panBoundsConfig.roomHeight,
            });

            e.target.position({x: clamped.x, y: clamped.y});
        },
        [shape, rotation, tableWidth, tableHeight, panBoundsConfig]
    );

    return (
        <>
            <Group ref={group} id={'canvas-table:' + table.id}
                x={positionX ?? 0}
                y={positionY ?? 0}
                rotation={rotation ?? 0}
                listening={!panMode && (!previewMode || tableClickable)}
                draggable={isDraggable}
                onClick={(!previewMode || tableClickable) ? (onTableClick ? () => onTableClick(table.id) : undefined) : undefined}
                onTap={(!previewMode || tableClickable) ? (onTableClick ? () => onTableClick(table.id) : undefined) : undefined}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onDragMove={handleDragMove}
            >
                <TableSeats width={tableWidth} height={tableHeight} table={table} shadow={shadow}/>
                {shapeEl}

                {selectionRingEl}

                {statusBorderEl}

                <Text
                    text={label}
                    {...(viewRotation === undefined ? {x: centerX - textWidth / 2, y: centerY - 10} : {
                        x: centerX, y: centerY, offsetX: textWidth / 2, offsetY: 10, rotation: labelRotation, listening: false,
                    })}
                    width={textWidth}
                    height={20}
                    align='center'
                    verticalAlign='middle'
                    fill={editor ? '#FFF' : colors.text}
                    fontSize={viewRotation !== undefined && label.length <= 4 && Math.min(dims.width, dims.height) >= 60
                        ? 18 : TABLE_SURFACE.labelSize}
                    fontStyle='bold'
                />

            </Group>
            {handles && <TableHandles target={group} table={table} width={tableWidth} height={tableHeight}
                panBoundsConfig={panBoundsConfig} onEditTable={onEditTable}/>}
        </>
    );
}

export default memo(TableShape);
