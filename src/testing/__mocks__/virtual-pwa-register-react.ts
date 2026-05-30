/* eslint-disable no-unused-vars */
/**
 * Manual mock for the Vite PWA virtual module `virtual:pwa-register/react`.
 * This module is provided by vite-plugin-pwa, which is not loaded during tests.
 */
import React, {useState} from 'react';

export interface RegisterSWOptions {
    onRegistered?: (registration: ServiceWorkerRegistration | undefined) => void;
    onRegisterError?: (error: unknown) => void;
}

export function useRegisterSW(options?: RegisterSWOptions): {
    needRefresh: [boolean, React.Dispatch<React.SetStateAction<boolean>>];
    offlineReady: [boolean, React.Dispatch<React.SetStateAction<boolean>>];
    updateServiceWorker: (reloadPage?: boolean) => Promise<void>;
} {
    const [needRefresh, setNeedRefresh] = useState(false);
    const [offlineReady] = useState(false);

    // Fire lifecycle callbacks so the hook's logic works
    if (options?.onRegistered) {
        options.onRegistered(undefined);
    }

    const updateServiceWorker = (): Promise<void> => Promise.resolve();

    return {
        needRefresh: [needRefresh, setNeedRefresh],
        offlineReady: [offlineReady, () => {}],
        updateServiceWorker,
    };
}
