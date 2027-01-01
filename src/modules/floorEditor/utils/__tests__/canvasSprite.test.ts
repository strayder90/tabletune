import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {drawSprite, spriteScale} from '../canvasSprite';

describe('spriteScale', () => {
    test.each([0.1, 0.37, 1, 1.25, 1.3, 2, 6])('is never too small for a zoom of %s, and at most a quarter too large', (scale) => {
        expect(spriteScale(scale)).toBeGreaterThanOrEqual(scale - 1e-6);
        expect(spriteScale(scale)).toBeLessThan(scale * 1.25);
    });
});

describe('drawSprite', () => {
    const box = {x: -10, y: -10, width: 100, height: 50};
    const screenAt = (zoom: number) => ({
        getTransform: () => ({a: zoom, b: 0, c: 0, d: zoom}), save: vi.fn(), restore: vi.fn(), drawImage: vi.fn(),
    }) as unknown as CanvasRenderingContext2D & {drawImage: ReturnType<typeof vi.fn>};
    let sprites = 0;

    beforeEach(() => {
        sprites = 0;
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
            sprites += 1;

            return {scale: vi.fn(), translate: vi.fn()} as never;
        });
    });

    afterEach(() => vi.restoreAllMocks());

    test('paints equal objects once and puts the same picture where each of them stands', () => {
        const paint = vi.fn();
        const screen = screenAt(1);

        drawSprite(screen, 'chair', box, paint);
        drawSprite(screen, 'chair', box, paint);
        expect(paint).toHaveBeenCalledOnce();
        expect(screen.drawImage).toHaveBeenCalledTimes(2);
        expect(screen.drawImage.mock.calls[0]).toEqual([expect.any(HTMLCanvasElement), -10, -10, 100, 50]);
        expect(screen.drawImage.mock.calls[1]![0]).toBe(screen.drawImage.mock.calls[0]![0]);
    });

    test('paints again for a closer look, so that it stays sharp', () => {
        const paint = vi.fn();

        drawSprite(screenAt(1), 'sofa', box, paint);
        drawSprite(screenAt(3), 'sofa', box, paint);
        expect(paint.mock.calls.map(([, scale]) => scale)).toEqual([1, expect.closeTo(3.05, 1)]);
    });

    test('paints something very large straight onto the screen, and leaves the screen as it was', () => {
        const paint = vi.fn();
        const screen = screenAt(2);

        drawSprite(screen, 'bar', {...box, width: 5000}, paint);
        expect(paint).toHaveBeenCalledExactlyOnceWith(screen, 2);
        expect(screen.save).toHaveBeenCalledOnce();
        expect(screen.restore).toHaveBeenCalledOnce();
        expect(sprites).toBe(0);
    });

    test('draws nothing that has no size on the screen', () => {
        const paint = vi.fn();

        drawSprite(screenAt(0), 'plant', box, paint);
        drawSprite(screenAt(1), 'plant', {...box, width: 0}, paint);
        expect(paint).not.toHaveBeenCalled();
    });

    test('forgets the picture that was not used for the longest time, not one in use', () => {
        const paint = vi.fn();

        for (let index = 0; index < 400; index += 1) {
            drawSprite(screenAt(1), `table-${index}`, box, vi.fn());
            drawSprite(screenAt(1), 'always', box, paint);
        }
        expect(paint).toHaveBeenCalledOnce();
        const again = vi.fn();

        drawSprite(screenAt(1), 'table-0', box, again);
        expect(again).toHaveBeenCalledOnce();
    });
});
