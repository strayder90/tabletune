import React, {useEffect, useState, useCallback, useLayoutEffect, useRef} from 'react';
import {Stage, Layer, Line, Rect, Circle, Shape, Text, useStrictMode} from 'react-konva';
import type Konva from 'konva';
import {Box} from '@mui/material';

import GridLayer from '@modules/floorEditor/components/GridLayer';
import TableLayer from '@modules/floorEditor/components/TableLayer';
import {StructureLayer} from '@modules/floorEditor/components/StructureLayer';
import type {FloorCanvasProps, TransformState} from '@modules/floorEditor/types';
import {MIN_ZOOM, MAX_ZOOM} from '@modules/floorEditor/utils/gridUtils';
import {useButtonPan} from '@modules/floorEditor/hooks/useButtonPan';
import {claimForPinch, clampPosition, computeFitTransform} from '@modules/floorEditor/utils/canvasGestures';
import {floorTransform, ViewRotation} from '@modules/floorEditor/utils/viewRotation';
import {zoneRectangle} from '@modules/floorEditor/utils/zoneGeometry';
import {groupTranslation, type CanvasKey, type CanvasObject} from '@modules/floorEditor/utils/canvasTools';
import {alignmentGuides, unionBox, type AxisGuide} from '@modules/floorEditor/utils/smartGuides';
import {GUIDE_X, GUIDE_Y} from '@modules/floorEditor/utils/snapUtils';
import {pauseHitDetection, resumeHitDetection} from '@modules/floorEditor/utils/hitDetection';
import {setStageDraggable} from '@modules/floorEditor/utils/stageDrag';
import {lockPageZoom} from '@utils/pageZoom';

// ── Gesture constants ──
const DOUBLE_TAP_THRESHOLD = 300; // ms
const DOUBLE_TAP_ZOOM_IN_FACTOR = 1.8;
/** How far a finger may slip and still tap, in screen pixels. Browsers use about the same. */
const TAP_TOLERANCE = 10;

// Screen pixels, so both feel the same at every zoom level.
const GUIDE_TOLERANCE = 6;
const MARQUEE_THRESHOLD = 4;

const GUIDE_COLOR = '#F472B6';
const COLLISION_COLOR = '#EF4444';

function FloorCanvas({
    multiSelectedKeys, dragObjects, groupedKeys, guideObjects, collisions, lockedTableIds, onMarquee, onGroupMove, measureMode = false, measurePoints = [], onMeasurePoint,
    zoneDrawing = false, inspectZoneDraw, onZoneDraw,
    layoutTables, viewRotation,
    structureElements = [], decorElements = [], selectedDecorId, onDecorSelect, onDecorChange, objectOrder, selectedStructureId, onStructureSelect, onStructureChange,
    drawStructureType, onDrawStructure,
    editor, panMode, onEditTable, snapStep,
    eventId,
    floorMapId,
    venueId,
    showGrid = true,
    previewMode = false,
    tableClickable = false,
    interactive = true,
    backgroundColor,
    canvasViewportRef,
    gridStep,
    selectedTableId,
    highlightedTableId,
    highlightedTableIds,
    highlightSelectedTable,
    visibleTableIds,
    onTableClick,
    onCanvasClick,
    onMouseMove,
    onFloorMapChange,
    onTableWriteError,
    panBoundsConfig,
    roomWidth,
    roomHeight,
    stageRef,
    canvasContainerRef,
    containerWidth,
    containerHeight,
    scale,
    position,
    handleWheel,
    handleDragEnd,
    handleDragStart,
    isDragging,
    transformRef,
    commitTransform,
    tableStatusOverride,
}: FloorCanvasProps): React.JSX.Element {
    useStrictMode(true);
    useEffect(lockPageZoom, []);

    const localContainerRef = useRef<HTMLDivElement | null>(null);
    const [isTableDragging, setTableIsDragging] = useState(false);
    const drawStart = useRef<{x: number; y: number} | null>(null);
    const objectDrag = useRef<{anchor: CanvasObject; objects: CanvasObject[]; others: CanvasObject[];
        nodes: {object: CanvasObject; node: Konva.Node}[]} | null>(null);
    const guides = useRef<{vertical: AxisGuide | null; horizontal: AxisGuide | null}>({vertical: null, horizontal: null});
    const guideShape = useRef<Konva.Shape>(null);
    const marqueeEnd = useRef<{x: number; y: number} | null>(null);
    const marquee = !!editor && !!onMarquee && !panMode && !previewMode && !drawStructureType && !zoneDrawing && !measureMode;
    const canDragStage = !drawStructureType && !zoneDrawing && !measureMode && !marquee;
    const stageDraggable = useRef(canDragStage);
    const justDrew = useRef(false);
    const [drawEnd, setDrawEnd] = useState<{x: number; y: number} | null>(null);

    // ── Gesture refs (stable mutable state, no React re-renders) ──
    const gestureRef = useRef({
        isPanning: false,
        isPinching: false,
        isTap: true,
        touchStartX: 0,
        touchStartY: 0,
        lastTouchX: 0,
        lastTouchY: 0,
        initialPinchDistance: 0,
        initialPinchScale: 1,
        originX: 0,
        originY: 0,
        lastPinchMidX: 0,
        lastPinchMidY: 0,
        lastTapTime: 0,
        lastTapX: 0,
        lastTapY: 0,
    });

    const panBounds = panBoundsConfig;

    useLayoutEffect(() => {
        stageDraggable.current = canDragStage;
    }, [canDragStage]);

    // ── Apply current transformRef to Konva stage ──
    const applyTransform = useCallback((t?: TransformState) => {
        const stage = stageRef.current;

        if (!stage) return;
        const tr = t ?? transformRef.current;
        // Repaints by itself, but only for something new: a tap that moved nothing costs nothing.
        stage.setAttrs({x: tr.x, y: tr.y, scaleX: tr.scale, scaleY: tr.scale});
    }, [stageRef, transformRef]);

    // ── Clamp then commit (called only at gesture end, never mid-gesture) ──
    const clampAndCommit = useCallback(() => {
        const t = transformRef.current;
        let clamped: TransformState = t;

        if (panBounds && containerWidth > 0 && containerHeight > 0) {
            clamped = clampPosition(
                t,
                containerWidth,
                containerHeight,
                panBounds.roomWidth,
                panBounds.roomHeight,
                panBounds.padding
            );
        }
        transformRef.current = clamped;
        applyTransform(clamped);
        commitTransform();
    }, [transformRef, applyTransform, commitTransform, panBounds, containerWidth, containerHeight]);

    // ── Touch event handlers ──
    const handleTouchStart = useCallback((e: TouchEvent) => {
        // Konva calls every touch a tap that ends on the table where it began. While the floor moves, the table comes along with the finger.
        gestureRef.current.isTap = e.touches.length === 1;
        gestureRef.current.touchStartX = e.touches[0].clientX;
        gestureRef.current.touchStartY = e.touches[0].clientY;

        const stage = stageRef.current;

        if (!stage) return;

        // One finger draws the wall. Two fingers still zoom and pan.
        if ((drawStructureType || zoneDrawing || measureMode) && e.touches.length === 1) return;

        if (editor && !panMode && e.touches.length === 1) {
            const pointer = stage.getPointerPosition();

            if (pointer && stage.getIntersection(pointer)) return;
        }

        if (e.touches.length > 1 && !claimForPinch(stage)) return;

        // Disable Konva drag during touch to eliminate conflicting handlers
        setStageDraggable(stage, false);

        if (e.touches.length === 2) {
            e.preventDefault();
            const g = gestureRef.current;
            g.isPinching = true;
            g.isPanning = false;
            g.initialPinchDistance = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            g.initialPinchScale = transformRef.current.scale;
            const rect = viewRotation === undefined ? undefined : stage.content.getBoundingClientRect();

            g.originX = rect?.left ?? 0;
            g.originY = rect?.top ?? 0;
            g.lastPinchMidX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
            g.lastPinchMidY = (e.touches[0].clientY + e.touches[1].clientY) / 2;

            return;
        }

        if (e.touches.length === 1) {
            const g = gestureRef.current;
            g.isPanning = true;
            g.isPinching = false;
            g.lastTouchX = e.touches[0].clientX;
            g.lastTouchY = e.touches[0].clientY;
            // Double-tap detection
            // When the finger landed. The clock of a phone can be corrected between two taps.
            const now = e.timeStamp;
            const touchX = e.touches[0].clientX;
            const touchY = e.touches[0].clientY;

            if (
                now - g.lastTapTime < DOUBLE_TAP_THRESHOLD &&
                g.lastTapTime > 0 &&
                Math.abs(touchX - g.lastTapX) < 30 &&
                Math.abs(touchY - g.lastTapY) < 30
            ) {
                // Verify tap was on stage background (not a table)
                const target = document.elementFromPoint(touchX, touchY);
                const stageContent = stage.content;

                if (target && stageContent && (target === stageContent || stageContent.contains(target))) {
                    e.preventDefault();
                    g.lastTapTime = 0;

                    // Toggle zoom in/out relative to auto-fit baseline
                    const current = transformRef.current;
                    const bounds = viewRotation === undefined ? undefined : stageContent.getBoundingClientRect();
                    const x = touchX - (bounds?.left ?? 0);
                    const y = touchY - (bounds?.top ?? 0);

                    if (bounds && stage.getIntersection({x, y})) return;
                    const fit = computeFitTransform({width: containerWidth, height: containerHeight},
                        {width: panBounds?.roomWidth ?? roomWidth, height: panBounds?.roomHeight ?? roomHeight}, panBounds?.fitInset);
                    const autoFitScale = viewRotation === undefined ? Math.min(containerWidth / roomWidth, containerHeight / roomHeight) * 0.9 : fit.scale;
                    const isZoomedIn = current.scale > autoFitScale * 1.3;

                    const targetScale = isZoomedIn
                        ? Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, autoFitScale))
                        : Math.min(current.scale * DOUBLE_TAP_ZOOM_IN_FACTOR, MAX_ZOOM);

                    // Finger-anchored zoom at tap point (no mid-gesture clamp — clampAndCommit handles it)
                    const canvasX = (x - current.x) / current.scale;
                    const canvasY = (y - current.y) / current.scale;
                    const targetX = x - canvasX * targetScale;
                    const targetY = y - canvasY * targetScale;

                    transformRef.current = isZoomedIn && viewRotation !== undefined ? fit : {x: targetX, y: targetY, scale: targetScale};
                    clampAndCommit();

                    return;
                }
            }

            g.lastTapTime = now;
            g.lastTapX = touchX;
            g.lastTapY = touchY;
        }
    }, [editor, panMode, drawStructureType, zoneDrawing, measureMode, stageRef, transformRef, clampAndCommit, containerWidth, containerHeight,
        roomWidth, roomHeight, panBounds, viewRotation]);

    const handleTouchMove = useCallback((e: TouchEvent) => {
        const g = gestureRef.current;

        if (Math.hypot(e.touches[0].clientX - g.touchStartX, e.touches[0].clientY - g.touchStartY) > TAP_TOLERANCE) g.isTap = false;

        if (g.isPanning && e.touches.length === 1) {
            e.preventDefault();
            const currentX = e.touches[0].clientX;
            const currentY = e.touches[0].clientY;
            const deltaX = currentX - g.lastTouchX;
            const deltaY = currentY - g.lastTouchY;

            const t = transformRef.current;
            transformRef.current = {
                x: t.x + deltaX,
                y: t.y + deltaY,
                scale: t.scale,
            };
            applyTransform();

            g.lastTouchX = currentX;
            g.lastTouchY = currentY;
        } else if (g.isPinching && e.touches.length === 2) {
            e.preventDefault();

            if (stageRef.current) pauseHitDetection(stageRef.current);

            const currentDistance = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );

            if (g.initialPinchDistance > 0) {
                const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
                const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
                const t = transformRef.current;

                // 1. Apply midpoint delta as screen-space translation (1:1 finger tracking)
                const panX = midX - g.lastPinchMidX;
                const panY = midY - g.lastPinchMidY;
                const pannedX = t.x + panX;
                const pannedY = t.y + panY;

                // 2. Cumulative scale: ratio against initial distance (stable, no drift)
                const ratio = currentDistance / g.initialPinchDistance;
                const newScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, g.initialPinchScale * ratio));

                // 3. Compute world point at midpoint using CURRENT (post-pan) transform
                const worldX = (midX - g.originX - pannedX) / t.scale;
                const worldY = (midY - g.originY - pannedY) / t.scale;

                // 4. Apply zoom anchored at midpoint
                transformRef.current = {
                    x: midX - g.originX - worldX * newScale,
                    y: midY - g.originY - worldY * newScale,
                    scale: newScale,
                };
                applyTransform();

                // 5. Store midpoint for next frame's delta
                g.lastPinchMidX = midX;
                g.lastPinchMidY = midY;
            }
        }
    }, [stageRef, transformRef, applyTransform]);

    const handleTouchEnd = useCallback((e: TouchEvent) => {
        const g = gestureRef.current;

        // Transition: one finger lifted during pinch → switch to pan with remaining finger
        if (g.isPinching && e.touches.length === 1) {
            g.isPanning = true;
            g.isPinching = false;
            g.lastTouchX = e.touches[0].clientX;
            g.lastTouchY = e.touches[0].clientY;

            return;
        }

        // Konva has already reported the tap by now. The next click may come from a mouse.
        if (e.touches.length === 0) g.isTap = true;

        // All fingers up → clamp & commit, re-enable Konva drag
        if (e.touches.length === 0 && (g.isPanning || g.isPinching)) {
            resumeHitDetection(stageRef.current);
            clampAndCommit();
            g.isPanning = false;
            g.isPinching = false;
            setStageDraggable(stageRef.current, stageDraggable.current);
        }
    }, [clampAndCommit, stageRef]);

    // ── Attach native touch DOM listeners to container ──
    useEffect(() => {
        const container = localContainerRef.current;

        if (!container) return;

        container.addEventListener('touchstart', handleTouchStart, {passive: false});
        container.addEventListener('touchmove', handleTouchMove, {passive: false});
        container.addEventListener('touchend', handleTouchEnd);
        container.addEventListener('touchcancel', handleTouchEnd);

        return () => {
            container.removeEventListener('touchstart', handleTouchStart);
            container.removeEventListener('touchmove', handleTouchMove);
            container.removeEventListener('touchend', handleTouchEnd);
            container.removeEventListener('touchcancel', handleTouchEnd);
        };
    }, [handleTouchStart, handleTouchMove, handleTouchEnd]);

    // The left button selects in the editor, so the right and middle ones move the floor.
    const panBy = useCallback((dx: number, dy: number) => {
        const t = transformRef.current;

        if (stageRef.current) pauseHitDetection(stageRef.current);
        transformRef.current = {...t, x: t.x + dx, y: t.y + dy};
        applyTransform();
    }, [stageRef, transformRef, applyTransform]);
    const endPan = useCallback(() => {
        resumeHitDetection(stageRef.current);
        clampAndCommit();
    }, [stageRef, clampAndCommit]);

    useButtonPan({enabled: !!editor, containerRef: localContainerRef, onPan: panBy, onPanEnd: endPan});

    const handleTableDragStart = useCallback((_tableId: string) => {
        setStageDraggable(stageRef.current, false);
        setTableIsDragging(true);
    }, [stageRef]);

    const handleTableDragEnd = useCallback((_tableId: string) => {
        setStageDraggable(stageRef.current, stageDraggable.current);
        setTableIsDragging(false);
    }, [stageRef]);

    // Sync zoom/pan state to the ref on every change
    useEffect(() => {
        canvasViewportRef.current = {
            scale,
            position,
            containerSize: {width: containerWidth, height: containerHeight},
        };
    }, [scale, position, containerWidth, containerHeight, canvasViewportRef]);

    // Correct Konva Stage dimensions if React props are stale
    useLayoutEffect(() => {
        const stage = stageRef.current;
        const containerEl = localContainerRef.current;

        if (!stage || !containerEl) return;

        const actualWidth = containerEl.offsetWidth;
        const actualHeight = containerEl.offsetHeight;
        const roundedW = Math.round(actualWidth);
        const roundedH = Math.round(actualHeight);

        if (roundedW !== containerWidth || roundedH !== containerHeight) {
            stage.width(roundedW);
            stage.height(roundedH);
        }
    }, [containerWidth, containerHeight, stageRef]);

    function startDrawing(event?: Konva.KonvaEventObject<MouseEvent | TouchEvent>) {
        const button = marquee && event && 'button' in event.evt && event.target === event.currentTarget ? event.evt.button : null;
        const selecting = button === 0;

        if (!drawStructureType && !zoneDrawing && !selecting) return;
        drawStart.current = stageRef.current?.getRelativePointerPosition() ?? null;

        // The button can be released outside the canvas. Inside it, the stage has already finished by then.
        if (selecting) window.addEventListener('mouseup', () => finish.current(), {once: true});
    }

    const continueDrawing = useCallback(() => {
        if (!drawStart.current) return;
        const end = stageRef.current?.getRelativePointerPosition() ?? null;

        if (!marquee) {
            setDrawEnd(end);

            return;
        }
        marqueeEnd.current = end;
        guideShape.current?.getLayer()?.batchDraw();
    }, [stageRef, marquee]);

    function cancelDrawing() {
        drawStart.current = null;
        setDrawEnd(null);

        if (!marqueeEnd.current) return;
        marqueeEnd.current = null;
        guideShape.current?.getLayer()?.batchDraw();
    }

    function finishDrawing() {
        const start = drawStart.current;
        const end = stageRef.current?.getRelativePointerPosition();

        cancelDrawing();

        if (!start || !end) return;

        if (zoneDrawing) {
            const rect = zoneRectangle(start, end, roomWidth, roomHeight);

            if (rect.width < 8 || rect.height < 8) return;
            justDrew.current = true;
            setTimeout(() => {justDrew.current = false;});
            onZoneDraw?.(rect);

            return;
        }

        if (marquee) {
            if (Math.hypot(end.x - start.x, end.y - start.y) * scale < MARQUEE_THRESHOLD) return;
            justDrew.current = true;
            setTimeout(() => {justDrew.current = false;});
            onMarquee?.(zoneRectangle(start, end, roomWidth, roomHeight));

            return;
        }

        if (!drawStructureType) return;
        // Konva reports the same release as a click, which would deselect the new wall.
        justDrew.current = true;
        setTimeout(() => {justDrew.current = false;});
        onDrawStructure?.(start, end);
    }

    const finish = useRef(finishDrawing);

    useLayoutEffect(() => {
        finish.current = finishDrawing;
    });

    /** Leaves out what Konva takes for a tap although the fingers zoomed or moved the floor. */
    function unlessMoving(select?: (id: string) => void) {
        return select && ((id: string) => {
            if (gestureRef.current.isTap) select(id);
        });
    }

    function handleStageClick(event: Konva.KonvaEventObject<Event>) {
        if (!gestureRef.current.isTap) return;

        if (measureMode) {
            const point = stageRef.current?.getRelativePointerPosition();

            if (point) onMeasurePoint?.(point);

            return;
        }

        if (justDrew.current || event.target !== event.currentTarget) return;
        onCanvasClick?.(event as unknown as {target: EventTarget; currentTarget: EventTarget});
    }

    function showGuides(vertical: AxisGuide | null, horizontal: AxisGuide | null) {
        guides.current = {vertical, horizontal};
        guideShape.current?.getLayer()?.batchDraw();
    }

    function startObjectDrag(event: Konva.KonvaEventObject<DragEvent>) {
        const stage = stageRef.current;
        const anchor = guideObjects?.find(({key}) => event.target.id() === 'canvas-' + key);

        if (anchor && stage) {
            const together = dragObjects?.(anchor.key) ?? [];
            // A wall on its own joins other walls end to end, which guides would work against.
            const wall = structureElements.some(({id, type}) => type === 'wall' && anchor.key === 'structure:' + id);
            const objects = together.length || wall ? together : [anchor];
            const moving = new Set<CanvasKey>(objects.map(({key}) => key));
            const nodes = objects.flatMap((object) => {
                const node = stage.findOne((candidate: Konva.Node) => candidate.id() === 'canvas-' + object.key);

                return node ? [{object, node}] : [];
            });

            if (objects.length) objectDrag.current = {anchor, objects, nodes, others: guideObjects?.filter(({key}) => !moving.has(key)) ?? []};
        }
        handleDragStart(event);
    }

    function moveObjectDrag(event: Konva.KonvaEventObject<DragEvent>) {
        const drag = objectDrag.current;

        if (!drag || event.target.id() !== 'canvas-' + drag.anchor.key) return;
        const {dx, dy} = groupTranslation(drag.objects,
            event.target.x() - drag.anchor.x, event.target.y() - drag.anchor.y, roomWidth, roomHeight);
        const bounds = unionBox(drag.objects);
        const {vertical, horizontal} = alignmentGuides({...bounds, left: bounds.left + dx, top: bounds.top + dy},
            drag.others, GUIDE_TOLERANCE / scale);
        const x = dx + (vertical?.delta ?? 0);
        const y = dy + (horizontal?.delta ?? 0);

        for (const {object, node} of drag.nodes) node.position({x: object.x + x, y: object.y + y});
        event.target.setAttrs({[GUIDE_X]: !!vertical, [GUIDE_Y]: !!horizontal});
        showGuides(vertical, horizontal);
    }

    function endObjectDrag(event: Konva.KonvaEventObject<DragEvent>) {
        const drag = objectDrag.current;

        if (drag) {
            // The dragged object has reported the move. New positions arrive through props.
            if (drag.nodes.length > 1) for (const {object, node} of drag.nodes) node.position({x: object.x, y: object.y});
            event.target.setAttrs({[GUIDE_X]: false, [GUIDE_Y]: false});
            objectDrag.current = null;
            showGuides(null, null);
        }
        handleDragEnd(event);
    }

    // A second finger means the gesture is a pinch, not a wall.
    const touchDrawing = drawStructureType || zoneDrawing ? {
        onTouchStart: (event: {evt: TouchEvent}) => event.evt.touches.length > 1 ? cancelDrawing() : startDrawing(),
        onTouchMove: continueDrawing,
        onTouchEnd: finishDrawing,
        onTouchCancel: cancelDrawing,
    } : {};

    // Stage mouse move handler for cursor position tracking
    const handleStageMouseMove = useCallback((event: {evt: MouseEvent}) => {
        if (drawStart.current) {
            continueDrawing();

            return;
        }

        if (editor && (event.evt.buttons || isTableDragging || isDragging)) return;

        if (!stageRef.current || !onMouseMove) return;
        const pointer = stageRef.current.getPointerPosition();

        if (!pointer) return;

        const canvasX = (pointer.x - position.x) / scale;
        const canvasY = (pointer.y - position.y) / scale;
        onMouseMove({x: Math.round(canvasX), y: Math.round(canvasY)});
    }, [editor, isDragging, isTableDragging, onMouseMove, position.x, position.y, scale, stageRef, continueDrawing]);

    const setContainer = useCallback((node: HTMLDivElement | null) => {
        localContainerRef.current = node;
        canvasContainerRef(node);
    }, [canvasContainerRef]);

    const cursorStyle = isDragging
        ? 'grabbing'
        : isTableDragging
            ? 'default'
            : 'grab';

    const renderScene = (tables?: Map<string, React.ReactElement>, tableData?: import('@/types/firestore').Table[]) => (
        <StructureLayer elements={structureElements} decor={decorElements} selectedDecorId={panMode ? null : selectedDecorId}
            multiSelectedKeys={multiSelectedKeys} groupedKeys={groupedKeys} onGroupMove={onGroupMove}
            onDecorSelect={panMode ? undefined : unlessMoving(onDecorSelect)} onDecorChange={onDecorChange}
            tables={tables} tableData={tableData} objectOrder={objectOrder} selectedId={panMode ? null : selectedStructureId}
            editor={!!editor && !!onStructureChange && !previewMode && !panMode && !drawStructureType && !zoneDrawing && !measureMode}
            onSelect={panMode ? undefined : unlessMoving(onStructureSelect)} onChange={onStructureChange}
            roomWidth={roomWidth} roomHeight={roomHeight} snapStep={snapStep ?? gridStep}/>
    );

    return (
        <Box
            ref={setContainer}
            sx={{
                width: '100%',
                height: '100%',
                overflow: 'hidden',
                position: 'relative',
                minHeight: '100%',
                touchAction: 'none',
                '&[data-panning] *': {cursor: 'grabbing !important'},
            }}
            data-event-id={eventId}
            data-testid='floor-canvas-container'
        >
            {containerWidth > 0 && containerHeight > 0 && (
                <Stage
                    ref={stageRef}
                    width={containerWidth}
                    height={containerHeight}
                    {...floorTransform(viewRotation ?? 0, roomWidth, roomHeight)}
                    scaleX={scale}
                    scaleY={scale}
                    x={position.x}
                    y={position.y}
                    draggable={!isTableDragging && canDragStage}
                    onMouseDown={startDrawing}
                    onMouseUp={finishDrawing}
                    {...touchDrawing}
                    onWheel={handleWheel}
                    onDragStart={startObjectDrag}
                    onDragMove={moveObjectDrag}
                    onDragEnd={endObjectDrag}
                    onClick={handleStageClick}
                    onTap={handleStageClick}
                    onMouseMove={handleStageMouseMove}
                    style={{cursor: drawStructureType || zoneDrawing || measureMode ? 'crosshair' : editor && !panMode && !isDragging ? 'default' : cursorStyle}}
                >
                    <ViewRotation.Provider value={viewRotation}>
                    {/* Bottom layer: Grid + room background */}
                    <Layer listening={false}>
                        <GridLayer
                            showGrid={showGrid}
                            previewMode={previewMode}
                            roomWidth={roomWidth}
                            roomHeight={roomHeight}
                            backgroundColor={backgroundColor ?? '#333333'}
                            gridStep={gridStep}
                        />
                    </Layer>

                    {floorMapId ? (
                        <TableLayer
                            multiSelectedKeys={multiSelectedKeys} groupedKeys={groupedKeys} lockedTableIds={lockedTableIds} onGroupMove={onGroupMove}
                            layoutTables={layoutTables}
                            renderScene={renderScene}
                            editor={editor} panMode={editor ? false : panMode} onEditTable={onEditTable}
                            floorMapId={floorMapId}
                            venueId={venueId}
                            gridStep={snapStep ?? gridStep}
                            selectedTableId={panMode ? undefined : selectedTableId}
                            highlightedTableId={highlightedTableId}
                            highlightedTableIds={highlightedTableIds}
                            highlightSelectedTable={highlightSelectedTable}
                            visibleTableIds={visibleTableIds}
                            tableClickable={tableClickable}
                            onTableClick={drawStructureType || panMode || measureMode ? undefined : unlessMoving((id) => {if (!justDrew.current) onTableClick?.(id);})}
                            onTableDragStart={handleTableDragStart}
                            onTableDragEnd={handleTableDragEnd}
                            onFloorMapChange={onFloorMapChange}
                            onTableWriteError={onTableWriteError}
                            panBoundsConfig={panBoundsConfig}
                            previewMode={previewMode}
                            interactive={interactive && !drawStructureType && !measureMode && !(editor && panMode)}
                            tableStatusOverride={tableStatusOverride}
                        />
                    ) : <Layer>{renderScene()}</Layer>}
                    {measureMode && measurePoints.length > 0 && <Layer listening={false}>
                        {measurePoints.map((point, index) => <Circle key={index} {...point} radius={4 / scale} fill='#67A2FF'/>)}
                        {measurePoints.length === 2 && <>
                            <Line points={measurePoints.flatMap(({x, y}) => [x, y])} stroke='#67A2FF' strokeWidth={2 / scale} dash={[6 / scale, 4 / scale]}/>
                            <Text x={(measurePoints[0].x + measurePoints[1].x) / 2} y={(measurePoints[0].y + measurePoints[1].y) / 2 - 20 / scale}
                                text={Math.hypot(measurePoints[1].x - measurePoints[0].x, measurePoints[1].y - measurePoints[0].y).toFixed(1) + ' units'}
                                fontSize={14 / scale} fill='#FFFFFF' stroke='#151A25' strokeWidth={3 / scale} fillAfterStrokeEnabled/>
                        </>}
                    </Layer>}
                    {editor && !previewMode && <Layer listening={false}>
                        {collisions?.map(({key, points}) => <Line key={key} points={points} closed stroke={COLLISION_COLOR}
                            strokeWidth={2} strokeScaleEnabled={false} dash={[6, 4]}/>)}
                        <Shape ref={guideShape} sceneFunc={(context) => {
                            const {vertical, horizontal} = guides.current;

                            context.beginPath();

                            if (vertical) {
                                context.moveTo(vertical.at, vertical.from);
                                context.lineTo(vertical.at, vertical.to);
                            }

                            if (horizontal) {
                                context.moveTo(horizontal.from, horizontal.at);
                                context.lineTo(horizontal.to, horizontal.at);
                            }
                            context.setAttr('strokeStyle', GUIDE_COLOR);
                            context.setAttr('lineWidth', 1.5 / scale);
                            context.stroke();

                            if (!drawStart.current || !marqueeEnd.current) return;
                            const {x, y, width, height} = zoneRectangle(drawStart.current, marqueeEnd.current, roomWidth, roomHeight);

                            context.setAttr('fillStyle', 'rgba(91, 140, 255, 0.15)');
                            context.fillRect(x, y, width, height);
                            context.setAttr('strokeStyle', '#5B8CFF');
                            context.setAttr('lineWidth', 1 / scale);
                            context.strokeRect(x, y, width, height);
                        }}/>
                    </Layer>}
                    {drawStart.current && drawEnd && zoneDrawing && (() => {
                        const rect = zoneRectangle(drawStart.current, drawEnd, roomWidth, roomHeight);
                        const invalid = inspectZoneDraw?.(rect);

                        return <Layer listening={false}><Rect {...rect} fill={invalid ? '#EF4444' : '#6366F1'} opacity={0.25}/>
                            <Rect {...rect} stroke={invalid ? '#EF4444' : '#5B8CFF'} strokeWidth={2}/></Layer>;
                    })()}
                    {drawStart.current && drawEnd && drawStructureType && <Layer listening={false}>
                        <Line points={[drawStart.current.x, drawStart.current.y, drawEnd.x, drawEnd.y]}
                            stroke='#5B8CFF' strokeWidth={3} dash={[8, 5]}/>
                    </Layer>}
                    </ViewRotation.Provider>
                </Stage>
            )}
        </Box>
    );
}

// Drawing a floor again takes a phone longer than the dialog that opens over it.
export default React.memo(FloorCanvas);
