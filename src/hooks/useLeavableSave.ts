import {useEffect, useRef, useState} from 'react';
import type {RefObject} from 'react';

/** A save that takes longer than this is most likely waiting for the connection. */
export const SLOW_SAVE_MS = 5_000;

export const SLOW_SAVE_NOTICE = 'Still waiting for the connection. Keep this open to save the reservation. If you leave now, it may not be saved.';

interface LeavableSave {
    /** The save has waited long enough that the form may be left. */
    canLeave: boolean;
    /** Set when the form is left. The save checks it before it writes the reservation and before it reports back. */
    hasLeft: RefObject<boolean>;
}

/**
 * Firestore keeps a write until the connection is back, however long that takes. Without a way out, the form that
 * started it would block the screen until then.
 */
export function useLeavableSave(isSaving: boolean): LeavableSave {
    const [isSlow, setIsSlow] = useState(false);
    const hasLeft = useRef(false);

    useEffect(() => {
        if (!isSaving) return;

        const timer = setTimeout(() => setIsSlow(true), SLOW_SAVE_MS);

        return () => {
            clearTimeout(timer);
            setIsSlow(false);
        };
    }, [isSaving]);

    return {canLeave: isSaving && isSlow, hasLeft};
}
