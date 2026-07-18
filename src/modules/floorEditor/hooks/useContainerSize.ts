import React, {useState, useCallback, useEffect, useRef} from 'react';

import type {ContainerSize} from '@modules/floorEditor/types';

export function useContainerSize(): ContainerSize & {ref: React.RefCallback<HTMLDivElement>} {
    const [size, setSize] = useState<ContainerSize>({width: 0, height: 0});
    const observerRef = useRef<ResizeObserver | null>(null);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            observerRef.current?.disconnect();
        };
    }, []);

    const ref = useCallback((element: HTMLDivElement | null) => {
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
                    const {width, height} = entry.contentRect;

                    setSize((prev) => {
                        // Avoid unnecessary re-renders when size hasn't changed
                        if (prev.width === width && prev.height === height) return prev;

                        return {width, height};
                    });
                }
            });
            observer.observe(element);
            observerRef.current = observer;
        }
    }, []);

    return {width: size.width, height: size.height, ref};
}
