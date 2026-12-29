import {useEffect, useState} from 'react';
import {useLocation} from 'react-router-dom';

/** Distance in px before the bar reacts, so that an unsteady finger does not make it flicker. */
const SCROLL_THRESHOLD = 16;

/** Whether the bottom bar is squeezed: while the user moves down a page, until they move back up, reach the top or open another page. */
export function useCompactMobileNav(isMenuOpen: boolean): boolean {
    const [isCompact, setIsCompact] = useState(false);
    const {pathname} = useLocation();

    useEffect(() => {
        if (isMenuOpen) return;

        let activePanel: HTMLElement | undefined;
        // Where the current direction began: the lowest point while squeezed, the highest while expanded.
        let anchor = 0;
        let squeezed = false;

        function onScroll({target}: Event) {
            const panel = target === document ? document.scrollingElement : target;

            if (!(panel instanceof HTMLElement) || panel.closest('.MuiModal-root, [role="dialog"], textarea')) return;
            const limit = panel.scrollHeight - panel.clientHeight;
            // iOS reports positions beyond both ends while a page bounces.
            const top = Math.max(0, Math.min(limit, panel.scrollTop));

            if (panel !== activePanel) {
                if (limit <= 0) return; // It only scrolls sideways.
                activePanel = panel;
                anchor = top;
            }
            anchor = squeezed ? Math.max(anchor, top) : Math.min(anchor, top);

            // At the top the bar always expands, also when the content became too short to scroll.
            if (top > 0 && Math.abs(top - anchor) < SCROLL_THRESHOLD) return;
            const next = top > anchor;

            if (next === squeezed) return;
            anchor = top;
            squeezed = next;
            setIsCompact(next);
        }

        // Pages scroll in panels of their own, and scroll events don't bubble, so they are caught on the way down.
        document.addEventListener('scroll', onScroll, {capture: true, passive: true});

        return () => {
            document.removeEventListener('scroll', onScroll, true);
            setIsCompact(false);
        };
    }, [isMenuOpen, pathname]);

    return isCompact;
}
