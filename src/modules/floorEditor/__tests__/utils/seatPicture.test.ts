import {describe, expect, test} from 'vitest';

import {getSeatPicture} from '@modules/floorEditor/utils/seatPicture';
import {getTableSeats, seatBounds} from '@modules/floorEditor/utils/tableUtils';

const drawingOf = (image: string) => decodeURIComponent(/^url\("data:image\/svg\+xml,(.*)"\)$/.exec(image)![1]!);

describe('the picture of the seats around a table', () => {
    test('has every seat, and is as large as all of them together', () => {
        const table = {shape: 'rectangle', capacity: 6} as const;
        const {image, ...box} = getSeatPicture(table, 80, 50)!;
        const drawing = new DOMParser().parseFromString(drawingOf(image), 'image/svg+xml');

        expect(drawing.querySelectorAll('path')).toHaveLength(6);
        expect(box).toEqual(seatBounds(getTableSeats(table, 80, 50)));
    });

    test('is the same one for equal tables, and another one for a table of another size', () => {
        const first = getSeatPicture({shape: 'round', capacity: 4}, 80, 80);

        expect(getSeatPicture({shape: 'round', capacity: 4}, 80, 80)).toBe(first);
        expect(getSeatPicture({shape: 'round', capacity: 4}, 120, 120)).not.toEqual(first);
    });

    test('a table without seats has none', () => {
        expect(getSeatPicture({shape: 'square', capacity: 0}, 60, 60)).toBeNull();
    });
});
