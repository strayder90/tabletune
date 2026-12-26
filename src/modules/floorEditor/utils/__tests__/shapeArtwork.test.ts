import {describe, expect, test} from 'vitest';

import {shapeArtwork} from '@modules/floorEditor/utils/shapeArtwork';
import {regularPolygon} from '@modules/floorEditor/utils/shapeStyle';

describe('shape geometry', () => {
    test('scales custom polygon vertices with the shape', () => {
        const shapes = shapeArtwork({type: 'shapePolygon', points: [50, 0, 100, 100, 0, 100],
            style: {fill: '#123456', strokeWidth: 4}}, 200, 80);

        expect(shapes[0]).toMatchObject({kind: 'path', closed: true, points: [100, 0, 200, 80, 0, 80],
            fill: '#123456', strokeWidth: 4});
        expect(regularPolygon(3)).toHaveLength(6);
    });

    test('renders labels using their text formatting and arrows with a separate head', () => {
        expect(shapeArtwork({type: 'shapeText', name: 'VIP Lounge', style: {fontSize: 28, textAlign: 'left'}}, 140, 35)[0])
            .toMatchObject({kind: 'text', text: 'VIP Lounge', fontSize: 28, align: 'left'});
        const arrow = shapeArtwork({type: 'shapeArrow'}, 100, 30);

        expect(arrow).toHaveLength(2);
        expect(arrow[1]).toMatchObject({kind: 'path', closed: true});
    });
});
