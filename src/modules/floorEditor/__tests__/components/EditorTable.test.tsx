import type Konva from 'konva';
import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import {TableHandles, TableSeats} from '../../components/EditorTable';
import type {TableShapeProps} from '../../types';

const handles = vi.hoisted(() => ({nodes: vi.fn(), limit: vi.fn(),
    seats: {} as {x: number; y: number; width: number; height: number; sceneFunc: (context: object) => void}}));

vi.mock('react-konva', () => ({
    Transformer({ref, keepRatio, onTransformEnd, boundBoxFunc}: {
        ref: {current: typeof handles}; keepRatio: boolean; onTransformEnd: () => void; boundBoxFunc: typeof handles.limit;
    }) {
        ref.current = handles;
        handles.limit = boundBoxFunc;

        return <button onClick={onTransformEnd}>{keepRatio ? 'Proportional' : 'Independent'}</button>;
    },
    Shape: (props: object) => {
        handles.seats = props as typeof handles.seats;

        return null;
    },
}));

const shadow = {color: '#000000', blur: 5, offsetY: 3};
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
    test('attaches the selected node and persists the resulting size and angle once', () => {
        const {node, save} = setup(1.5);

        expect(handles.nodes).toHaveBeenCalledWith([node]);
        expect(save).toHaveBeenCalledExactlyOnceWith('T1', {positionX: 250, positionY: 140, diameter: 90, rotation: 270});
        expect(node.scale).toHaveBeenCalledWith({x: 1, y: 1});
        const initial = {width: 60, height: 60};

        expect(handles.limit(initial, {width: 10, height: 10})).toBe(initial);
        expect(handles.limit(initial, {width: 50, height: 50})).toEqual({width: 50, height: 50});
    });

    test('restores the original transform if the resize exceeds the room', () => {
        const {node, save} = setup(10);

        expect(save).not.toHaveBeenCalled();
        expect(node.position).toHaveBeenCalledWith({x: 120, y: 110});
        expect(node.rotation).toHaveBeenCalledWith(0);
    });

    test('draws a chair for every seat, or one bench behind a booth, inside bounds that leave room for them', () => {
        const drawn = () => {
            const canvas = {save: vi.fn(), restore: vi.fn(), translate: vi.fn(), rotate: vi.fn(), beginPath: vi.fn(), roundRect: vi.fn(),
                // At this zoom the drawing is too large to prepare as a picture, so it is painted straight away.
                getTransform: () => ({a: 100, b: 0, c: 0, d: 100}), arc: vi.fn(),
                fill: vi.fn(), stroke: vi.fn(), createLinearGradient: () => ({addColorStop: vi.fn()})};

            handles.seats.sceneFunc({_context: canvas});

            return canvas.stroke.mock.calls.length;
        };
        const {rerender} = render(<TableSeats table={table} width={60} height={60} shadow={shadow}/>);

        expect(drawn()).toBe(4);
        expect(handles.seats.x).toBeCloseTo(-43);
        expect(handles.seats.width).toBeCloseTo(86);
        rerender(<TableSeats table={{...table, capacity: 8}} width={60} height={60} shadow={shadow}/>);
        expect(drawn()).toBe(8);
        rerender(<TableSeats table={{...table, id: 'T2'}} width={60} height={60} shadow={shadow}/>);
        expect(drawn()).toBe(4);
        rerender(<TableSeats table={table} width={100} height={100} shadow={shadow}/>);
        expect(handles.seats.width).toBeCloseTo(126);
        rerender(<TableSeats table={{...table, shape: 'rectangle', capacity: 6}} width={100} height={50} shadow={shadow}/>);
        expect(drawn()).toBe(6);
        expect(handles.seats.x).toBeCloseTo(-13);
        expect(handles.seats.width).toBeCloseTo(126);
        rerender(<TableSeats table={{...table, shape: 'vip_booth'}} width={100} height={50} shadow={shadow}/>);
        expect(drawn()).toBe(1);
        expect(handles.seats).toMatchObject({x: -10, y: -13, width: 120, height: 55});
    });

    test('a table without a saved place or angle goes back to the corner when a resize does not fit', () => {
        const node = {x: () => 250, y: () => 140, scaleX: () => 10, scaleY: () => 10, scale: vi.fn(), position: vi.fn(), rotation: vi.fn(() => 0)};

        render(<TableHandles width={60} height={40} table={{...table, shape: 'square', positionX: null, positionY: null, rotation: null}}
            onEditTable={vi.fn()} panBoundsConfig={{roomWidth: 500, roomHeight: 400, padding: 10}} target={{current: node as unknown as Konva.Group}}/>);
        fireEvent.click(screen.getByText('Proportional'));
        expect(node.position).toHaveBeenCalledWith({x: 0, y: 0});
        expect(node.rotation).toHaveBeenLastCalledWith(0);
    });

    test('a rectangular table may change one side only', () => {
        render(<TableHandles width={60} height={40} table={{...table, shape: 'rectangle'}} onEditTable={vi.fn()}
            panBoundsConfig={{roomWidth: 500, roomHeight: 400, padding: 10}} target={{current: null}}/>);
        expect(screen.getByText('Independent')).toBeInTheDocument();
    });

    test('still draws the right chairs after many different sizes', () => {
        const {rerender} = render(<TableSeats table={table} width={60} height={60} shadow={shadow}/>);
        const first = {...handles.seats};

        for (let size = 61; size < 200; size += 1) rerender(<TableSeats table={table} width={size} height={size} shadow={shadow}/>);
        rerender(<TableSeats table={table} width={60} height={60} shadow={shadow}/>);
        expect(handles.seats).toMatchObject({x: first.x, y: first.y, width: first.width, height: first.height});
        rerender(<TableSeats table={{...table, capacity: 0}} width={60} height={60} shadow={shadow}/>);
        expect(handles.seats).toMatchObject({x: -30, y: -30, width: 60, height: 60});
    });
});
