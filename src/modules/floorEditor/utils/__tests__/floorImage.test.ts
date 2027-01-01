import type Konva from 'konva';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {floorPdf, floorPng, imageScale, pdfPlacement} from '@modules/floorEditor/utils/floorImage';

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

describe('a picture of the floor', () => {
    type Call = [what: string, ...values: unknown[]];
    const calls: Call[] = [];
    const floor = document.createElement('canvas');
    const picture = (title: string, canvasWidth = 900, canvasHeight = 600) => ({
        title, layout: {canvasWidth, canvasHeight, backgroundColor: '#224466'}, stage: {toCanvas: vi.fn(() => floor)} as unknown as Konva.Stage,
    });

    beforeEach(() => {
        calls.length = 0;
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => new Proxy({} as Record<string, unknown>, {
            get: (_target, name: string) => (...values: unknown[]) => { calls.push([name, ...values]); },
            set: (_target, name: string, value: unknown) => {
                calls.push([name, value]);

                return true;
            },
        }) as never);
        vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done, type) => done(new Blob(['drawn'], {type})));
    });

    afterEach(() => vi.restoreAllMocks());

    test('has the background of the floor behind everything that stands on it, with room for the chairs at the wall', async () => {
        const main = picture('Main');
        const blob = await floorPng(main);

        expect(blob.type).toBe('image/png');
        expect(calls.map(([what]) => what)).toEqual(['fillStyle', 'fillRect', 'drawImage']);
        expect(calls[0]).toEqual(['fillStyle', '#224466']);
        expect(calls[2]![1]).toBe(floor);
        expect(main.stage.toCanvas).toHaveBeenCalledWith({x: -20, y: -20, width: 940, height: 640, pixelRatio: 3});
    });

    test('becomes one page per floor in a PDF, each with its title', async () => {
        const blob = await floorPdf([picture('Ground'), picture('Upstairs', 600, 900)]);

        expect(blob.type).toBe('application/pdf');
        expect(calls.filter(([what]) => what === 'fillText').map(([, title]) => title)).toEqual(['Ground', 'Upstairs']);
        const pdf = new TextDecoder('latin1').decode(await blob.arrayBuffer());

        expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(2);
    });

    test('that the browser cannot make is an error and not an empty file', async () => {
        vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementation((done) => done(null));

        await expect(floorPng(picture('Main'))).rejects.toThrow('The floor image could not be created.');
        await expect(floorPdf([picture('Main')])).rejects.toThrow('The floor image could not be created.');
    });
});
