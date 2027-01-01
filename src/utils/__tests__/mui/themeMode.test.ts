import {renderHook} from '@testing-library/react';
import {useContext} from 'react';
import {afterEach, expect, test, vi} from 'vitest';

import {readThemeMode, saveThemeMode, ThemeModeContext} from '@/utils/mui/themeMode';

afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
});

test('remembers the chosen theme, and starts dark without a choice or with an unknown one', () => {
    expect(readThemeMode()).toBe('dark');
    saveThemeMode('light');
    expect(readThemeMode()).toBe('light');
    localStorage.setItem('tabletune.theme', 'sepia');
    expect(readThemeMode()).toBe('dark');
});

test('a browser that blocks storage still gets a theme, and choosing one does not break the page', () => {
    const blocked = () => { throw new DOMException('Blocked', 'SecurityError'); };

    vi.stubGlobal('localStorage', {getItem: blocked, setItem: blocked, clear: () => undefined});
    expect(() => saveThemeMode('light')).not.toThrow();
    expect(readThemeMode()).toBe('dark');
});

test('switching the theme outside of its provider does nothing instead of breaking the page', () => {
    const {result: toggle} = renderHook(() => useContext(ThemeModeContext));

    expect(() => toggle.current()).not.toThrow();
    expect(readThemeMode()).toBe('dark');
});
