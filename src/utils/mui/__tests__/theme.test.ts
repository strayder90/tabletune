import {describe, expect, test} from 'vitest';

import {theme, themePalette} from '@utils/mui/theme';

describe('theme', () => {
    test('exports theme object', () => {
        expect(theme).toBeDefined();
        expect(typeof theme).toBe('object');
    });

    test('theme has palette with mode dark', () => {
        expect(theme.palette.mode).toBe('dark');
    });
});

describe('themePalette', () => {
    test('exports themePalette object', () => {
        expect(themePalette).toBeDefined();
        expect(typeof themePalette).toBe('object');
    });

    test('has all expected color tokens', () => {
        const expectedKeys: string[] = [
            'backgroundApp',
            'backgroundSurface',
            'backgroundSurfaceLight',
            'backgroundInput',
            'borderPrimary',
            'borderLight',
            'borderFocus',
            'primary',
            'primaryHover',
            'beige',
            'beigeDark',
            'success',
            'warning',
            'error',
            'info',
            'textPrimary',
            'textSecondary',
            'textMuted',
            'glassBackground',
            'glassBorder',
            'gradientPrimary',
            'gradientGold',
            'gradientDark',
        ];

        const actualKeys = Object.keys(themePalette);

        expect(actualKeys.length).toBe(expectedKeys.length);
        expectedKeys.forEach((key) => {
            expect(themePalette).toHaveProperty(key);
        });
    });

    test('token values are non-empty strings', () => {
        const entries = Object.entries(themePalette);
        entries.forEach(([key, value]) => {
            expect(typeof value, `${key} should be a string`).toBe('string');
            expect(value.length, `${key} should not be empty`).toBeGreaterThan(0);
        });
    });
});
