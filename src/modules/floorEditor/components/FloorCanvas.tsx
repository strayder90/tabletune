import React, {useEffect, useState, useCallback, useLayoutEffect, useRef} from 'react';
import {Stage, Layer, useStrictMode} from 'react-konva';
import {Box} from '@mui/material';

import GridLayer from '@modules/floorEditor/components/GridLayer';
import TableLayer from '@modules/floorEditor/components/TableLayer';
import type {FloorCanvasProps} from '@modules/floorEditor/types';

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
    updatePanBy,
    onDoubleTap,
    zoomIn,
    setZoom,
}: FloorCanvasProps): React.JSX.Element {
    useStrictMode(true);

    // Local container ref for reading actual dimensions synchronously in useLayoutEffect
    const localContainerRef = useRef<HTMLDivElement | null>(null);

    const [isTableDragging, setTableIsDragging] = useState(false);

    // ── Right-click drag state (for cursor feedback) ──
    const [isRightDragging, setIsRightDragging] = useState(false);

    // ── Gesture state refs (stable mutable object, avoids re-attaching listeners) ──
    const gestureRefs = useRef({
        isTouchPanning: false,
        isPinching: false,
        lastTouchPos: {x: 0, y: 0},
        initialPinchDistance: 0,
        lastTapTime: 0,
        isRightDragging: false,
        lastMousePos: {x: 0, y: 0},
    }).current;

    // ── Callback refs (keep latest callback versions for stable DOM listeners) ──
    const updatePanByRef = useRef(updatePanBy);
    useEffect(() => { updatePanByRef.current = updatePanBy; }, [updatePanBy]);

    const onDoubleTapRef = useRef(onDoubleTap);
    useEffect(() => { onDoubleTapRef.current = onDoubleTap; }, [onDoubleTap]);

    const zoomInRef = useRef(zoomIn);
    useEffect(() => { zoomInRef.current = zoomIn; }, [zoomIn]);

    const setZoomRef = useRef(setZoom);
    useEffect(() => { setZoomRef.current = setZoom; }, [setZoom]);

    const scaleRef = useRef(scale);
    useEffect(() => { scaleRef.current = scale; }, [scale]);

    // ── Touch event handlers ──
    const handleTouchStart = useCallback((e: TouchEvent) => {
        if (e.touches.length === 2) {
            e.preventDefault();
        }

        if (e.touches.length === 1) {
            gestureRefs.isTouchPanning = true;
            gestureRefs.isPinching = false;
            gestureRefs.lastTouchPos = {
                x: e.touches[0].clientX,
                y: e.touches[0].clientY,
            };

            // Double-tap detection
            const now = Date.now();

            if (now - gestureRefs.lastTapTime < 300 && gestureRefs.lastTapTime > 0) {
                const touchX = e.touches[0].clientX;
                const touchY = e.touches[0].clientY;
                const target = document.elementFromPoint(touchX, touchY);
                const stageContent = stageRef.current?.content;

                if (target && stageContent && (target === stageContent || stageContent.contains(target))) {
                    onDoubleTapRef.current?.({
                        target: stageContent as EventTarget,
                        currentTarget: stageContent as EventTarget,
                    });
                    zoomInRef.current?.();
                }
                gestureRefs.lastTapTime = 0;
            }
        } else if (e.touches.length === 2) {
            gestureRefs.isTouchPanning = false;
            gestureRefs.isPinching = true;
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            gestureRefs.initialPinchDistance = Math.sqrt(dx * dx + dy * dy);
        }
    }, [stageRef, gestureRefs]);

    const handleTouchMove = useCallback((e: TouchEvent) => {
        if (gestureRefs.isTouchPanning && e.touches.length === 1) {
            e.preventDefault();

            const currentX = e.touches[0].clientX;
            const currentY = e.touches[0].clientY;
            const deltaX = currentX - gestureRefs.lastTouchPos.x;
            const deltaY = currentY - gestureRefs.lastTouchPos.y;

            updatePanByRef.current?.(deltaX, deltaY);

            gestureRefs.lastTouchPos = {x: currentX, y: currentY};
        } else if (gestureRefs.isPinching && e.touches.length === 2) {
            e.preventDefault();

            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            const currentDistance = Math.sqrt(dx * dx + dy * dy);

            if (gestureRefs.initialPinchDistance > 0) {
                const ratio = currentDistance / gestureRefs.initialPinchDistance;
                const newScale = scaleRef.current * ratio;
                const clampedScale = Math.max(0.1, Math.min(2, newScale));
                setZoomRef.current?.(clampedScale);
            }

            gestureRefs.initialPinchDistance = currentDistance;
        }
    }, [gestureRefs]);

    const handleTouchEnd = useCallback((_e: TouchEvent) => {
        if (gestureRefs.isTouchPanning) {
            gestureRefs.lastTapTime = Date.now();
        }
        gestureRefs.isTouchPanning = false;
        gestureRefs.isPinching = false;
    }, [gestureRefs]);

    // ── Right-click drag handlers ──
    const handleMouseDown = useCallback((e: MouseEvent) => {
        if (e.button === 2) {
            e.preventDefault();
            gestureRefs.isRightDragging = true;
            gestureRefs.lastMousePos = {x: e.clientX, y: e.clientY};
            setIsRightDragging(true);
        }
    }, [gestureRefs]);

    const handleMouseMove = useCallback((e: MouseEvent) => {
        if (gestureRefs.isRightDragging) {
            const deltaX = e.clientX - gestureRefs.lastMousePos.x;
            const deltaY = e.clientY - gestureRefs.lastMousePos.y;

            updatePanByRef.current?.(deltaX, deltaY);

            gestureRefs.lastMousePos = {x: e.clientX, y: e.clientY};
        }
    }, [gestureRefs]);

    const handleMouseUp = useCallback((_e: MouseEvent) => {
        if (gestureRefs.isRightDragging) {
            gestureRefs.isRightDragging = false;
            setIsRightDragging(false);
        }
    }, [gestureRefs]);

    const handleContextMenu = useCallback((e: MouseEvent) => {
        e.preventDefault();
    }, []);

    // ── Attach native DOM listeners to container ──
    useEffect(() => {
        const container = localContainerRef.current;

        if (!container) return;

        container.addEventListener('touchstart', handleTouchStart, {passive: false});
        container.addEventListener('touchmove', handleTouchMove, {passive: false});
        container.addEventListener('touchend', handleTouchEnd);

        container.addEventListener('mousedown', handleMouseDown);
        container.addEventListener('mousemove', handleMouseMove);
        container.addEventListener('contextmenu', handleContextMenu);

        window.addEventListener('mouseup', handleMouseUp);

        return () => {
            container.removeEventListener('touchstart', handleTouchStart);
            container.removeEventListener('touchmove', handleTouchMove);
            container.removeEventListener('touchend', handleTouchEnd);

            container.removeEventListener('mousedown', handleMouseDown);
            container.removeEventListener('mousemove', handleMouseMove);
            container.removeEventListener('contextmenu', handleContextMenu);

            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [handleContextMenu, handleMouseDown, handleMouseMove, handleMouseUp, handleTouchEnd, handleTouchMove, handleTouchStart]);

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
    // (e.g., preview toggle causes layout change before ResizeObserver fires).
    // Position centering is handled by the useMemo in useCanvasZoom — the ResizeObserver
    // triggers a re-render with the correct centered position before paint.
    useLayoutEffect(() => {
        const stage = stageRef.current;
        const containerEl = localContainerRef.current;

        if (!stage || !containerEl) return;

        // Reading offsetWidth/offsetHeight forces a synchronous layout (reflow).
        // This gives us the actual container dimensions AFTER layout has been recalculated
        // (e.g., sidebars removed in preview) but BEFORE the browser paints.
        const actualWidth = containerEl.offsetWidth;
        const actualHeight = containerEl.offsetHeight;
        const roundedW = Math.round(actualWidth);
        const roundedH = Math.round(actualHeight);

        // Check if the Stage's React props are stale (don't match actual container size)
        if (roundedW !== containerWidth || roundedH !== containerHeight) {
            // Correct Konva Stage dimensions directly via ref (bypasses React prop cycle)
            stage.width(roundedW);
            stage.height(roundedH);
            // Position is NOT corrected here — useCanvasZoom's useMemo handles
            // centering when the ResizeObserver triggers a re-render before paint.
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

    const cursorStyle = isDragging || isRightDragging
        ? 'grabbing'
        : isTableDragging
            ? 'default'
            : previewMode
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
                    draggable={!isTableDragging && !previewMode}
                    onWheel={handleWheel}
                    onDragStart={handleDragStart}
                    onDragEnd={handleDragEnd}
                    onClick={(e) => { onCanvasClick?.(e as unknown as {target: EventTarget; currentTarget: EventTarget}); }}
                    onTap={(e) => { onCanvasClick?.(e as unknown as {target: EventTarget; currentTarget: EventTarget}); }}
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

                    {/* Top layer: Tables (render above grid) — TableLayer provides its own <Layer> */}
                    {floorMapId && (
                        <TableLayer
                            floorMapId={floorMapId}
                            gridStep={gridStep}
                            selectedTableId={selectedTableId}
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
