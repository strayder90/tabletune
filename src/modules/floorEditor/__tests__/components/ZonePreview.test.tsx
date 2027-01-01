import {render, screen} from '@testing-library/react';
import {describe, expect, test} from 'vitest';

import type {DecorElement} from '@/types/firestore';
import {ZonePreview} from '@modules/floorEditor/components/ZonePreview';

const zone = (changes: Partial<DecorElement> = {}): DecorElement => ({
    id: 'zone-1', type: 'zone', x: 10, y: 20, width: 300, height: 200, rotation: 0, ...changes,
} as DecorElement);

function draw(element: DecorElement) {
    const {container} = render(<ZonePreview element={element} />);

    return {picture: container.querySelector('svg'), area: container.querySelector('rect')};
}

describe('a zone in the small picture of a floor', () => {
    test('keeps the colour, opacity and letter size set in the editor', () => {
        const {picture, area} = draw(zone({
            name: 'Window side', zone: {tableIds: [], visible: true, color: '#123456'}, style: {opacity: 0.4, fontSize: 20},
        }));

        expect(area).toHaveAttribute('fill', '#123456');
        expect(area).toHaveAttribute('stroke', '#123456');
        expect(area).toHaveAttribute('fill-opacity', '0.4');
        expect(screen.getByText('Window side')).toHaveAttribute('font-size', '20');
        expect(picture).toHaveAttribute('viewBox', '0 0 300 200');
    });

    test.each([
        ['vipArea', 'VIP Area', '#8B5CF6'],
        ['smokingArea', 'Smoking Area', '#F59E0B'],
        ['outdoorTerrace', 'Outdoor Terrace', '#22C55E'],
        ['zone', 'New zone', '#6366F1'],
    ] as const)('without a name or colour of its own a %s is called "%s" and looks like its kind', (type, name, fill) => {
        const {area} = draw(zone({type, name: ''}));

        expect(screen.getByText(name)).toBeInTheDocument();
        expect(area).toHaveAttribute('fill', fill);
    });

    test.each([
        ['top-left', 'start', '8', '18', null],
        ['top-center', 'middle', '150', '18', null],
        ['top-right', 'end', '292', '18', null],
        ['center', 'middle', '150', '100', 'middle'],
    ] as const)('puts the name %s, where the editor shows it', (labelPosition, anchor, x, y, baseline) => {
        draw(zone({name: 'Bar', zone: {tableIds: [], visible: true, color: '#123456', labelPosition}}));
        const label = screen.getByText('Bar');

        expect(label).toHaveAttribute('text-anchor', anchor);
        expect(label).toHaveAttribute('x', x);
        expect(label).toHaveAttribute('y', y);
        expect(label.getAttribute('dominant-baseline')).toBe(baseline);
    });

    test('a zone drawn almost flat never gets a negative size, which the browser refuses to draw', () => {
        const {area} = draw(zone({width: 0.5, height: 0}));

        expect(area).toHaveAttribute('width', '0');
        expect(area).toHaveAttribute('height', '0');
    });

    test('anything that is not a zone is left to the other drawings', () => {
        expect(draw(zone({type: 'plant'})).picture).toBeNull();
    });
});
