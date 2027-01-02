import {useSyncExternalStore} from 'react';

import {rememberGuide} from '@utils/installReminder';
import type {InstallationPrompt} from '@utils/types';

let pending: InstallationPrompt | null = null;
let listening = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(listener => listener());
const snapshot = () => pending;
const subscribe = (listener: () => void) => {
    listeners.add(listener);

    return () => { listeners.delete(listener); };
};

/** Listen before the lazy welcome page loads, and hold the one-use browser event. */
export function listenForInstallation() {
    if (listening) return;
    listening = true;
    window.addEventListener('beforeinstallprompt', event => {
        event.preventDefault();
        pending = event as InstallationPrompt;
        changed();
    });
    window.addEventListener('appinstalled', () => {
        rememberGuide();
        pending = null;
        changed();
    });
}

export function useInstallationPrompt() {
    const event = useSyncExternalStore(subscribe, snapshot);

    return event ? async () => {
        // A beforeinstallprompt event can only be used once.
        if (pending !== event) return 'dismissed' as const;
        pending = null;
        changed();
        await event.prompt();

        return (await event.userChoice).outcome;
    } : null;
}

export function isInstalled() {
    return window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as Navigator & {standalone?: boolean}).standalone === true;
}
