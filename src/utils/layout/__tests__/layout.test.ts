import {describe, expect, test} from 'vitest';

import {
    MOBILE_NAV_LIFT,
    MOBILE_NAV_LIFT_FALLBACK,
    NAV_CONTENT_HEIGHT_SM,
    NAV_CONTENT_HEIGHT_XS,
} from '@utils/layout/constants';

describe('layout constants', () => {
    test('MOBILE_NAV_LIFT reserves the flat 64px bar plus safe-area inset, min 80px', () => {
        expect(MOBILE_NAV_LIFT).toBe('max(80px, calc(64px + env(safe-area-inset-bottom)))');
        expect(MOBILE_NAV_LIFT).toContain('64px');
    });

    test('MOBILE_NAV_LIFT_FALLBACK is the plain 80px legacy-Safari fallback', () => {
        expect(MOBILE_NAV_LIFT_FALLBACK).toBe('80px');
        expect(MOBILE_NAV_LIFT_FALLBACK).not.toContain('max(');
    });

    test('NAV_CONTENT_HEIGHT_XS ends floor pages exactly at the 64px bar, leaving no empty strip', () => {
        expect(NAV_CONTENT_HEIGHT_XS).toEqual(['calc(100vh - 64px)', 'calc(100dvh - 64px)']);
    });

    test('NAV_CONTENT_HEIGHT_SM is plain 100vh for sm+', () => {
        expect(NAV_CONTENT_HEIGHT_SM).toBe('100vh');
    });
});