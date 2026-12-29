import {useLayoutEffect, useState} from 'react';
import {keyframes} from '@mui/material/styles';

/** A wait shorter than this is over before anybody notices it, so a loader would only flicker. */
const DELAY_MS = 250;

/** How soon after one loader the next one still counts as the same wait. */
const SAME_WAIT_MS = 100;

/** One turn of MUI's circle. */
const TURN_MS = 1400;

const appear = keyframes({from: {opacity: 0}});

interface Loader {
    startedAt: number;
    isTakingOver: boolean;
}

/** Usually one. React draws the next loader before it removes the last, so for a moment there are two. */
const onScreen = new Set<Loader>();

/** When the last loader left the screen. Until the first one has, the loader in `index.html` counts as there. */
let lastSeenAt = Infinity;

const isVisible = ({startedAt, isTakingOver}: Loader, now: number) => isTakingOver || now - startedAt > DELAY_MS;

/**
 * Makes the loaders of the app look like a single one. It appears only when a wait gets long. When one part of the app hands
 * over to the next, the new loader stands there at once and turns on from where the last one was.
 */
export function useLoaderEntrance() {
    const [loader] = useState<Loader>(() => {
        const now = performance.now();

        return {startedAt: now, isTakingOver: now - lastSeenAt < SAME_WAIT_MS || [...onScreen].some((other) => isVisible(other, now))};
    });

    useLayoutEffect(() => {
        onScreen.add(loader);

        return () => {
            const now = performance.now();

            onScreen.delete(loader);

            if (isVisible(loader, now)) lastSeenAt = now;
        };
    }, [loader]);

    return {
        ...(!loader.isTakingOver && {animation: `${appear} 150ms ease-out ${DELAY_MS}ms backwards`}),
        '& .MuiCircularProgress-root, & .MuiCircularProgress-circle': {animationDelay: `-${Math.round(loader.startedAt % TURN_MS)}ms`},
    };
}
