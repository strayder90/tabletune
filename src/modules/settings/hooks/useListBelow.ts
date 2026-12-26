import {useCallback, useEffect, useRef, useState} from 'react';
import type {RefObject, SyntheticEvent} from 'react';
import {useMediaQuery, useTheme} from '@mui/material';

import {MOBILE_NAV_HEIGHT} from '@utils/layout/constants';
import {scrollableMenuPaper} from '@utils/mui/thinScrollbar';

/** Space in px above and below an open list. */
export const LIST_GAP = 8;

/** With less room than this below it, a field moves up before its list opens. */
const COMFORTABLE_LIST_HEIGHT = 240;

interface ListBelow {
    /** Goes on the element that holds the label and the input. */
    fieldRef: RefObject<HTMLDivElement | null>;
    /** Largest height in px at which the list is fully visible. */
    listHeight: number;
    /** Controls the list: it opens when the press has ended, not when it starts. */
    open: boolean;
    onOpen: (event: SyntheticEvent) => void;
    onClose: () => void;
}

/**
 * Keeps a list that opens below its field in view. The bottom bar is drawn over menus and the on-screen keyboard over
 * everything, so the list ends above whichever is higher, and a field with too little room below it moves up.
 */
export function useListBelow(): ListBelow {
    const hasBottomNav = useMediaQuery(useTheme().breakpoints.down('sm'));
    const fieldRef = useRef<HTMLDivElement>(null);
    const [isOpen, setIsOpen] = useState(false);
    const [listHeight, setListHeight] = useState<number>(scrollableMenuPaper.maxHeight);

    const fitList = useCallback((): void => {
        const field = fieldRef.current;

        if (!field) {
            return;
        }

        const roomBelow = (): number => {
            const {visualViewport, innerHeight} = window;
            // On an enlarged page the visible part is smaller, but the keyboard is where it was.
            const keyboardTop = visualViewport ? visualViewport.offsetTop + visualViewport.height * visualViewport.scale : innerHeight;
            const navTop = innerHeight - (hasBottomNav ? MOBILE_NAV_HEIGHT : 0);

            return Math.min(keyboardTop, navTop) - field.getBoundingClientRect().bottom - 2 * LIST_GAP;
        };
        const moveUp = (): void => field.scrollIntoView({block: 'start', behavior: 'instant'});

        field.style.marginBottom = '';

        if (roomBelow() < COMFORTABLE_LIST_HEIGHT) {
            moveUp();
        }

        const missing = COMFORTABLE_LIST_HEIGHT - roomBelow();

        if (missing > 0) {
            // The page is too short to scroll further. The list covers this extra space, which must exist before scrolling.
            field.style.marginBottom = `${missing}px`;
            moveUp();
        }

        setListHeight(Math.min(scrollableMenuPaper.maxHeight, roomBelow()));
    }, [hasBottomNav]);

    // The keyboard slides in after the list has opened.
    useEffect(() => {
        const {visualViewport} = window;

        if (!isOpen || !visualViewport) {
            return;
        }

        visualViewport.addEventListener('resize', fitList);

        return () => visualViewport.removeEventListener('resize', fitList);
    }, [isOpen, fitList]);

    const showList = (): void => {
        fitList();
        setIsOpen(true);
    };

    const onOpen = ({type}: SyntheticEvent): void => {
        if (type !== 'mousedown') {
            showList();

            return;
        }

        // Moving the field during a press puts the list under the pointer, and releasing it then picks an option.
        window.addEventListener('mouseup', () => setTimeout(showList), {once: true});
    };

    const onClose = (): void => {
        if (fieldRef.current) {
            fieldRef.current.style.marginBottom = '';
        }

        setIsOpen(false);
    };

    return {fieldRef, listHeight, open: isOpen, onOpen, onClose};
}
