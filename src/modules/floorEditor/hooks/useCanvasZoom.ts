import React, {useState, useCallback, useLayoutEffect, useMemo, useRef} from 'react';
import type Konva from 'konva';

import type {
    CanvasPosition,
    CanvasState,
    ContainerSize,
    KonvaDragEvent,
    KonvaWheelEvent,
    PanBoundsConfig,
    UseCanvasZoomReturn,
} from '@modules/floorEditor/types';
import {MIN_ZOOM, MAX_ZOOM, ZOOM_FACTOR, clampPanBounds} from '@modules/floorEditor/utils/gridUtils';

const INITIAL_STATE: CanvasState = {scale: 1, position: {x: 0, y: 0}};

export function useCanvasZoom(
    stageRef: React.RefObject<Konva.Stage | null>,
    panBoundsConfig?: PanBoundsConfig,
    containerSize?: ContainerSize,
    roomWidth?: number,
    roomHeight?: number,
    isPreviewMode?: boolean
): UseCanvasZoomReturn {
    const [canvasState, setCanvasState] = useState<CanvasState>(INITIAL_STATE);
    const [isDragging, setIsDragging] = useState<boolean>(false);
    const hasAutoFittedRef = useRef(false);
    const autoFitScaleRef = useRef(1);

    // Track previous container size for recentering on layout changes (e.g., preview toggle)
    const prevContainerSizeRef = useRef<{width: number; height: number} | null>(null);

    // ═══════════════════════════════════════════════════
    // Auto-fit room to viewport on initial load
    // useLayoutEffect ensures centering happens before paint (no visible flash)
    // ═══════════════════════════════════════════════════
    useLayoutEffect(() => {
        // Only fire once: when container is measured and room dimensions are known
        if (
            containerSize &&
            containerSize.width > 0 &&
            containerSize.height > 0 &&
            roomWidth !== undefined &&
            roomWidth > 0 &&
            roomHeight !== undefined &&
            roomHeight > 0 &&
            !hasAutoFittedRef.current
        ) {
            hasAutoFittedRef.current = true;

            const rw = roomWidth ?? panBoundsConfig?.roomWidth ?? 900;
            const rh = roomHeight ?? panBoundsConfig?.roomHeight ?? 1305;

            const newScale = Math.min(containerSize.width / rw, containerSize.height / rh) * 0.9;
            const clampedScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newScale));

            // Center the room in the viewport
            const cx = (containerSize.width - rw * clampedScale) / 2;
            const cy = (containerSize.height - rh * clampedScale) / 2;

            autoFitScaleRef.current = clampedScale;

            setCanvasState({
                scale: clampedScale,
                position: {x: cx, y: cy},
            });

            // Initialize container size tracking after auto-fit
            prevContainerSizeRef.current = containerSize;
        }
    }, [containerSize, roomWidth, roomHeight, panBoundsConfig]);

    // Compute adjusted position during render, accounting for container size changes.
    // This ensures React commits with the correct position even when containerSize
    // hasn't been updated by ResizeObserver yet (e.g., preview toggle).
    const adjustedPosition: CanvasPosition = useMemo(() => {
        if (!containerSize || containerSize.width === 0 || containerSize.height === 0) {
            return canvasState.position;
        }

        // Initialize tracking on first run
        if (!prevContainerSizeRef.current) {
            prevContainerSizeRef.current = containerSize;

            return canvasState.position;
        }

        const prev = prevContainerSizeRef.current;

        // Detect container size change and adjust position
        if (prev.width !== containerSize.width || prev.height !== containerSize.height) {
            if (isPreviewMode) {
                // In preview mode, center the room directly instead of delta-adjusting.
                // This prevents stale canvasState.position from causing off-center position
                // when the container size changes (e.g., sidebars hidden).
                const rw = roomWidth ?? panBoundsConfig?.roomWidth ?? 900;
                const rh = roomHeight ?? panBoundsConfig?.roomHeight ?? 1305;
                let cx = (containerSize.width - rw * canvasState.scale) / 2;
                let cy = (containerSize.height - rh * canvasState.scale) / 2;

                if (panBoundsConfig && containerSize.width > 0 && containerSize.height > 0) {
                    const clamped = clampPanBounds({
                        position: {x: cx, y: cy},
                        scale: canvasState.scale,
                        containerWidth: containerSize.width,
                        containerHeight: containerSize.height,
                        roomWidth: panBoundsConfig.roomWidth,
                        roomHeight: panBoundsConfig.roomHeight,
                        padding: panBoundsConfig.padding,
                    });
                    cx = clamped.x;
                    cy = clamped.y;
                }

                prevContainerSizeRef.current = containerSize;

                return {x: cx, y: cy};
            }

            // Normal mode — preserve pan offset with delta adjustment
            const dx = (containerSize.width - prev.width) / 2;
            const dy = (containerSize.height - prev.height) / 2;

            // Compute adjusted position
            let adjustedX = canvasState.position.x + dx;
            let adjustedY = canvasState.position.y + dy;

            // Clamp to pan bounds if configured
            if (panBoundsConfig && containerSize.width > 0 && containerSize.height > 0) {
                const clamped = clampPanBounds({
                    position: {x: adjustedX, y: adjustedY},
                    scale: canvasState.scale,
                    containerWidth: containerSize.width,
                    containerHeight: containerSize.height,
                    roomWidth: panBoundsConfig.roomWidth,
                    roomHeight: panBoundsConfig.roomHeight,
                    padding: panBoundsConfig.padding,
                });
                adjustedX = clamped.x;
                adjustedY = clamped.y;
            }

            // Update prevContainerSizeRef for next render
            prevContainerSizeRef.current = containerSize;

            return {x: adjustedX, y: adjustedY};
        }

        // Container size unchanged — use canvasState.position as-is
        return canvasState.position;
    }, [containerSize, canvasState.position, canvasState.scale, panBoundsConfig, isPreviewMode, roomWidth, roomHeight]);

    const handleWheel = useCallback(
        (e: KonvaWheelEvent): void => {
            e.evt.preventDefault();

            const stage = stageRef.current;

            if (!stage) {
                return;
            }

            const pointer = stage.getPointerPosition();

            if (!pointer) {
                return;
            }

            setCanvasState((prev) => {
                const mousePointTo = {
                    x: (pointer.x - prev.position.x) / prev.scale,
                    y: (pointer.y - prev.position.y) / prev.scale,
                };
                const direction = e.evt.deltaY > 0 ? -1 : 1;
                const newScale =
                    direction > 0
                        ? Math.min(prev.scale / ZOOM_FACTOR, MAX_ZOOM)
                        : Math.max(prev.scale * ZOOM_FACTOR, MIN_ZOOM);
                const newPosition: CanvasPosition = {
                    x: pointer.x - mousePointTo.x * newScale,
                    y: pointer.y - mousePointTo.y * newScale,
                };

                let clampedPos = newPosition;

                if (panBoundsConfig && containerSize && containerSize.width > 0 && containerSize.height > 0) {
                    clampedPos = clampPanBounds({
                        position: newPosition,
                        scale: newScale,
                        containerWidth: containerSize.width,
                        containerHeight: containerSize.height,
                        roomWidth: panBoundsConfig.roomWidth,
                        roomHeight: panBoundsConfig.roomHeight,
                        padding: panBoundsConfig.padding,
                    });
                }

                return {scale: newScale, position: clampedPos};
            });
        },
        [stageRef, panBoundsConfig, containerSize]
    );

    const handleDragEnd = useCallback((e: KonvaDragEvent): void => {
        // Ignore bubbled drag events from child shapes (e.g. table drags)
        if (e.target !== e.currentTarget) {
            return;
        }

        const rawPos: CanvasPosition = {
            x: e.target.x(),
            y: e.target.y(),
        };

        setCanvasState((prev) => {
            let clampedPos = rawPos;

            if (panBoundsConfig && containerSize && containerSize.width > 0 && containerSize.height > 0) {
                clampedPos = clampPanBounds({
                    position: rawPos,
                    scale: prev.scale,
                    containerWidth: containerSize.width,
                    containerHeight: containerSize.height,
                    roomWidth: panBoundsConfig.roomWidth,
                    roomHeight: panBoundsConfig.roomHeight,
                    padding: panBoundsConfig.padding,
                });
            }

            return {...prev, position: clampedPos};
        });

        setIsDragging(false);
    }, [panBoundsConfig, containerSize]);

    const handleDragStart = useCallback((e: KonvaDragEvent): void => {
        // Ignore bubbled drag events from child shapes (e.g. table drags)
        if (e.target !== e.currentTarget) {
            return;
        }
        setIsDragging(true);
    }, []);

    // ── Programmatic zoom controls ──

    const zoomIn = useCallback(() => {
        setCanvasState((prev) => {
            const newScale = Math.min(prev.scale / ZOOM_FACTOR, MAX_ZOOM);
            const stage = stageRef.current;
            const containerW = containerSize?.width ?? 0;
            const containerH = containerSize?.height ?? 0;

            if (!stage || containerW === 0 || containerH === 0) {
                return {scale: newScale, position: prev.position};
            }

            // Anchor zoom at center of container
            const centerX = containerW / 2;
            const centerY = containerH / 2;
            const mousePointTo = {
                x: (centerX - prev.position.x) / prev.scale,
                y: (centerY - prev.position.y) / prev.scale,
            };
            const newPosition: CanvasPosition = {
                x: centerX - mousePointTo.x * newScale,
                y: centerY - mousePointTo.y * newScale,
            };

            let clampedPos = newPosition;

            if (panBoundsConfig && containerW > 0 && containerH > 0) {
                clampedPos = clampPanBounds({
                    position: newPosition,
                    scale: newScale,
                    containerWidth: containerW,
                    containerHeight: containerH,
                    roomWidth: panBoundsConfig.roomWidth,
                    roomHeight: panBoundsConfig.roomHeight,
                    padding: panBoundsConfig.padding,
                });
            }

            return {scale: newScale, position: clampedPos};
        });
    }, [stageRef, panBoundsConfig, containerSize]);

    const zoomOut = useCallback(() => {
        setCanvasState((prev) => {
            const newScale = Math.max(prev.scale * ZOOM_FACTOR, MIN_ZOOM);
            const stage = stageRef.current;
            const containerW = containerSize?.width ?? 0;
            const containerH = containerSize?.height ?? 0;

            if (!stage || containerW === 0 || containerH === 0) {
                return {scale: newScale, position: prev.position};
            }

            // Anchor zoom at center of container
            const centerX = containerW / 2;
            const centerY = containerH / 2;
            const mousePointTo = {
                x: (centerX - prev.position.x) / prev.scale,
                y: (centerY - prev.position.y) / prev.scale,
            };
            const newPosition: CanvasPosition = {
                x: centerX - mousePointTo.x * newScale,
                y: centerY - mousePointTo.y * newScale,
            };

            let clampedPos = newPosition;

            if (panBoundsConfig && containerW > 0 && containerH > 0) {
                clampedPos = clampPanBounds({
                    position: newPosition,
                    scale: newScale,
                    containerWidth: containerW,
                    containerHeight: containerH,
                    roomWidth: panBoundsConfig.roomWidth,
                    roomHeight: panBoundsConfig.roomHeight,
                    padding: panBoundsConfig.padding,
                });
            }

            return {scale: newScale, position: clampedPos};
        });
    }, [stageRef, panBoundsConfig, containerSize]);

    const fitToScreen = useCallback(() => {
        if (!containerSize || containerSize.width === 0 || containerSize.height === 0) {
            return;
        }

        const rw = roomWidth ?? panBoundsConfig?.roomWidth ?? 900;
        const rh = roomHeight ?? panBoundsConfig?.roomHeight ?? 1305;

        const newScale = Math.min(containerSize.width / rw, containerSize.height / rh) * 0.9;
        const clampedScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newScale));

        // Center the room
        const cx = (containerSize.width - rw * clampedScale) / 2;
        const cy = (containerSize.height - rh * clampedScale) / 2;

        autoFitScaleRef.current = clampedScale;

        setCanvasState({
            scale: clampedScale,
            position: {x: cx, y: cy},
        });
    }, [containerSize, roomWidth, roomHeight, panBoundsConfig]);

    const setZoom = useCallback(
        (newScale: number) => {
            const clampedNewScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newScale));
            const stage = stageRef.current;
            const containerW = containerSize?.width ?? 0;
            const containerH = containerSize?.height ?? 0;

            if (!stage || containerW === 0 || containerH === 0) {
                setCanvasState((prev) => ({...prev, scale: clampedNewScale}));

                return;
            }

            setCanvasState((prev) => {
                const centerX = containerW / 2;
                const centerY = containerH / 2;
                const mousePointTo = {
                    x: (centerX - prev.position.x) / prev.scale,
                    y: (centerY - prev.position.y) / prev.scale,
                };
                const newPosition: CanvasPosition = {
                    x: centerX - mousePointTo.x * clampedNewScale,
                    y: centerY - mousePointTo.y * clampedNewScale,
                };

                let clampedPos = newPosition;

                if (panBoundsConfig && containerW > 0 && containerH > 0) {
                    clampedPos = clampPanBounds({
                        position: newPosition,
                        scale: clampedNewScale,
                        containerWidth: containerW,
                        containerHeight: containerH,
                        roomWidth: panBoundsConfig.roomWidth,
                        roomHeight: panBoundsConfig.roomHeight,
                        padding: panBoundsConfig.padding,
                    });
                }

                return {scale: clampedNewScale, position: clampedPos};
            });
        },
        [stageRef, panBoundsConfig, containerSize]
    );

    const updatePanBy = useCallback((deltaX: number, deltaY: number) => {
        setCanvasState((prev) => {
            const newPosition: CanvasPosition = {
                x: prev.position.x + deltaX,
                y: prev.position.y + deltaY,
            };

            if (panBoundsConfig && containerSize && containerSize.width > 0 && containerSize.height > 0) {
                const clamped = clampPanBounds({
                    position: newPosition,
                    scale: prev.scale,
                    containerWidth: containerSize.width,
                    containerHeight: containerSize.height,
                    roomWidth: panBoundsConfig.roomWidth,
                    roomHeight: panBoundsConfig.roomHeight,
                    padding: panBoundsConfig.padding,
                });

                return {scale: prev.scale, position: clamped};
            }

            return {scale: prev.scale, position: newPosition};
        });
    }, [panBoundsConfig, containerSize]);

    const relativeZoom = Math.round(((canvasState.scale / autoFitScaleRef.current) - 1) * 100);

    return {
        scale: canvasState.scale,
        position: adjustedPosition,
        handleWheel,
        handleDragEnd,
        handleDragStart,
        isDragging,
        zoomIn,
        zoomOut,
        fitToScreen,
        setZoom,
        relativeZoom,
        updatePanBy,
    };
}
