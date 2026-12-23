import React, {useState, useCallback, useEffect, useLayoutEffect, useRef} from 'react';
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
import {pauseHitDetection, resumeHitDetection} from '@modules/floorEditor/utils/hitDetection';

// The canvas itself follows every wheel step. React hears about it once the wheel has been still for this long.
const WHEEL_SETTLE_MS = 150;

const relativeTo = (fitScale: number, scale: number) => Math.round((scale / fitScale - 1) * 100);

const INITIAL_STATE: CanvasState = {scale: 1, position: {x: 0, y: 0}};

const INITIAL_TRANSFORM: TransformState = {x: 0, y: 0, scale: 1};

export function useCanvasZoom(
    stageRef: React.RefObject<Konva.Stage | null>,
    panBoundsConfig?: PanBoundsConfig,
    containerSize?: ContainerSize,
    roomWidth?: number,
    roomHeight?: number,
    isPreviewMode?: boolean,
    layoutKey?: string | number,
    /** Reports every zoom step at once, before `relativeZoom` follows. */
    onZoom?: (_relativeZoom: number) => void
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

        // One update. Setting the values one by one would reset the position of every object four times.
        stage.setAttrs({x: t.x, y: t.y, scaleX: t.scale, scaleY: t.scale});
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

    const wheelTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const settleWheel = useCallback(() => {
        if (wheelTimer.current === null) return;
        clearTimeout(wheelTimer.current);
        wheelTimer.current = null;
        resumeHitDetection(stageRef.current);
        commitTransform();
    }, [stageRef, commitTransform]);

    // A press must find the object under it and start from the right zoom, even in the middle of a wheel gesture.
    useEffect(() => {
        window.addEventListener('pointerdown', settleWheel, true);

        return () => {
            window.removeEventListener('pointerdown', settleWheel, true);

            if (wheelTimer.current !== null) clearTimeout(wheelTimer.current);
        };
    }, [settleWheel]);

    // Until then the props of the stage are behind, and a render for another reason would put them back.
    useLayoutEffect(() => {
        if (wheelTimer.current !== null) applyTransform(transformRef.current);
    });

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

    useLayoutEffect(() => {
        cancelAnimations();
    }, [isPreviewMode, cancelAnimations]);

    useLayoutEffect(() => {
        cancelAnimations();
        hasAutoFittedRef.current = false;
    }, [layoutKey, cancelAnimations]);

    // Fit once per level, keeping the user's zoom while editing that level.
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
    }, [containerSize, roomWidth, roomHeight, panBoundsConfig, applyTransform, layoutKey]);

    // Persist the new center in both React and the gesture ref. A render-only
    // adjustment disappears on the next render and makes the first wheel zoom jump.
    useLayoutEffect(() => {
        if (!containerSize || !containerSize.width || !containerSize.height) return;
        const prev = prevContainerSizeRef.current;
        prevContainerSizeRef.current = containerSize;

        if (!prev || (prev.width === containerSize.width && prev.height === containerSize.height)) return;
        const {width, height} = containerSize;
        const {x, y, scale} = transformRef.current;
        // Preserve the world point at the viewport center when a side panel opens or closes.
        // Clamping here would accumulate movement as the canvas grows and shrinks.
        const position = {
            x: x + (width - prev.width) / 2,
            y: y + (height - prev.height) / 2,
        };

        transformRef.current = {...position, scale};
        applyTransform(transformRef.current);
        commitTransform();
    }, [containerSize, applyTransform, commitTransform]);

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
            pauseHitDetection(stage);
            applyTransform(clampedTransform);
            onZoom?.(relativeTo(autoFitScaleRef.current, clampedTransform.scale));

            if (wheelTimer.current !== null) clearTimeout(wheelTimer.current);
            wheelTimer.current = setTimeout(settleWheel, WHEEL_SETTLE_MS);
        },
        [stageRef, panBoundsConfig, containerSize, cancelAnimations, applyTransform, settleWheel, onZoom]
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
        [panBoundsConfig, containerSize, applyTransform, commitTransform]
    );

    const zoomIn = useCallback(() => {
        setZoom(Math.min(transformRef.current.scale / ZOOM_FACTOR, MAX_ZOOM));
    }, [setZoom]);

    const zoomOut = useCallback(() => {
        setZoom(Math.max(transformRef.current.scale * ZOOM_FACTOR, MIN_ZOOM));
    }, [setZoom]);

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

    const relativeZoom = relativeTo(autoFitScaleRef.current, canvasState.scale);

    return {
        scale: canvasState.scale,
        position: canvasState.position,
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
