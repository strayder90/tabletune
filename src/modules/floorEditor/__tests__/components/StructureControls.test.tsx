import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import type {StructureElement} from '@/types/firestore';
import {StructureLibrary, STRUCTURE_TYPES} from '@modules/floorEditor/components/StructureLibrary';
import {StructureInspector} from '@modules/floorEditor/components/StructureInspector';

const wall: StructureElement = {id: 'wall1', type: 'wall', x: 10, y: 20, width: 100, height: 8,
    rotation: 0, color: '#667788', locked: false, layer: 0};

describe('structure controls', () => {
    test('places each supported element and starts wall drawing', () => {
        const onPlace = vi.fn();
        const onStartDraw = vi.fn();

        render(<StructureLibrary canEdit onPlace={onPlace} onStartDraw={onStartDraw}/>);
        expect(STRUCTURE_TYPES).toHaveLength(8);
        fireEvent.click(screen.getByRole('button', {name: 'Door'}));
        fireEvent.click(screen.getByRole('button', {name: 'Draw wall'}));
        expect(onPlace).toHaveBeenCalledWith('door');
        expect(onStartDraw).toHaveBeenCalledWith('wall');
    });

    test('disables placement without edit permission', () => {
        render(<StructureLibrary canEdit={false} onPlace={vi.fn()} onStartDraw={vi.fn()}/>);
        expect(screen.getByRole('button', {name: 'Wall'})).toBeDisabled();
        expect(screen.getByRole('button', {name: 'Draw wall'})).toBeDisabled();
    });

    test('commits valid dimensions and exposes lock and delete controls', () => {
        const onChange = vi.fn();
        const onDelete = vi.fn();
        const onDuplicate = vi.fn();

        render(<StructureInspector selected={wall} elements={[wall]} onChange={onChange} onDelete={onDelete}
            onDuplicate={onDuplicate} onClose={vi.fn()} roomWidth={900} roomHeight={600}/>);
        const width = screen.getByRole('spinbutton', {name: 'Length'});

        fireEvent.change(width, {target: {value: '120'}});
        fireEvent.blur(width);
        expect(onChange).toHaveBeenCalledWith('wall1', {width: 120});
        fireEvent.click(screen.getByRole('button', {name: 'Lock'}));
        expect(onChange).toHaveBeenCalledWith('wall1', {locked: true});
        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
        fireEvent.click(screen.getByRole('button', {name: 'Duplicate'}));
        expect(onDelete).toHaveBeenCalledWith('wall1');
        expect(onDuplicate).toHaveBeenCalledWith('wall1');
    });

    test('saves a colour once, when the picker is applied', () => {
        const onChange = vi.fn();

        render(<StructureInspector selected={wall} elements={[wall]} onChange={onChange} onDelete={vi.fn()}
            onDuplicate={vi.fn()} onClose={vi.fn()} roomWidth={900} roomHeight={600}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Choose color'}));
        const color = screen.getByLabelText('HEX');

        fireEvent.input(color, {target: {value: '#111111'}});
        fireEvent.input(color, {target: {value: '#222222'}});
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', {name: 'Apply'}));
        expect(onChange).toHaveBeenCalledExactlyOnceWith('wall1', {color: '#222222'});
    });

    test('flips the hinge and opening side of a door', () => {
        const onChange = vi.fn();
        const door: StructureElement = {...wall, id: 'door1', type: 'door', swing: 'down'};

        render(<StructureInspector selected={door} elements={[door]} onChange={onChange} onDelete={vi.fn()}
            onDuplicate={vi.fn()} onClose={vi.fn()} roomWidth={900} roomHeight={600}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Flip hinge'}));
        fireEvent.click(screen.getByRole('button', {name: 'Flip side'}));
        expect(onChange.mock.calls).toEqual([['door1', {hinge: 'right'}], ['door1', {swing: 'up'}]]);
    });

    test('rejects invalid dimensions and prevents changes to locked elements', () => {
        const onChange = vi.fn();

        render(<StructureInspector selected={{...wall, locked: true}} elements={[wall]} onChange={onChange}
            onDelete={vi.fn()} onDuplicate={vi.fn()} onClose={vi.fn()} roomWidth={900} roomHeight={600}/>);
        expect(screen.getByRole('spinbutton', {name: 'Length'})).toBeDisabled();
        expect(screen.getByRole('button', {name: 'Delete'})).toBeDisabled();
        fireEvent.click(screen.getByRole('button', {name: 'Unlock'}));
        expect(onChange).toHaveBeenCalledWith('wall1', {locked: false});
    });
});
