export const LANGUAGE_OPTIONS = [
    {value: 'en', label: 'English'},
    {value: 'de', label: 'German'},
    {value: 'sr', label: 'Serbian'},
    {value: 'tr', label: 'Turkish'},
] as const;

export type LanguagePreference = typeof LANGUAGE_OPTIONS[number]['value'];

function storageKey(userId: string): string {
    return `tabletune.language.${userId}`;
}

export function readLanguagePreference(userId?: string): LanguagePreference {
    if (!userId || typeof window === 'undefined') return 'en';

    try {
        const saved = window.localStorage.getItem(storageKey(userId));

        return LANGUAGE_OPTIONS.find(({value}) => value === saved)?.value ?? 'en';
    } catch {
        return 'en';
    }
}

export function saveLanguagePreference(userId: string | undefined, language: LanguagePreference): void {
    if (!userId || typeof window === 'undefined') return;

    try {
        window.localStorage.setItem(storageKey(userId), language);
    } catch {
        // The selection remains usable for this session if storage is unavailable.
    }
}
