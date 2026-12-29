import {createContext, useContext, useLayoutEffect} from 'react';

/** Hides or shows the bar at the bottom of a phone. `DashboardLayout` draws it, below whatever page is open. */
export const HideBottomBarContext = createContext<(isHidden: boolean) => void>(() => undefined);

/** For a page that needs the place of the bar for a while. The bar is back as soon as the page closes. */
export function useHiddenBottomBar(isHidden: boolean): void {
    const hide = useContext(HideBottomBarContext);

    useLayoutEffect(() => {
        hide(isHidden);

        return () => hide(false);
    }, [hide, isHidden]);
}
