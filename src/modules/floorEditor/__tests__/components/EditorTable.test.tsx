import type Konva from 'konva';
import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import {TableHandles, TableSeats} from '../../components/EditorTable';
import type {TableShapeProps} from '../../types';

const handles = vi.hoisted(() => ({nodes: vi.fn(), limit: vi.fn()}));

vi.mock('react-konva', () => ({
    Transformer({ref, keepRatio, onTransformEnd, boundBoxFunc}: {
        ref: {current: typeof handles}; keepRatio: boolean; onTransformEnd: () => void; boundBoxFunc: typeof handles.limit;
    }) {
        ref.current = handles;
        handles.limit = boundBoxFunc;

        return <button onClick={onTransformEnd}>{keepRatio ? 'Proportional' : 'Independent'}</button>;
    },
    Rect: ({x, y}: {x: number; y: number}) => <span data-x={x} data-y={y}/>,
}));

const table: TableShapeProps['table'] = {
    id: 'T1', shape: 'round', capacity: 4, positionX: 120, positionY: 110,
    width: 60, height: 60, rotation: 0, label: 'T1',
};

function setup(scale: number) {
    const node = {x: () => 250, y: () => 140, scaleX: () => scale, scaleY: () => scale,
        scale: vi.fn(), position: vi.fn(), rotation: vi.fn(() => -90)};
    const save = vi.fn();

    render(<TableHandles width={60} height={60} table={table} onEditTable={save}
        panBoundsConfig={{roomWidth: 500, roomHeight: 400, padding: 10}} target={{current: node as unknown as Konva.Group}}/>);
    fireEvent.click(screen.getByText('Proportional'));

    return {node, save};
}

describe('table handles', () => {
    it('attaches the selected node and persists the resulting size and angle once', () => {
        const {node, save} = setup(1.5);

        expect(handles.nodes).toHaveBeenCalledWith([node]);
        expect(save).toHaveBeenCalledExactlyOnceWith('T1', {positionX: 250, positionY: 140, diameter: 90, rotation: 270});
        expect(node.scale).toHaveBeenCalledWith({x: 1, y: 1});
        const initial = {width: 60, height: 60};

        expect(handles.limit(initial, {width: 10, height: 10})).toBe(initial);
        expect(handles.limit(initial, {width: 50, height: 50})).toEqual({width: 50, height: 50});
    });

    it('restores the original transform if the resize exceeds the room', () => {
        const {node, save} = setup(10);

        expect(save).not.toHaveBeenCalled();
        expect(node.position).toHaveBeenCalledWith({x: 120, y: 110});
        expect(node.rotation).toHaveBeenCalledWith(0);
    });

    it('places individual chairs around tables and a single bench behind booths', () => {
        const {container, rerender} = render(<TableSeats table={table} width={60} height={60}/>);

        expect(container.children).toHaveLength(4);
        expect(container.children[0]).toHaveAttribute('data-y', '-35');
        rerender(<TableSeats table={{...table, shape: 'rectangle', capacity: 6}} width={100} height={50}/>);
        expect(container.children).toHaveLength(6);
        expect(container.children[1]).toHaveAttribute('data-x', '105');
        rerender(<TableSeats table={{...table, shape: 'vip_booth'}} width={100} height={50}/>);
        expect(container.children).toHaveLength(1);
    });
});
