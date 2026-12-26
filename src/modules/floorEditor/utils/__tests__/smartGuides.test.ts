import {describe, expect, test} from 'vitest';

import {alignmentGuides} from '@modules/floorEditor/utils/smartGuides';

const other = {left: 100, top: 100, width: 80, height: 40};

describe('alignment guides', () => {
    test('snaps to the nearest edge or centre and draws the line across both objects', () => {
        // The left edge is 3 away, and the centre is 120 to 140.
        const {vertical, horizontal} = alignmentGuides({left: 103, top: 300, width: 40, height: 40}, [other], 6);

        expect(vertical).toEqual({delta: -3, at: 100, from: 100, to: 340});
        expect(horizontal).toBeNull();
    });

    test('aligns centres of different sizes', () => {
        expect(alignmentGuides({left: 128, top: 300, width: 20, height: 20}, [other], 6).vertical).toMatchObject({delta: 2, at: 140});
    });

    test('ignores alignments outside the tolerance', () => {
        expect(alignmentGuides({left: 107, top: 300, width: 40, height: 40}, [{...other, width: 300}], 6).vertical).toBeNull();
    });
});
