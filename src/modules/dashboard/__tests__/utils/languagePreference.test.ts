import {afterEach, describe, expect, test, vi} from 'vitest';

import {readLanguagePreference, saveLanguagePreference} from '@modules/dashboard/utils/languagePreference';

afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
});

describe('the language somebody chose', () => {
    test('is remembered for that person only', () => {
        saveLanguagePreference('ada', 'de');

        expect(readLanguagePreference('ada')).toBe('de');
        expect(readLanguagePreference('ben')).toBe('en');
    });

    test('is English while nobody is signed in, and nothing is stored for nobody', () => {
        saveLanguagePreference(undefined, 'tr');

        expect(readLanguagePreference()).toBe('en');
        expect(localStorage).toHaveLength(0);
    });

    test('falls back to English for a language that is no longer offered', () => {
        localStorage.setItem('tabletune.language.ada', 'xx');
        expect(readLanguagePreference('ada')).toBe('en');
    });

    test('never stops the app where the browser blocks its storage', () => {
        const refuse = () => { throw new DOMException('blocked', 'SecurityError'); };

        vi.stubGlobal('localStorage', {getItem: refuse, setItem: refuse});

        expect(() => saveLanguagePreference('ada', 'de')).not.toThrow();
        expect(readLanguagePreference('ada')).toBe('en');
    });
});
