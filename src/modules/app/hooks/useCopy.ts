import {useEffect, useState} from 'react';

const RESULT_MS = 2000;

type CopyResult = 'copied' | 'failed' | null;

/** Copies a text and says for a moment whether that worked. */
export function useCopy(value: string): {result: CopyResult; copy: () => void} {
    const [result, setResult] = useState<CopyResult>(null);

    useEffect(() => {
        if (!result) return undefined;

        const timer = setTimeout(() => setResult(null), RESULT_MS);

        return () => clearTimeout(timer);
    }, [result]);

    async function copy() {
        try {
            await navigator.clipboard.writeText(value);
            setResult('copied');
        } catch {
            // The browser can refuse, and offers no clipboard at all without https.
            setResult('failed');
        }
    }

    return {result, copy: () => void copy()};
}
