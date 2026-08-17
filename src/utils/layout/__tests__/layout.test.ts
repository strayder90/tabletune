import {describe, expect, test} from 'vitest';

import {
    MOBILE_NAV_LIFT,
    MOBILE_NAV_LIFT_FALLBACK,
    NAV_CONTENT_HEIGHT_SM,
    NAV_CONTENT_HEIGHT_XS,
    PAPER_LIFT,
} from '@utils/layout/constants';

describe('layout constants', () => {
    test('PAPER_LIFT keeps an 8px floor above the safe-area inset', () => {
        expect(PAPER_LIFT).toBe('max(env(safe-area-inset-bottom), 8px)');
        expect(PAPER_LIFT).toContain('safe-area-inset-bottom');
        expect(PAPER_LIFT).toContain('8px');
    });

    test('MOBILE_NAV_LIFT reserves the flat 64px bar plus safe-area inset, min 80px', () => {
        expect(MOBILE_NAV_LIFT).toBe('max(80px, calc(64px + env(safe-area-inset-bottom)))');
        expect(MOBILE_NAV_LIFT).toContain('64px');
    });

    test('MOBILE_NAV_LIFT_FALLBACK is the plain 80px legacy-Safari fallback', () => {
        expect(MOBILE_NAV_LIFT_FALLBACK).toBe('80px');
        expect(MOBILE_NAV_LIFT_FALLBACK).not.toContain('max(');
    });

    test('NAV_CONTENT_HEIGHT_XS pairs a 100vh fallback with the dvh nav clearance', () => {
        expect(NAV_CONTENT_HEIGHT_XS).toHaveLength(2);
        expect(NAV_CONTENT_HEIGHT_XS[0]).toBe('calc(100vh - 80px)');
        expect(NAV_CONTENT_HEIGHT_XS[1]).toBe(
            'calc(100dvh - max(80px, calc(64px + env(safe-area-inset-bottom))))'
        );
        expect(NAV_CONTENT_HEIGHT_XS[1]).toContain('100dvh');
    });

    test('NAV_CONTENT_HEIGHT_SM is plain 100vh for sm+', () => {
        expect(NAV_CONTENT_HEIGHT_SM).toBe('100vh');
    });
});