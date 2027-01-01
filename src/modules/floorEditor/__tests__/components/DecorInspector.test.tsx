import {fireEvent, render, screen} from '@testing-library/react';
import {expect, test, vi} from 'vitest';

import type {DecorElement} from '@/types/firestore';
import {DecorInspector} from '@modules/floorEditor/components/DecorInspector';

function setup(element: Partial<DecorElement>) {
    const change = vi.fn();

    render(<DecorInspector element={{id: 'd', x: 10.126, y: 20, width: 100, height: 80, rotation: 0, ...element} as DecorElement} roomWidth={900} roomHeight={600}
        layerControls={null} onChange={change} onDuplicate={vi.fn()} onDelete={vi.fn()} onClose={vi.fn()}/>);

    return change;
}

const leave = (label: string, value: string) => {
    fireEvent.change(screen.getByLabelText(label), {target: {value}});
    fireEvent.blur(screen.getByLabelText(label));
};

test('an area gets a new name, and its usual one back when the field is emptied', () => {
    const change = setup({type: 'vipArea', name: 'Gold room'});

    leave('Area name', '  Blue room ');
    expect(change).toHaveBeenLastCalledWith('d', {name: 'Blue room'});
    leave('Area name', ' ');
    expect(change).toHaveBeenLastCalledWith('d', {name: (screen.getByLabelText('Area name') as HTMLInputElement).value});
    expect(screen.getByLabelText('Area name')).not.toHaveValue('');
});

test.each([['Gold room'], [undefined]])('leaving the name of an area as it was (%s) saves nothing', (name) => {
    const change = setup({type: 'vipArea', name});

    fireEvent.blur(screen.getByLabelText('Area name'));
    expect(change).not.toHaveBeenCalled();
});
