import {app} from '@/firebase/firebase';
import {useFirebaseEmulators} from '@/firebase/emulator-config';
import {whenIdle} from '@/utils/idle';

const LOCAL = ['localhost', '127.0.0.1', '[::1]'];

/** Only the app that customers open. What a developer waits for says nothing about them. */
export function isSpeedReported(): boolean {
    return import.meta.env.PROD && !useFirebaseEmulators && !LOCAL.includes(window.location.hostname);
}

/** Both sites report to the same Firebase project, so every time says where it comes from. */
function describeDevice(): Record<string, string> {
    const {VITE_APP_VERSION: version} = import.meta.env;
    const device = window.matchMedia('(max-width: 599.95px)').matches ? 'phone' : window.matchMedia('(pointer: coarse)').matches ? 'tablet' : 'computer';

    return {environment: window.location.hostname.includes('staging') ? 'staging' : 'production', device, ...(version && {version})};
}

async function load() {
    // The library is as heavy as a page, and the first page comes first.
    await whenIdle();
    const {getPerformance, trace} = await import('firebase/performance');
    const performance = getPerformance(app);

    return (name: string) => trace(performance, name);
}

let library: ReturnType<typeof load> | undefined;

/**
 * Sends to Firebase Performance Monitoring how long somebody waited. `start` counts like `performance.now()`.
 * Never pass a name, an id or anything else about a person or a venue: Google receives it. The library itself adds the address of
 * the open page, without what follows a question mark, and that can hold the id of a venue or a guest.
 */
export async function reportSpeed(name: string, start: number, milliseconds: number, details?: Record<string, string>): Promise<void> {
    try {
        library ??= load();
        (await library)(name).record(performance.timeOrigin + start, Math.max(milliseconds, 1), {attributes: {...describeDevice(), ...details}});
    } catch {
        // An ad blocker or a lost connection. Nobody should notice that a time was not reported, and the next one tries again.
        library = undefined;
    }
}
