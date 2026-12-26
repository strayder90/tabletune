import {describe, expect, test} from 'vitest';

import {imageScale, pdfPlacement} from '@modules/floorEditor/utils/floorImage';

describe('floor image size', () => {
    test('stays within what phone browsers can draw, for any room', () => {
        for (const [width, height] of [[900, 1305], [100000, 400], [50, 50]]) {
            expect(Math.max(width + 40, height + 40) * imageScale(width, height)).toBeLessThanOrEqual(4096);
        }
        expect(imageScale(400, 300)).toBe(3);
    });

    test.each([[3000, 2200, 842, 595], [900, 1305, 595, 842], [5000, 100, 842, 595]])(
        'fits a %i × %i room on an A4 page turned to suit it', (width, height, pageWidth, pageHeight) => {
            const place = pdfPlacement(width, height);

            expect(place).toMatchObject({pageWidth, pageHeight});
            expect(place.x).toBeGreaterThanOrEqual(28);
            expect(place.y).toBeGreaterThanOrEqual(62);
            expect(place.x + (width + 40) * place.scale).toBeLessThanOrEqual(pageWidth - 27.9);
            expect(place.y + (height + 40) * place.scale).toBeLessThanOrEqual(pageHeight - 27.9);
        });
});
