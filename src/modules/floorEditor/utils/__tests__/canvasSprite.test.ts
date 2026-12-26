import {describe, expect, test} from 'vitest';

import {spriteScale} from '../canvasSprite';

describe('spriteScale', () => {
    test.each([0.1, 0.37, 1, 1.25, 1.3, 2, 6])('is never too small for a zoom of %s, and at most a quarter too large', (scale) => {
        expect(spriteScale(scale)).toBeGreaterThanOrEqual(scale - 1e-6);
        expect(spriteScale(scale)).toBeLessThan(scale * 1.25);
    });
});
