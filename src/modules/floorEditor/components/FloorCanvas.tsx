import React, {useEffect, useState, useCallback, useLayoutEffect, useRef} from 'react';
import {Stage, Layer, useStrictMode} from 'react-konva';
import {Box} from '@mui/material';

import GridLayer from '@modules/floorEditor/components/GridLayer';
import TableLayer from '@modules/floorEditor/components/TableLayer';
import type {FloorCanvasProps, TransformState} from '@modules/floorEditor/types';
import {MIN_ZOOM, MAX_ZOOM} from '@modules/floorEditor/utils/gridUtils';
import {clampPosition} from '@modules/floorEditor/utils/canvasGestures';

// ── Gesture constants ──
const DOUBLE_TAP_THRESHOLD = 300; // ms
const INERTIA_DECAY = 0.97;
const INERTIA_VELOCITY_THRESHOLD = 1.5;
const INERTIA_VELOCITY_FACTOR = 2;
const VELOCITY_SMOOTHING = 0.8;
const DOUBLE_TAP_ZOOM_IN_FACTOR = 1.8;

function FloorCanvas({
    eventId,
    floorMapId,
    showGrid = true,
    previewMode = false,
    tableClickable = false,
    backgroundColor,
    canvasViewportRef,
    gridStep,
    selectedTableId,
    visibleTableIds,
    onTableClick,
    onCanvasClick,
    onMouseMove,
    onFloorMapChange,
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
}: FloorCanvasProps): React.JSX.Element {
    useStrictMode(true);

    const localContainerRef = useRef<HTMLDivElement | null>(null);
    const [isTableDragging, setTableIsDragging] = useState(false);

    // ── Gesture refs (stable mutable state, no React re-renders) ──
    const gestureRef = useRef({
        isPanning: false,
        isPinching: false,
        lastTouchX: 0,
        lastTouchY: 0,
        initialPinchDistance: 0,
        lastTapTime: 0,
        lastTapX: 0,
        lastTapY: 0,
        velocityX: 0,
        velocityY: 0,
        inertiaFrame: null as number | null,
    });

    const panBounds = panBoundsConfig;

    // ── Cancel inertia animation ──
    const cancelInertia = useCallback(() => {
        const g = gestureRef.current;
        if (g.inertiaFrame !== null) {
            cancelAnimationFrame(g.inertiaFrame);
            g.inertiaFrame = null;
        }
    }, []);

    // ── Apply current transformRef to Konva stage ──
    const applyTransform = useCallback((t?: TransformState) => {
        const stage = stageRef.current;
        if (!stage) return;
        const tr = t ?? transformRef.current;
        stage.x(tr.x);
        stage.y(tr.y);
        stage.scaleX(tr.scale);
        stage.scaleY(tr.scale);
        stage.batchDraw();
    }, [stageRef, transformRef]);

    // ── Start momentum/inertia animation ──
    const startInertia = useCallback((vx: number, vy: number) => {
        cancelInertia();
        const g = gestureRef.current;

        function step() {
            vx *= INERTIA_DECAY;
            vy *= INERTIA_DECAY;
            const t = transformRef.current;

            let newT: TransformState = {x: t.x + vx, y: t.y + vy, scale: t.scale};

            if (panBounds && containerWidth > 0 && containerHeight > 0) {
                newT = clampPosition(
                    newT,
                    containerWidth,
                    containerHeight,
                    panBounds.roomWidth,
                    panBounds.roomHeight,
                    panBounds.padding
                );
            }

            transformRef.current = newT;
            applyTransform(newT);

            if (Math.abs(vx) > INERTIA_VELOCITY_THRESHOLD || Math.abs(vy) > INERTIA_VELOCITY_THRESHOLD) {
                g.inertiaFrame = requestAnimationFrame(step);
            } else {
                g.inertiaFrame = null;
                commitTransform();
            }
        }

        g.inertiaFrame = requestAnimationFrame(step);
    }, [cancelInertia, transformRef, applyTransform, commitTransform, panBounds, containerWidth, containerHeight]);

    // ── Touch event handlers ──
    const handleTouchStart = useCallback((e: TouchEvent) => {
        const stage = stageRef.current;
        if (!stage) return;

        if (e.touches.length === 2) {
            e.preventDefault();
            cancelInertia();
            const g = gestureRef.current;
            g.isPanning = false;
            g.isPinching = true;
            g.initialPinchDistance = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            return;
        }

        if (e.touches.length === 1) {
            const g = gestureRef.current;
            g.isPanning = true;
            g.isPinching = false;
            g.lastTouchX = e.touches[0].clientX;
            g.lastTouchY = e.touches[0].clientY;
            g.velocityX = 0;
            g.velocityY = 0;
            cancelInertia();

            // Double-tap detection (only when idle — not during an active pan)
            const now = Date.now();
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
                    const autoFitScale = Math.min(
                        containerWidth / roomWidth,
                        containerHeight / roomHeight
                    ) * 0.9;
                    const isZoomedIn = current.scale > autoFitScale * 1.3;

                    if (isZoomedIn) {
                        // Zoom out to auto-fit level
                        const targetScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, autoFitScale));
                        const canvasX = (touchX - current.x) / current.scale;
                        const canvasY = (touchY - current.y) / current.scale;
                        const targetX = touchX - canvasX * targetScale;
                        const targetY = touchY - canvasY * targetScale;
                        let clamped: TransformState = {x: targetX, y: targetY, scale: targetScale};
                        if (panBounds && containerWidth > 0 && containerHeight > 0) {
                            clamped = clampPosition(
                                clamped,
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
                    } else {
                        // Zoom in at tap point
                        const targetScale = Math.min(current.scale * DOUBLE_TAP_ZOOM_IN_FACTOR, MAX_ZOOM);
                        const canvasX = (touchX - current.x) / current.scale;
                        const canvasY = (touchY - current.y) / current.scale;
                        const targetX = touchX - canvasX * targetScale;
                        const targetY = touchY - canvasY * targetScale;
                        let clamped: TransformState = {x: targetX, y: targetY, scale: targetScale};
                        if (panBounds && containerWidth > 0 && containerHeight > 0) {
                            clamped = clampPosition(
                                clamped,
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
                    }
                    return;
                }
            }

            g.lastTapTime = now;
            g.lastTapX = touchX;
            g.lastTapY = touchY;
        }
    }, [stageRef, cancelInertia, transformRef, applyTransform, commitTransform, panBounds, containerWidth, containerHeight, roomWidth, roomHeight]);

    const handleTouchMove = useCallback((e: TouchEvent) => {
        const g = gestureRef.current;

        if (g.isPanning && e.touches.length === 1) {
            e.preventDefault();
            const currentX = e.touches[0].clientX;
            const currentY = e.touches[0].clientY;
            const deltaX = currentX - g.lastTouchX;
            const deltaY = currentY - g.lastTouchY;

            const t = transformRef.current;
            let newT: TransformState = {
                x: t.x + deltaX,
                y: t.y + deltaY,
                scale: t.scale,
            };

            if (panBounds && containerWidth > 0 && containerHeight > 0) {
                newT = clampPosition(
                    newT,
                    containerWidth,
                    containerHeight,
                    panBounds.roomWidth,
                    panBounds.roomHeight,
                    panBounds.padding
                );
            }

            transformRef.current = newT;
            applyTransform(newT);

            // Track velocity for inertia (weighted moving average)
            g.velocityX = g.velocityX * VELOCITY_SMOOTHING + deltaX * (1 - VELOCITY_SMOOTHING) * INERTIA_VELOCITY_FACTOR;
            g.velocityY = g.velocityY * VELOCITY_SMOOTHING + deltaY * (1 - VELOCITY_SMOOTHING) * INERTIA_VELOCITY_FACTOR;

            g.lastTouchX = currentX;
            g.lastTouchY = currentY;
        } else if (g.isPinching && e.touches.length === 2) {
            e.preventDefault();

            const currentDistance = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );

            if (g.initialPinchDistance > 0) {
                const ratio = currentDistance / g.initialPinchDistance;
                const current = transformRef.current;
                const newScale = current.scale * ratio;
                const clampedScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newScale));

                // Finger-anchored zoom: midpoint stays at same world position
                const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
                const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
                const worldX = (midX - current.x) / current.scale;
                const worldY = (midY - current.y) / current.scale;

                let newT: TransformState = {
                    x: midX - worldX * clampedScale,
                    y: midY - worldY * clampedScale,
                    scale: clampedScale,
                };

                if (panBounds && containerWidth > 0 && containerHeight > 0) {
                    newT = clampPosition(
                        newT,
                        containerWidth,
                        containerHeight,
                        panBounds.roomWidth,
                        panBounds.roomHeight,
                        panBounds.padding
                    );
                }

                transformRef.current = newT;
                applyTransform(newT);
            }

            g.initialPinchDistance = currentDistance;
        }
    }, [transformRef, applyTransform, panBounds, containerWidth, containerHeight]);

    const handleTouchEnd = useCallback((_e: TouchEvent) => {
        const g = gestureRef.current;

        if (g.isPanning) {
            // Check if pan ended with velocity -> start inertia
            const velMagnitude = Math.sqrt(g.velocityX * g.velocityX + g.velocityY * g.velocityY);
            if (velMagnitude > INERTIA_VELOCITY_THRESHOLD * 2) {
                startInertia(g.velocityX, g.velocityY);
            } else {
                commitTransform();
            }
        } else if (g.isPinching) {
            commitTransform();
        }

        g.isPanning = false;
        g.isPinching = false;
    }, [commitTransform, startInertia]);

    // ── Attach native touch DOM listeners to container ──
    useEffect(() => {
        const container = localContainerRef.current;
        if (!container) return;

        container.addEventListener('touchstart', handleTouchStart, {passive: false});
        container.addEventListener('touchmove', handleTouchMove, {passive: false});
        container.addEventListener('touchend', handleTouchEnd);

        return () => {
            container.removeEventListener('touchstart', handleTouchStart);
            container.removeEventListener('touchmove', handleTouchMove);
            container.removeEventListener('touchend', handleTouchEnd);
        };
    }, [handleTouchStart, handleTouchMove, handleTouchEnd]);

    // Cleanup inertia/animation on unmount
    useEffect(() => {
        return () => {
            cancelInertia();
        };
    }, [cancelInertia]);

    const handleTableDragStart = useCallback((_tableId: string) => {
        stageRef.current?.draggable(false);
        setTableIsDragging(true);
    }, [stageRef]);

    const handleTableDragEnd = useCallback((_tableId: string) => {
        stageRef.current?.draggable(true);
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

    // Stage mouse move handler for cursor position tracking
    const handleStageMouseMove = useCallback(() => {
        if (!stageRef.current || !onMouseMove) return;
        const pointer = stageRef.current.getPointerPosition();
        if (!pointer) return;

        const canvasX = (pointer.x - position.x) / scale;
        const canvasY = (pointer.y - position.y) / scale;
        onMouseMove({x: Math.round(canvasX), y: Math.round(canvasY)});
    }, [onMouseMove, position.x, position.y, scale, stageRef]);

    const cursorStyle = isDragging
        ? 'grabbing'
        : isTableDragging
            ? 'default'
            : 'grab';

    return (
        <Box
            ref={(node: HTMLDivElement | null) => {
                localContainerRef.current = node;
                canvasContainerRef(node);
            }}
            sx={{
                width: '100%',
                height: '100%',
                overflow: 'hidden',
                position: 'relative',
                minHeight: '100%',
                touchAction: 'none',
            }}
            data-event-id={eventId}
            data-testid='floor-canvas-container'
        >
            {containerWidth > 0 && containerHeight > 0 && (
                <Stage
                    ref={stageRef}
                    width={containerWidth}
                    height={containerHeight}
                    scaleX={scale}
                    scaleY={scale}
                    x={position.x}
                    y={position.y}
                    draggable={!isTableDragging}
                    onWheel={handleWheel}
                    onDragStart={handleDragStart}
                    onDragEnd={handleDragEnd}
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            onCanvasClick?.(e as unknown as {target: EventTarget; currentTarget: EventTarget});
                        }
                    }}
                    onTap={(e) => {
                        if (e.target === e.currentTarget) {
                            onCanvasClick?.(e as unknown as {target: EventTarget; currentTarget: EventTarget});
                        }
                    }}
                    onMouseMove={handleStageMouseMove}
                    style={{cursor: cursorStyle}}
                >
                    {/* Bottom layer: Grid + room background */}
                    <Layer>
                        <GridLayer
                            showGrid={showGrid}
                            previewMode={previewMode}
                            roomWidth={roomWidth}
                            roomHeight={roomHeight}
                            backgroundColor={backgroundColor ?? '#333333'}
                        />
                    </Layer>

                    {/* Top layer: Tables */}
                    {floorMapId && (
                        <TableLayer
                            floorMapId={floorMapId}
                            gridStep={gridStep}
                            selectedTableId={selectedTableId}
                            visibleTableIds={visibleTableIds}
                            tableClickable={tableClickable}
                            onTableClick={onTableClick}
                            onTableDragStart={handleTableDragStart}
                            onTableDragEnd={handleTableDragEnd}
                            onFloorMapChange={onFloorMapChange}
                            panBoundsConfig={panBoundsConfig}
                            previewMode={previewMode}
                        />
                    )}
                </Stage>
            )}
        </Box>
    );
}

export default FloorCanvas;
