import {describe, expect, test} from 'vitest';

import {describeDevice} from '@/utils/device';

const WEBKIT = 'AppleWebKit/605.1.15 (KHTML, like Gecko)';
const CHROME = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0';

describe('describeDevice', () => {
    test.each([
        [`Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) ${WEBKIT} Version/18.0 Mobile/15E148 Safari/604.1`, 5, 'iPhone · Safari'],
        [`Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) ${WEBKIT} CriOS/140.0 Mobile/15E148 Safari/604.1`, 5, 'iPhone · Chrome'],
        // An iPad and a Mac send the same text.
        [`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${WEBKIT} Version/18.0 Safari/605.1.15`, 5, 'iPad · Safari'],
        [`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${WEBKIT} Version/18.0 Safari/605.1.15`, 0, 'Mac · Safari'],
        [`Mozilla/5.0 (Linux; Android 10; K) ${CHROME} Mobile Safari/537.36`, 5, 'Android phone · Chrome'],
        [`Mozilla/5.0 (Linux; Android 10; K) ${CHROME} Safari/537.36`, 5, 'Android tablet · Chrome'],
        [`Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0 Mobile Safari/537.36`, 5, 'Android phone · Samsung Internet'],
        [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${CHROME} Safari/537.36 Edg/140.0`, 0, 'Windows · Edge'],
        ['Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', 0, 'Linux · Firefox'],
        [`Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) ${CHROME} Safari/537.36`, 0, 'Chromebook · Chrome'],
        ['something new', 0, 'Unknown device'],
    ])('%s with %i touch points', (userAgent, maxTouchPoints, expected) => {
        expect(describeDevice({userAgent, maxTouchPoints})).toBe(expected);
    });
});
