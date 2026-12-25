import {describe, expect, test} from 'vitest';

import {
    MOBILE_NAV_LIFT,
    MOBILE_NAV_LIFT_FALLBACK,
    NAV_CONTENT_HEIGHT_SM,
    NAV_CONTENT_HEIGHT_XS,
} from '@utils/layout/constants';

describe('layout constants', () => {
    test('MOBILE_NAV_LIFT reserves the 76px strip of the bar plus safe-area inset, min 92px', () => {
        expect(MOBILE_NAV_LIFT).toBe('max(92px, calc(76px + env(safe-area-inset-bottom)))');
    });

    test('MOBILE_NAV_LIFT_FALLBACK is the plain 92px legacy-Safari fallback', () => {
        expect(MOBILE_NAV_LIFT_FALLBACK).toBe('92px');
        expect(MOBILE_NAV_LIFT_FALLBACK).not.toContain('max(');
    });

    test('NAV_CONTENT_HEIGHT_XS ends floor pages exactly at the 76px strip, leaving no empty strip', () => {
        expect(NAV_CONTENT_HEIGHT_XS).toEqual(['calc(100vh - 76px)', 'calc(100dvh - 76px)']);
    });

    test('NAV_CONTENT_HEIGHT_SM is plain 100vh for sm+', () => {
        expect(NAV_CONTENT_HEIGHT_SM).toBe('100vh');
    });
});