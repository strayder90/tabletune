import React, {useState, useCallback, useEffect, useRef} from 'react';

import type {ContainerSize} from '@modules/floorEditor/types';

// Lets the last animation frame reach the screen before the real size is read.
const SETTLE_MS = 40;

export interface MeasuredContainer extends ContainerSize {
    ref: React.RefCallback<HTMLDivElement>;
    /** True while `holdWidth` keeps the width steady. */
    held: boolean;
    /**
     * Call when an animation of `ms` starts that will change the width to `target`. The width jumps to the larger of the
     * two, stays there, and follows the element again when the animation is over.
     */
    holdWidth: (_target: number, _ms: number) => void;
}

export function useContainerSize(): MeasuredContainer {
    const [size, setSize] = useState<ContainerSize & {held: boolean}>({width: 0, height: 0, held: false});
    const observerRef = useRef<ResizeObserver | null>(null);
    const elementRef = useRef<HTMLDivElement | null>(null);
    const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            observerRef.current?.disconnect();

            if (holdTimer.current) clearTimeout(holdTimer.current);
        };
    }, []);

    const ref = useCallback((element: HTMLDivElement | null) => {
        elementRef.current = element;

        // Clean up old observer when element changes or unmounts
        if (observerRef.current) {
            observerRef.current.disconnect();
            observerRef.current = null;
        }

        // Set up new observer on the new element
        if (element) {
            const observer = new ResizeObserver((entries) => {
                const entry = entries[0];

                if (entry) {
                    // The canvas needs whole pixels.
                    const observed = Math.round(entry.contentRect.width);
                    const height = Math.round(entry.contentRect.height);

                    setSize((prev) => {
                        const width = prev.held ? prev.width : observed;

                        // Avoid unnecessary re-renders when size hasn't changed
                        if (prev.width === width && prev.height === height) return prev;

                        return {...prev, width, height};
                    });
                }
            });
            observer.observe(element);
            observerRef.current = observer;
        }
    }, []);

    const holdWidth = useCallback((target: number, ms: number) => {
        if (holdTimer.current) clearTimeout(holdTimer.current);
        setSize((prev) => ({...prev, held: true, width: Math.max(prev.width, Math.round(target))}));
        holdTimer.current = setTimeout(() => {
            holdTimer.current = null;
            const width = Math.round(elementRef.current?.getBoundingClientRect().width ?? 0);

            setSize((prev) => ({...prev, held: false, width: width || prev.width}));
        }, ms + SETTLE_MS);
    }, []);

    return {width: size.width, height: size.height, held: size.held, ref, holdWidth};
}
