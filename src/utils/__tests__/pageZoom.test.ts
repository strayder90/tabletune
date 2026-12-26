import {beforeEach, describe, expect, test} from 'vitest';

import {lockPageZoom, zoomsIntoFields} from '@utils/pageZoom';

const OPEN = 'width=device-width, initial-scale=1.0';
const viewport = () => document.querySelector<HTMLMetaElement>('meta[name="viewport"]')!.content;

beforeEach(() => {
    document.head.innerHTML = `<meta name="viewport" content="${OPEN}">`;
});

describe('lockPageZoom', () => {
    test('allows zoom again only when the last lock is gone, so an iPhone keeps its own after a floor map closes', () => {
        const unlockPhone = lockPageZoom();
        const unlockFloor = lockPageZoom();

        expect(viewport()).toContain('maximum-scale=1.0');
        unlockFloor();
        expect(viewport()).toContain('maximum-scale=1.0');
        unlockPhone();
        expect(viewport()).toBe(OPEN);
    });
});

describe('zoomsIntoFields', () => {
    test.each([
        ['an iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5, true],
        ['an iPad, which calls itself a Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5, true],
        ['a Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0, false],
        ['an Android phone', 'Mozilla/5.0 (Linux; Android 15; Pixel 9)', 5, false],
    ])('%s', (_, userAgent, maxTouchPoints, expected) => {
        expect(zoomsIntoFields({userAgent, maxTouchPoints})).toBe(expected);
    });
});
