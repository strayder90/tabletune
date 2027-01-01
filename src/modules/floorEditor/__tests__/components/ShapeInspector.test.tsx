import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import type {DecorElement} from '@/types/firestore';
import {ShapeInspector} from '@modules/floorEditor/components/ShapeInspector';

const label: DecorElement = {id: 'label', type: 'shapeText', name: 'Bar', x: 0, y: 0,
    width: 140, height: 35, rotation: 0, locked: false, style: {opacity: 0.5}};

describe('shape inspector', () => {
    test('updates label text and preserves existing styling when changing font size', () => {
        const change = vi.fn();

        render(<ShapeInspector element={label} onChange={change}/>);
        const text = screen.getByLabelText('Label text');
        fireEvent.change(text, {target: {value: 'Main Dining'}});
        fireEvent.blur(text);
        expect(change).toHaveBeenCalledWith('label', {name: 'Main Dining'});

        const size = screen.getByLabelText('Font size');
        fireEvent.change(size, {target: {value: '26'}});
        fireEvent.blur(size);
        expect(change).toHaveBeenCalledWith('label', {style: {opacity: 0.5, fontSize: 26}});
    });

    test('rejects out-of-range opacity without modifying the floor', () => {
        const change = vi.fn();

        render(<ShapeInspector element={label} onChange={change}/>);
        const opacity = screen.getByLabelText('Opacity (%)');
        fireEvent.change(opacity, {target: {value: '101'}});
        fireEvent.blur(opacity);
        expect(change).not.toHaveBeenCalled();
        expect(opacity).toHaveValue(50);
    });

    test.each([['shapeDirection', 'N'], ['shapeText', 'Text label']] as const)('a %s without a text gets its usual one', (type, usual) => {
        const change = vi.fn();

        render(<ShapeInspector element={{...label, type, name: undefined}} onChange={change}/>);
        const text = screen.getByLabelText('Label text');
        expect(text).toHaveValue(usual);
        fireEvent.change(text, {target: {value: ' '}});
        fireEvent.blur(text);
        expect(text).toHaveValue(usual);
    });

    test('leaving a number as it was changes nothing', () => {
        const change = vi.fn();

        render(<ShapeInspector element={label} onChange={change}/>);
        fireEvent.blur(screen.getByLabelText('Opacity (%)'));
        expect(change).not.toHaveBeenCalled();
    });
});
