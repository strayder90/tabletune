import {fireEvent, render, screen} from '@testing-library/react';
import {expect, test, vi} from 'vitest';

import type {StructureElement} from '@/types/firestore';
import {StructureInspector} from '@modules/floorEditor/components/StructureInspector';

const wall: StructureElement = {id: 'wall', type: 'wall', x: 10, y: 20, width: 100, height: 8, rotation: 0, color: '#667788', locked: false, layer: 0};

test.each([
    ['longer than the room', '5000'], ['empty', ''], ['the same length in other digits', '100.0'],
])('a length that is %s is not saved, and another one is', (_, typed) => {
    const onChange = vi.fn();

    render(<StructureInspector selected={wall} elements={[wall]} roomWidth={900} roomHeight={700} onChange={onChange} onDelete={vi.fn()} onDuplicate={vi.fn()} onClose={vi.fn()}/>);
    const length = screen.getByLabelText('Length');

    fireEvent.change(length, {target: {value: typed}});
    fireEvent.blur(length);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(length, {target: {value: '140'}});
    fireEvent.blur(length);
    expect(onChange).toHaveBeenCalledExactlyOnceWith('wall', {width: 140});
});
