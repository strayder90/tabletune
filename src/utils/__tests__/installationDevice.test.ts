import {expect, test} from 'vitest';

import {installationDevice} from '@utils/device';

test.each([
    ['iPhone Safari', 1, true, true, false, 'Safari'],
    ['Macintosh Safari', 5, true, true, false, 'Safari'],
    ['Macintosh Safari', 0, false, false, false, 'your browser'],
    ['Android Gmail', 5, false, true, true, 'Chrome'],
    ['iPad Outlook', 5, true, true, true, 'Safari'],
    ['Android; wv) Chrome', 5, false, true, true, 'Chrome'],
    ['iPhone FBAN Facebook', 5, true, true, true, 'Safari'],
    ['Windows Firefox', 0, false, false, false, 'your browser'],
])('installation guidance for %s', (userAgent, maxTouchPoints, ios, mobile, embedded, browser) => {
    expect(installationDevice({userAgent, maxTouchPoints})).toEqual({ios, mobile, embedded, browser});
});
