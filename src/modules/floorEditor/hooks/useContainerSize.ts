import React, {useEffect, useState} from 'react';

import type {ContainerSize} from '../types';

export function useContainerSize(ref: React.RefObject<HTMLElement | null>): ContainerSize {
    const [size, setSize] = useState<ContainerSize>({width: 0, height: 0});

    useEffect(() => {
        const element = ref.current;

        if (!element) {
            return;
        }

        const observer = new ResizeObserver((entries) => {
            const entry = entries[0];

            if (entry) {
                const {width, height} = entry.contentRect;

                setSize({width, height});
            }
        });

        observer.observe(element);

        return () => {
            observer.disconnect();
        };
    }, [ref]);

    return size;
}
