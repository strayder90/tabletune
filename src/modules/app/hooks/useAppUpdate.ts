import {useCallback} from 'react';
import {useRegisterSW} from 'virtual:pwa-register/react';

import type {UseAppUpdateResult} from '@modules/app/types';

/**
 * Hook that integrates with Vite PWA's service worker lifecycle.
 * Detects when a new version is deployed and provides controls
 * to update or dismiss.
 */
export function useAppUpdate(): UseAppUpdateResult {
    const {
        needRefresh: [needRefresh, setNeedRefresh],
        updateServiceWorker: swUpdate,
    } = useRegisterSW({
        onRegistered(registration: ServiceWorkerRegistration | undefined) {
            // Trigger an immediate check on mount
            registration?.update();
        },
        onRegisterError(error: unknown) {
            // eslint-disable-next-line no-console
            console.error('SW registration failed', error);
        },
    });

    const update = useCallback(async () => {
        await swUpdate(true);
    }, [swUpdate]);

    const close = useCallback(() => {
        setNeedRefresh(false);
    }, [setNeedRefresh]);

    return {
        needRefresh,
        updateServiceWorker: update,
        closePrompt: close,
    };
}
