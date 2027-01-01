import {useEffect, useState, useSyncExternalStore} from 'react';

import {staleReads} from '@/utils/react-query/staleReads';

/** Phones lose the connection for a moment all the time. Only a longer loss is worth a word. */
export const LOST_AFTER_MS = 3_000;

function subscribeToBrowser(listener: () => void): () => void {
    window.addEventListener('online', listener);
    window.addEventListener('offline', listener);

    return () => {
        window.removeEventListener('online', listener);
        window.removeEventListener('offline', listener);
    };
}

/** Whether what the page shows can be out of date: the device is offline, or a refresh in the background found no connection. */
export function useConnection(): 'ok' | 'offline' | 'stale' {
    const isOnline = useSyncExternalStore(subscribeToBrowser, () => navigator.onLine);
    const isStale = useSyncExternalStore(staleReads.subscribe, staleReads.isOnScreen);
    const [isLost, setLost] = useState(false);

    useEffect(() => {
        if (isOnline) return undefined;

        const timer = setTimeout(() => setLost(true), LOST_AFTER_MS);

        return () => {
            clearTimeout(timer);
            setLost(false);
        };
    }, [isOnline]);

    if (!isOnline) return isLost ? 'offline' : 'ok';

    return isStale ? 'stale' : 'ok';
}
