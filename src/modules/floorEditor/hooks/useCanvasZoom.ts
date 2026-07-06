import React, {useState, useCallback, useLayoutEffect, useMemo, useRef} from 'react';
import type Konva from 'konva';

import type {
    CanvasPosition,
    CanvasState,
    ContainerSize,
    KonvaDragEvent,
    KonvaWheelEvent,
    PanBoundsConfig,
    TransformState as TransformStateType,
    UseCanvasZoomReturn,
} from '@modules/floorEditor/types';
import {
    MIN_ZOOM,
    MAX_ZOOM,
    ZOOM_FACTOR,
    clampPanBounds,
} from '@modules/floorEditor/utils/gridUtils';
import {
    clampPosition,
    computeCenterAnchoredZoom,
    computePointerAnchoredZoom,
} from '@modules/floorEditor/utils/canvasGestures';
import type {TransformState} from '@modules/floorEditor/utils/canvasGestures';

const INITIAL_STATE: CanvasState = {scale: 1, position: {x: 0, y: 0}};

const INITIAL_TRANSFORM: TransformState = {x: 0, y: 0, scale: 1};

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

    // ── Shared mutable transform ref — single source of truth during gestures ──
    const transformRef = useRef<TransformState>({...INITIAL_TRANSFORM});

    // Inertia/animation frame refs
    const inertiaFrameRef = useRef<number | null>(null);
    const animFrameRef = useRef<number | null>(null);

    // Track previous container size for recentering on layout changes
    const prevContainerSizeRef = useRef<{width: number; height: number} | null>(null);

    // ── Apply transform to Konva stage directly (bypasses React) ──
    const applyTransform = useCallback((t: TransformState) => {
        const stage = stageRef.current;
        if (!stage) return;

        stage.x(t.x);
        stage.y(t.y);
        stage.scaleX(t.scale);
        stage.scaleY(t.scale);
        stage.batchDraw();
    }, [stageRef]);

    // ── Sync transformRef to React state ──
    const commitTransform = useCallback(() => {
        const t = transformRef.current;
        setCanvasState({
            scale: t.scale,
            position: {x: t.x, y: t.y},
        });
    }, []);

    // ── Cancel all ongoing animations ──
    const cancelAnimations = useCallback(() => {
        if (inertiaFrameRef.current !== null) {
            cancelAnimationFrame(inertiaFrameRef.current);
            inertiaFrameRef.current = null;
        }
        if (animFrameRef.current !== null) {
            cancelAnimationFrame(animFrameRef.current);
            animFrameRef.current = null;
        }
    }, []);

    // ── Animated transform (ease-out quad) ──
    const doAnimateTo = useCallback((target: TransformState, duration = 200) => {
        cancelAnimations();
        const start = {...transformRef.current};
        const startTime = performance.now();

        function step(currentTime: number) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const ease = progress * (2 - progress); // ease-out quad

            const frame: TransformState = {
                x: start.x + (target.x - start.x) * ease,
                y: start.y + (target.y - start.y) * ease,
                scale: start.scale + (target.scale - start.scale) * ease,
            };

            transformRef.current = frame;
            applyTransform(frame);

            if (progress < 1) {
                animFrameRef.current = requestAnimationFrame(step);
            } else {
                transformRef.current = {...target};
                applyTransform(target);
                commitTransform();
                animFrameRef.current = null;
            }
        }

        animFrameRef.current = requestAnimationFrame(step);
    }, [cancelAnimations, applyTransform, commitTransform]);

    // ── Auto-fit room to viewport on initial load ──
    useLayoutEffect(() => {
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

            const cx = (containerSize.width - rw * clampedScale) / 2;
            const cy = (containerSize.height - rh * clampedScale) / 2;

            autoFitScaleRef.current = clampedScale;

            const newTransform: TransformState = {x: cx, y: cy, scale: clampedScale};
            transformRef.current = newTransform;
            setCanvasState({
                scale: clampedScale,
                position: {x: cx, y: cy},
            });

            applyTransform(newTransform);

            prevContainerSizeRef.current = containerSize;
        }
    }, [containerSize, roomWidth, roomHeight, panBoundsConfig, applyTransform]);

    // ── Compute adjusted position during render for container size changes ──
    const adjustedPosition: CanvasPosition = useMemo(() => {
        if (!containerSize || containerSize.width === 0 || containerSize.height === 0) {
            return canvasState.position;
        }

        if (!prevContainerSizeRef.current) {
            prevContainerSizeRef.current = containerSize;
            return canvasState.position;
        }

        const prev = prevContainerSizeRef.current;

        if (prev.width !== containerSize.width || prev.height !== containerSize.height) {
            if (isPreviewMode) {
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

            const dx = (containerSize.width - prev.width) / 2;
            const dy = (containerSize.height - prev.height) / 2;

            let adjustedX = canvasState.position.x + dx;
            let adjustedY = canvasState.position.y + dy;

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

            prevContainerSizeRef.current = containerSize;
            return {x: adjustedX, y: adjustedY};
        }

        return canvasState.position;
    }, [containerSize, canvasState.position, canvasState.scale, panBoundsConfig, isPreviewMode, roomWidth, roomHeight]);

    // ── Mouse wheel zoom (immediate, no animation) ──
    const handleWheel = useCallback(
        (e: KonvaWheelEvent): void => {
            e.evt.preventDefault();

            const stage = stageRef.current;
            if (!stage) return;

            const pointer = stage.getPointerPosition();
            if (!pointer) return;

            cancelAnimations();

            const prev = transformRef.current;
            const direction = e.evt.deltaY > 0 ? -1 : 1;
            const newScale =
                direction > 0
                    ? Math.min(prev.scale / ZOOM_FACTOR, MAX_ZOOM)
                    : Math.max(prev.scale * ZOOM_FACTOR, MIN_ZOOM);

            const newTransform = computePointerAnchoredZoom(
                prev,
                pointer.x,
                pointer.y,
                newScale,
                MIN_ZOOM,
                MAX_ZOOM
            );

            let clampedTransform = newTransform;
            if (panBoundsConfig && containerSize && containerSize.width > 0 && containerSize.height > 0) {
                clampedTransform = clampPosition(
                    newTransform,
                    containerSize.width,
                    containerSize.height,
                    panBoundsConfig.roomWidth,
                    panBoundsConfig.roomHeight,
                    panBoundsConfig.padding
                );
            }

            transformRef.current = clampedTransform;
            applyTransform(clampedTransform);
            commitTransform();
        },
        [stageRef, panBoundsConfig, containerSize, cancelAnimations, applyTransform, commitTransform]
    );

    // ── Mouse drag ──
    const handleDragEnd = useCallback((e: KonvaDragEvent): void => {
        if (e.target !== e.currentTarget) return;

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

            // Also sync transformRef
            transformRef.current.x = clampedPos.x;
            transformRef.current.y = clampedPos.y;

            return {...prev, position: clampedPos};
        });

        setIsDragging(false);
    }, [panBoundsConfig, containerSize]);

    const handleDragStart = useCallback((e: KonvaDragEvent): void => {
        if (e.target !== e.currentTarget) return;
        cancelAnimations();
        setIsDragging(true);
    }, [cancelAnimations]);

    // ── Programmatic zoom controls (animated) ──

    const zoomIn = useCallback(() => {
        const containerW = containerSize?.width ?? 0;
        const containerH = containerSize?.height ?? 0;

        const prev = transformRef.current;
        const newScale = Math.min(prev.scale / ZOOM_FACTOR, MAX_ZOOM);

        if (containerW === 0 || containerH === 0) {
            transformRef.current = {...prev, scale: newScale};
            applyTransform(transformRef.current);
            commitTransform();
            return;
        }

        const newTransform = computeCenterAnchoredZoom(
            prev,
            containerW,
            containerH,
            newScale,
            MIN_ZOOM,
            MAX_ZOOM
        );

        let clampedTransform: TransformState = newTransform;
        if (panBoundsConfig && containerW > 0 && containerH > 0) {
            clampedTransform = clampPosition(
                newTransform,
                containerW,
                containerH,
                panBoundsConfig.roomWidth,
                panBoundsConfig.roomHeight,
                panBoundsConfig.padding
            );
        }

        transformRef.current = clampedTransform;
        applyTransform(clampedTransform);
        commitTransform();
    }, [stageRef, panBoundsConfig, containerSize, applyTransform, commitTransform]);

    const zoomOut = useCallback(() => {
        const containerW = containerSize?.width ?? 0;
        const containerH = containerSize?.height ?? 0;

        const prev = transformRef.current;
        const newScale = Math.max(prev.scale * ZOOM_FACTOR, MIN_ZOOM);

        if (containerW === 0 || containerH === 0) {
            transformRef.current = {...prev, scale: newScale};
            applyTransform(transformRef.current);
            commitTransform();
            return;
        }

        const newTransform = computeCenterAnchoredZoom(
            prev,
            containerW,
            containerH,
            newScale,
            MIN_ZOOM,
            MAX_ZOOM
        );

        let clampedTransform: TransformState = newTransform;
        if (panBoundsConfig && containerW > 0 && containerH > 0) {
            clampedTransform = clampPosition(
                newTransform,
                containerW,
                containerH,
                panBoundsConfig.roomWidth,
                panBoundsConfig.roomHeight,
                panBoundsConfig.padding
            );
        }

        transformRef.current = clampedTransform;
        applyTransform(clampedTransform);
        commitTransform();
    }, [stageRef, panBoundsConfig, containerSize, applyTransform, commitTransform]);

    const fitToScreen = useCallback(() => {
        if (!containerSize || containerSize.width === 0 || containerSize.height === 0) return;

        const rw = roomWidth ?? panBoundsConfig?.roomWidth ?? 900;
        const rh = roomHeight ?? panBoundsConfig?.roomHeight ?? 1305;

        const newScale = Math.min(containerSize.width / rw, containerSize.height / rh) * 0.9;
        const clampedScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newScale));

        const cx = (containerSize.width - rw * clampedScale) / 2;
        const cy = (containerSize.height - rh * clampedScale) / 2;

        autoFitScaleRef.current = clampedScale;

        const target: TransformState = {x: cx, y: cy, scale: clampedScale};
        transformRef.current = target;
        applyTransform(target);
        commitTransform();
    }, [containerSize, roomWidth, roomHeight, panBoundsConfig, applyTransform, commitTransform]);

    const setZoom = useCallback(
        (newScale: number) => {
            const clampedNewScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newScale));
            const containerW = containerSize?.width ?? 0;
            const containerH = containerSize?.height ?? 0;

            const prev = transformRef.current;

            if (containerW === 0 || containerH === 0) {
                transformRef.current = {...prev, scale: clampedNewScale};
                applyTransform(transformRef.current);
                commitTransform();
                return;
            }

            const newTransform = computeCenterAnchoredZoom(
                prev,
                containerW,
                containerH,
                clampedNewScale,
                MIN_ZOOM,
                MAX_ZOOM
            );

            let clampedTransform: TransformState = newTransform;
            if (panBoundsConfig && containerW > 0 && containerH > 0) {
                clampedTransform = clampPosition(
                    newTransform,
                    containerW,
                    containerH,
                    panBoundsConfig.roomWidth,
                    panBoundsConfig.roomHeight,
                    panBoundsConfig.padding
                );
            }

            transformRef.current = clampedTransform;
            applyTransform(clampedTransform);
            commitTransform();
        },
        [stageRef, panBoundsConfig, containerSize, applyTransform, commitTransform]
    );

    const updatePanBy = useCallback((deltaX: number, deltaY: number) => {
        cancelAnimations();

        const prev = transformRef.current;
        const newPosition: CanvasPosition = {
            x: prev.x + deltaX,
            y: prev.y + deltaY,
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

            transformRef.current = {x: clamped.x, y: clamped.y, scale: prev.scale};
        } else {
            transformRef.current = {x: newPosition.x, y: newPosition.y, scale: prev.scale};
        }

        applyTransform(transformRef.current);
        commitTransform();
    }, [panBoundsConfig, containerSize, cancelAnimations, applyTransform, commitTransform]);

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
        transformRef: transformRef as React.MutableRefObject<TransformStateType>,
        commitTransform,
    };
}
