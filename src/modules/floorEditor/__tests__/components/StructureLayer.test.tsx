import {fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import type {StructureElement} from '@/types/firestore';
import {StructureLayer} from '@modules/floorEditor/components/StructureLayer';

const node = vi.hoisted(() => ({rotation: 0, scaleX: 1, scaleY: 1, drawn: [] as number[]}));

vi.mock('react-konva', () => ({
    Transformer: ({onTransformEnd, enabledAnchors}: {onTransformEnd: () => void; enabledAnchors?: string[]}) =>
        <button data-anchors={enabledAnchors?.join(' ')} onClick={onTransformEnd}>Transform</button>,
    Group: ({children, onClick, onDragEnd, draggable, x, ref}: React.PropsWithChildren<{
        ref?: React.RefObject<unknown>;
        onClick: () => void; onDragEnd: (event: unknown) => void; draggable: boolean; x: number;
    }>) => {
        node.drawn.push(x);

        return <div ref={() => {
        if (ref) ref.current = {getChildren: () => [], x: () => 100, y: () => 100, rotation: vi.fn(() => node.rotation),
            scaleX: () => node.scaleX, scaleY: () => node.scaleY, scale: vi.fn(), position: vi.fn()};
    }} data-testid={'group-' + x} data-draggable={String(draggable)} onClick={onClick}
        onDoubleClick={() => onDragEnd?.({target: {x: () => 137, y: () => 91, position: vi.fn()}})}>{children}</div>;
    },
    Shape: () => null, Rect: () => <span/>, Path: () => <span/>, Text: ({text}: {text: string}) => <span>{text}</span>,
    Circle: ({x, onDragEnd}: {x: number; onDragEnd: (event: unknown) => void}) =>
        <button data-testid={`handle-${x}`} onDoubleClick={() => onDragEnd({target: {
            getStage: () => ({getRelativePointerPosition: () => ({x: 150, y: 20})}), position: vi.fn(),
        }})}/> ,
}));

const wall: StructureElement = {id: 'wall', type: 'wall', x: 10, y: 20, width: 100, height: 8,
    rotation: 0, color: '#667788', locked: false, layer: 0};

describe('structure canvas layer', () => {
    beforeEach(() => {
        Object.assign(node, {rotation: 0, scaleX: 1, scaleY: 1});
    });

    test('saves a resize from the handles without detaching a door from its wall', () => {
        const onChange = vi.fn();
        const door: StructureElement = {...wall, id: 'door', type: 'door', x: 40, width: 40, wallId: 'wall'};

        node.scaleX = 1.5;
        render(<StructureLayer elements={[wall, door]} selectedId='door' editor onChange={onChange}
            roomWidth={400} roomHeight={300} snapStep={20}/>);
        fireEvent.click(screen.getByText('Transform'));
        expect(onChange).toHaveBeenCalledExactlyOnceWith('door', {x: 100, y: 100, width: 60});
    });

    test('changes wall thickness from the side handles, leaving length to the endpoints', () => {
        const onChange = vi.fn();

        node.scaleY = 2;
        render(<StructureLayer elements={[wall]} selectedId='wall' editor onChange={onChange}
            roomWidth={400} roomHeight={300} snapStep={20}/>);
        expect(screen.getByText('Transform')).toHaveAttribute('data-anchors', 'top-center bottom-center');
        fireEvent.click(screen.getByText('Transform'));
        expect(onChange).toHaveBeenCalledExactlyOnceWith('wall', {x: 100, y: 100, height: 16});
    });

    test('redraws only the objects whose selection changed, although every handler is new', () => {
        const chair = {id: 'c', type: 'chair' as const, x: 50, y: 50, width: 28, height: 28, rotation: 0, locked: false};
        const elements = [wall, {...wall, id: 'b', x: 11}, {...wall, id: 'c', x: 12}];
        const decor = [chair];
        const layer = (selectedId: string) => <StructureLayer elements={elements} decor={decor} selectedId={selectedId} editor onChange={() => {}}
            onSelect={() => {}} onDecorSelect={() => {}} onDecorChange={() => {}} roomWidth={400} roomHeight={300} snapStep={20}/>;
        const {rerender} = render(layer('wall'));

        node.drawn.length = 0;
        rerender(layer('b'));
        expect(node.drawn.filter((x) => x !== undefined).sort()).toEqual([10, 11]);
    });

    test('discards a resize that would not fit in the room', () => {
        const onChange = vi.fn();

        node.scaleX = 9;
        render(<StructureLayer elements={[wall]} selectedId='wall' editor onChange={onChange}
            roomWidth={400} roomHeight={300} snapStep={20}/>);
        fireEvent.click(screen.getByText('Transform'));
        expect(onChange).not.toHaveBeenCalled();
    });

    test('saves arbitrary rotation from the handle and hides it when locked or previewing', () => {
        const onChange = vi.fn();

        node.rotation = -32.54;
        const props = {selectedId: wall.id, onChange, roomWidth: 400, roomHeight: 300, snapStep: 20};
        const {rerender} = render(<StructureLayer {...props} elements={[wall]} editor/>);
        fireEvent.click(screen.getByText('Transform'));
        expect(onChange).toHaveBeenCalledWith(wall.id, {x: 100, y: 100, rotation: 327.5});
        rerender(<StructureLayer {...props} elements={[{...wall, locked: true}]} editor/>);
        expect(screen.queryByText('Transform')).toBeNull();
        rerender(<StructureLayer {...props} elements={[wall]}/>);
        expect(screen.queryByText('Transform')).toBeNull();
    });

    test('renders structures on either side of a table in preview', () => {
        const tables = new Map([['a', <span key='a'>T1</span>]]);
        const {container} = render(<StructureLayer tables={tables} roomWidth={300} roomHeight={200} snapStep={20}
            elements={[{...wall, type: 'entrance'}, {...wall, id: 'exit', type: 'exit'}]}
            objectOrder={['structure:exit', 'table:a', 'structure:wall']}/>);
        expect(container.textContent).toBe('OUTT1IN');
    });

    test('selects and snaps moved elements within room bounds', () => {
        const onSelect = vi.fn();
        const onChange = vi.fn();

        render(<StructureLayer elements={[wall]} editor onSelect={onSelect} onChange={onChange}
            roomWidth={200} roomHeight={100} snapStep={20}/>);
        const group = screen.getByTestId('group-10');

        fireEvent.click(group);
        expect(onSelect).toHaveBeenCalledWith('wall');
        fireEvent.doubleClick(group);
        expect(onChange).toHaveBeenCalledWith('wall', {x: 100, y: 92});
    });

    test('keeps locked and preview elements immovable', () => {
        const onChange = vi.fn();
        const {rerender} = render(<StructureLayer elements={[{...wall, locked: true}]} editor onChange={onChange}
            roomWidth={200} roomHeight={100} snapStep={20}/>);
        expect(screen.getByTestId('group-10')).toHaveAttribute('data-draggable', 'false');
        fireEvent.doubleClick(screen.getByTestId('group-10'));
        rerender(<StructureLayer elements={[wall]} onChange={onChange} roomWidth={200} roomHeight={100} snapStep={20}/>);
        expect(screen.getByTestId('group-10')).toHaveAttribute('data-draggable', 'false');
        fireEvent.doubleClick(screen.getByTestId('group-10'));
        expect(onChange).not.toHaveBeenCalled();
    });

    test('renders entrance and exit labels in the preview', () => {
        render(<StructureLayer elements={[{...wall, type: 'entrance'}, {...wall, id: 'exit', type: 'exit', x: 30}]}
            roomWidth={200} roomHeight={100} snapStep={20}/>);
        expect(screen.getByText('IN')).toBeInTheDocument();
        expect(screen.getByText('OUT')).toBeInTheDocument();
    });

    test('draws endpoint handles for a selected wall and updates its length after dragging an endpoint', () => {
        const onChange = vi.fn();

        render(<StructureLayer elements={[wall]} selectedId='wall' editor onChange={onChange}
            roomWidth={300} roomHeight={100} snapStep={20}/>);
        fireEvent.doubleClick(screen.getByTestId('handle-100'));
        expect(onChange).toHaveBeenCalledWith('wall', {x: 20, y: 16, width: 140, rotation: 0});
    });

    test('a wall keeps its far end when its first one is dragged', () => {
        const onChange = vi.fn();
        // On the grid, so that nothing but the dragged end moves.
        const aligned = {...wall, x: 20, y: 16};

        render(<StructureLayer elements={[aligned]} selectedId='wall' editor onChange={onChange} roomWidth={300} roomHeight={100} snapStep={20}/>);
        fireEvent.doubleClick(screen.getByTestId('handle-0'));
        const {x, width, rotation} = onChange.mock.calls[0]![1] as StructureElement;

        expect(x).not.toBe(aligned.x);
        expect(x + width * Math.cos(rotation * Math.PI / 180)).toBeCloseTo(aligned.x + aligned.width);
    });

    test('a door without a wall is dropped on the grid', () => {
        const onChange = vi.fn();

        render(<StructureLayer elements={[{...wall, type: 'door', width: 40}]} editor onChange={onChange} roomWidth={400} roomHeight={300} snapStep={20}/>);
        fireEvent.doubleClick(screen.getByTestId('group-10'));
        expect(onChange).toHaveBeenCalledExactlyOnceWith('wall', {x: 140, y: 100});
    });
});
