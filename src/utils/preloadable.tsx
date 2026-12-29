import {lazy, useState, type ComponentType} from 'react';

/** Like `lazy`, for a component whose code may be fetched before it is shown. What is ready by then appears without a loader. */
export function preloadable<Props extends object>(load: () => Promise<{default: ComponentType<Props>}>) {
    const LazyComponent = lazy(load);
    let Ready: ComponentType<Props> | undefined;

    function Preloadable(props: Props) {
        // Each mount keeps the component it started with, or it would lose its state when the code arrives.
        const [Component] = useState<ComponentType<Props>>(() => Ready ?? LazyComponent);

        return <Component {...props} />;
    }

    Preloadable.preload = async () => {
        Ready = (await load()).default;
    };

    return Preloadable;
}
