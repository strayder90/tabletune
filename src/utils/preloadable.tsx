import {useLayoutEffect, useState, type ComponentType, type ReactNode} from 'react';

/** Browsers only have a sentence of their own for this. The boundary needs something that stays the same. */
class CodeNotLoadedError extends Error {
    public readonly code: string = 'app/code-not-loaded';
}

/**
 * A component whose code is a file of its own. When that was fetched early, it appears at once, and otherwise after `loader`.
 *
 * It does without React's `lazy`, because after the loader of a `Suspense` React waits 300 ms before it shows what comes next,
 * even if everything is there after 20.
 */
export function preloadable<Props extends object>(load: () => Promise<{default: ComponentType<Props>}>, loader: ReactNode) {
    let Ready: ComponentType<Props> | undefined;

    async function preload() {
        Ready = (await load()).default;
    }

    function Preloadable(props: Props) {
        // Each mount keeps the component it started with, or it would lose its state when the code arrives again.
        const [Component, setComponent] = useState(() => Ready);
        const [failure, setFailure] = useState<{cause: unknown}>();

        // Before the loader is painted, so that no time is lost.
        useLayoutEffect(() => {
            if (!Component) preload().then(() => setComponent(() => Ready), (cause: unknown) => setFailure({cause}));
        }, [Component]);

        // Goes to the error boundary around the page, like any other crash.
        if (failure) throw new CodeNotLoadedError('The code of this page did not arrive.', failure);

        return Component ? <Component {...props} /> : loader;
    }

    Preloadable.preload = preload;

    return Preloadable;
}
