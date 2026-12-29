import {startTransition, useEffect, useState} from 'react';

/** Fills the first screen, also on a tablet. */
const FIRST_ROWS = 15;
const NEXT_ROWS = 20;

/**
 * The part of a long list that is drawn so far: the first screen at once, the rest in small portions right after it.
 * Drawing hundreds of rows in one go keeps a phone from showing any of them and from answering a tap meanwhile.
 * `listId` names the list; another one starts from the top again.
 */
export function useGrowingList<T>(items: T[], listId: string): T[] {
    const [drawn, setDrawn] = useState({listId, count: FIRST_ROWS});
    const count = drawn.listId === listId ? drawn.count : FIRST_ROWS;
    const isComplete = count >= items.length;

    useEffect(() => {
        if (isComplete) return;

        // A tap goes first: React puts a portion aside for it.
        startTransition(() => setDrawn({listId, count: count + NEXT_ROWS}));
    }, [isComplete, listId, count]);

    return isComplete ? items : items.slice(0, count);
}
