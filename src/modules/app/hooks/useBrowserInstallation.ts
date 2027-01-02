import {useState} from 'react';

import {useInstallationPrompt} from '@utils/installation';

export function useBrowserInstallation(onAccepted: () => void) {
    const prompt = useInstallationPrompt();
    const [busy, setBusy] = useState(false);
    const [fallback, setFallback] = useState(false);

    async function install() {
        if (!prompt || busy) return;
        setBusy(true);

        try {
            if (await prompt() === 'accepted') onAccepted();
            else setFallback(true);
        } catch {
            // The one-use event was consumed. The browser menu still works.
            setFallback(true);
        } finally {
            setBusy(false);
        }
    }

    return {prompt, busy, fallback, install};
}
