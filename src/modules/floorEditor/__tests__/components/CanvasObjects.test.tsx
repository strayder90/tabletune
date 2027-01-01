/** Moving, resizing and measuring on the canvas. Konva itself is replaced by plain elements that keep their props. */
import type {PropsWithChildren, RefObject} from 'react';
import {act, render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import type Konva from 'konva';

import type {DecorElement, DecorType, StructureElement, Table} from '@/types/firestore';
import {isAreaType} from '@/utils/floorAreas';
import type {FloorCanvasProps} from '@modules/floorEditor/types';
import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';
import {StructureLayer} from '@modules/floorEditor/components/StructureLayer';
import {canvasObjects} from '@modules/floorEditor/utils/canvasTools';
import {ART_TONES, DECOR_CATALOG, decorArtwork, isShapeType} from '@modules/floorEditor/utils/decorArtwork';

type Handler = (event: unknown) => void;
interface NodeProps {
    id?: string;
    draggable?: boolean;
    listening?: boolean;
    fill?: string;
    stroke?: string;
    text?: string;
    points?: number[];
    onClick?: Handler;
    onTap?: Handler;
    onDragStart?: Handler;
    onDragMove?: Handler;
    onDragEnd?: Handler;
    onMouseDown?: Handler;
    onMouseMove?: Handler;
    onMouseUp?: Handler;
    onTransformEnd?: () => void;
    sceneFunc?: (context: unknown) => void;
}

const konva = vi.hoisted(() => ({props: new WeakMap<Element, unknown>(), pointer: {x: 0, y: 0}, resized: undefined as unknown, bounds: [] as {kind: string; width: number}[]}));

vi.mock('react-konva', () => {
    const shape = (kind: string) => function ShapeDouble({children, ref, ...props}: PropsWithChildren<{ref?: RefObject<unknown> | ((node: unknown) => void); id?: string; text?: string}>) {
        return <div data-kind={kind} id={props.id} ref={(element) => {
            if (element) konva.props.set(element, props);

            if (typeof ref === 'function') {
                const node = element && {getClientRect: () => ({x: 0, y: -60, width: 60, height: 120})};

                ref(node);

                if (node) konva.bounds.push({kind, width: node.getClientRect().width});
            }

            // Only the object with resize handles and the scene itself hand out their node.
            if (kind === 'Group' && ref && typeof ref !== 'function') ref.current = props.id ? konva.resized : {getChildren: () => []};
        }}>{props.text}{children}</div>;
    };

    return {Stage: shape('Stage'), Layer: shape('Layer'), Group: shape('Group'), Rect: shape('Rect'), Circle: shape('Circle'),
        Ellipse: shape('Ellipse'), Line: shape('Line'), Path: shape('Path'), Shape: shape('Shape'), Text: shape('Text'),
        Transformer: shape('Transformer'), useStrictMode: vi.fn()};
});

/** The part of a Konva node that moving and resizing use. */
class NodeDouble {
    attrs: Record<string, unknown> = {};
    name: string;
    left: number;
    top: number;
    turn: number;
    scales: {x: number; y: number};

    constructor(name: string, left: number, top: number, turn = 0, scales = {x: 1, y: 1}) {
        this.name = name;
        this.left = left;
        this.top = top;
        this.turn = turn;
        this.scales = scales;
    }

    id = () => this.name;
    x = () => this.left;
    y = () => this.top;
    scaleX = () => this.scales.x;
    scaleY = () => this.scales.y;
    getAttr = (name: string) => this.attrs[name];
    setAttrs = (attrs: Record<string, unknown>) => Object.assign(this.attrs, attrs);
    position = ({x, y}: {x: number; y: number}) => {
        this.left = x;
        this.top = y;
    };
    scale = (scales: {x: number; y: number}) => {
        this.scales = scales;
    };
    rotation = (value?: number) => {
        if (value !== undefined) this.turn = value;

        return this.turn;
    };
    at = () => ({x: this.left, y: this.top});
}

const propsOf = (element: Element) => konva.props.get(element) as NodeProps;
const all = (kind: string) => [...document.querySelectorAll(`[data-kind=${kind}]`)].map(propsOf);
const object = (key: string) => propsOf(document.getElementById('canvas-' + key)!);

/** Drops an object at a position and returns the node, which shows where the canvas left it. */
function drop(key: string, x: number, y: number) {
    const node = new NodeDouble('canvas-' + key, x, y);

    act(() => object(key).onDragEnd?.({target: node, currentTarget: node}));

    return node;
}

function resize({left, top, turn, scales}: NodeDouble) {
    Object.assign(konva.resized as NodeDouble, {left, top, turn, scales});
    act(() => all('Transformer')[0].onTransformEnd?.());
}

const decor = (type: DecorElement['type'], rest: Partial<DecorElement> = {}): DecorElement =>
    ({id: type, type, x: 100, y: 100, width: 60, height: 40, rotation: 0, locked: false, ...rest});
const drawnZone = (id: string, x: number, tableIds: string[] = [], rest: Partial<DecorElement> = {}): DecorElement =>
    decor('zone', {id, x, width: 100, height: 100, name: id, zone: {tableIds, visible: true, color: '#6366F1', boundsMode: 'drawn'}, ...rest});
const table = (id: string, positionX: number): Table => ({id, venueId: 'v', floorMapId: 'f', label: id, shape: 'square', capacity: 2,
    positionX, positionY: 120, width: 40, height: 40, rotation: 0, createdAt: '', updatedAt: ''});

const wall: StructureElement = {id: 'w', type: 'wall', x: 0, y: 300, width: 200, height: 10, rotation: 0, color: '#888888', layer: 1, locked: false};

beforeEach(() => {
    konva.resized = new NodeDouble('resized', 0, 0);
    konva.pointer = {x: 0, y: 0};
});

describe('furniture and shapes on the canvas', () => {
    function setup(elements: DecorElement[], props: Partial<React.ComponentProps<typeof StructureLayer>> = {}) {
        const on = {select: vi.fn(), change: vi.fn(), group: vi.fn()};

        render(<StructureLayer elements={[]} decor={elements} editor onChange={vi.fn()} onDecorSelect={on.select} onDecorChange={on.change}
            onGroupMove={on.group} roomWidth={600} roomHeight={400} snapStep={20} {...props}/>);

        return on;
    }

    test('selects an object, and drops it on the grid inside the floor', () => {
        const {select, change} = setup([decor('sofa')]);

        act(() => object('decor:sofa').onClick?.({}));
        expect(select).toHaveBeenCalledWith('sofa');
        drop('decor:sofa', 133, 171);
        expect(change).toHaveBeenLastCalledWith('sofa', {x: 140, y: 180});
        expect(drop('decor:sofa', 900, -50).at()).toEqual({x: 540, y: 0});
        expect(change).toHaveBeenLastCalledWith('sofa', {x: 540, y: 0});
    });

    test('moves the whole selection when one of its objects is dropped, and waits for the new positions', () => {
        const {change, group} = setup([decor('sofa'), decor('chair', {x: 300})], {multiSelectedKeys: ['decor:sofa', 'decor:chair']});

        expect(drop('decor:sofa', 200, 200).at()).toEqual({x: 100, y: 100});
        expect(group).toHaveBeenCalledExactlyOnceWith('decor:sofa', 200, 200);
        expect(change).not.toHaveBeenCalled();
        expect(all('Transformer')).toEqual([]);
    });

    test('cannot move a locked object', () => {
        const {change} = setup([decor('sofa', {locked: true})]);

        expect(object('decor:sofa').draggable).toBe(false);
        drop('decor:sofa', 0, 0);
        expect(change).not.toHaveBeenCalled();
    });

    test('selects nothing in a preview', () => {
        const {select} = setup([decor('sofa')], {editor: false});

        act(() => object('decor:sofa').onClick?.({}));
        expect(select).not.toHaveBeenCalled();
        expect(object('decor:sofa').listening).toBe(false);
    });

    test('resizes and turns with the handles, and puts back what does not fit', () => {
        const {change} = setup([decor('sofa')], {selectedDecorId: 'sofa'});

        resize(new NodeDouble('', 100, 100, 0, {x: 2, y: 1.5}));
        expect(change).toHaveBeenLastCalledWith('sofa', {x: 100, y: 100, width: 120, height: 60, rotation: 0});
        resize(new NodeDouble('', 200, 200, -90));
        expect(change).toHaveBeenLastCalledWith('sofa', expect.objectContaining({width: 60, height: 40, rotation: 270}));
        change.mockClear();
        resize(new NodeDouble('', 0, 0, 10, {x: 50, y: 1}));
        expect(change).not.toHaveBeenCalled();
        const node = konva.resized as NodeDouble;

        expect([node.at(), node.turn, node.scales]).toEqual([{x: 100, y: 100}, 0, {x: 1, y: 1}]);
    });

    test('moves one corner of a polygon, within its box', () => {
        const {change} = setup([decor('shapePolygon', {width: 100, height: 100, points: [0, 0, 100, 0, 50, 100]})], {selectedDecorId: 'shapePolygon'});
        const corners = all('Circle');
        const event = {target: new NodeDouble('', 70, 250), cancelBubble: false};

        expect(corners).toHaveLength(3);
        act(() => corners[2].onDragEnd?.(event));
        expect(change).toHaveBeenCalledExactlyOnceWith('shapePolygon', {points: [0, 0, 100, 0, 70, 100]});
        // Otherwise the polygon itself would be dropped there too.
        expect(event.cancelBubble).toBe(true);
    });

    test('draws every kind of shape, and the text of those that have one', () => {
        setup([decor('shapeRectangle'), decor('shapeCircle'), decor('shapeLine'), decor('shapeText', {name: 'Way out'}), decor('shapeDirection')]);
        expect(screen.getByText('Way out')).toBeInTheDocument();
        expect(screen.getByText('N')).toBeInTheDocument();
        expect(all('Ellipse')).toHaveLength(1);
        expect(all('Line').map(({points}) => points)).toContainEqual([0, 20, 60, 20]);
    });
});

describe('how the objects are drawn', () => {
    const layer = (props: Partial<React.ComponentProps<typeof StructureLayer>>) => <StructureLayer elements={[]} editor onChange={vi.fn()}
        onDecorChange={vi.fn()} roomWidth={600} roomHeight={400} snapStep={20} {...props}/>;

    /** A screen that writes down every shape and the colour it gets. */
    function paper() {
        const painted: unknown[] = [];
        const state = {open: 0};
        const colours: string[] = [];
        const screen = {
            getTransform: () => ({a: 50, b: 0, c: 0, d: 50}), scale: vi.fn(), translate: vi.fn(), beginPath: vi.fn(), lineTo: vi.fn(),
            roundRect: vi.fn(), ellipse: vi.fn(), strokeStyle: '', fillStyle: '' as unknown, shadowBlur: 0,
            createLinearGradient: () => ({addColorStop: (_at: number, colour: string) => colours.push(colour)}),
            save: () => {state.open += 1;}, restore: () => {state.open -= 1;},
            fill: () => painted.push('fill'), stroke: () => painted.push(screen.strokeStyle),
        };

        return {screen, painted, colours, state};
    }

    test.each(Object.keys(DECOR_CATALOG).filter((type) => !isShapeType(type as DecorElement['type']) && !isAreaType(type as DecorElement['type'])) as DecorType[])(
        'a %s has all its parts, in the colours of its thumbnail', (type) => {
            vi.stubGlobal('Path2D', class {});
            render(layer({decor: [decor(type)]}));
            const {screen: canvas, painted, colours, state} = paper();
            const parts = decorArtwork(type);

            all('Shape')[0].sceneFunc!({_context: canvas});
            vi.unstubAllGlobals();

            expect(painted).toHaveLength(parts.length);
            expect(painted.filter((kind) => kind !== 'fill')).toEqual(parts.flatMap((part) => part.kind === 'line' ? [part.color] : []));
            expect(colours).toEqual(parts.flatMap((part) => part.kind === 'line' ? [] : ART_TONES[part.tone]));
            // Or the shadow of one part would fall on everything that is drawn after it.
            expect(state.open).toBe(0);
        });

    test('a tap selects furniture, walls and zones like a click does, and nothing in a preview', () => {
        const on = {decor: vi.fn(), structure: vi.fn()};
        const objects = {elements: [wall], decor: [decor('sofa'), drawnZone('bar', 300)], onSelect: on.structure, onDecorSelect: on.decor};
        const {rerender} = render(layer(objects));
        const tap = () => ['structure:w', 'decor:sofa', 'decor:bar'].forEach((key) => act(() => object(key).onTap?.({})));

        tap();
        expect(on.structure.mock.calls).toEqual([['w']]);
        expect(on.decor.mock.calls).toEqual([['sofa'], ['bar']]);
        rerender(layer({...objects, editor: false}));
        act(() => object('structure:w').onClick?.({}));
        tap();
        expect(on.structure).toHaveBeenCalledOnce();
        expect(on.decor).toHaveBeenCalledTimes(2);
    });

    test('a wall that moves with other objects goes back until the whole move is saved', () => {
        const group = vi.fn();
        const change = vi.fn();

        render(layer({elements: [wall], decor: [decor('sofa')], multiSelectedKeys: ['structure:w', 'decor:sofa'], onGroupMove: group, onChange: change}));
        expect(drop('structure:w', 139, 90).at()).toEqual({x: 0, y: 300});
        expect(group).toHaveBeenCalledExactlyOnceWith('structure:w', 140, 100);
        expect(change).not.toHaveBeenCalled();
    });

    test('dropping the end of a wall does not move the wall itself', () => {
        const change = vi.fn();
        const end = new NodeDouble('', 150, 5);

        render(layer({elements: [wall], onChange: change}));
        act(() => object('structure:w').onDragEnd?.({target: end, currentTarget: new NodeDouble('canvas-structure:w', 0, 300)}));
        expect(change).not.toHaveBeenCalled();
    });

    test('the swing of a door does not make the box larger that resizes it', () => {
        konva.bounds.length = 0;
        render(layer({elements: [{id: 'door', type: 'door', x: 0, y: 0, width: 60, height: 10, rotation: 0, color: '#ffffff'}] as never}));
        expect(konva.bounds).toContainEqual({kind: 'Path', width: 0});
    });

    test('a locked object that is chosen has an outline, because it has no handles', () => {
        render(layer({decor: [decor('sofa', {locked: true}), decor('chair', {x: 300})], selectedDecorId: 'sofa'}));
        expect(all('Rect').filter(({stroke}) => stroke === '#5B8CFF')).toHaveLength(1);
        expect(all('Transformer')).toEqual([]);
    });

    test('dragging a corner of a polygon does not start dragging the polygon', () => {
        render(layer({decor: [decor('shapePolygon', {points: [0, 0, 100, 0, 50, 100]})], selectedDecorId: 'shapePolygon'}));
        const event = {cancelBubble: false};

        act(() => all('Circle')[0].onDragStart?.(event));
        expect(event.cancelBubble).toBe(true);
    });

    test('a zone that is chosen stands out, and has a name even when it was never given one', () => {
        const zone = drawnZone('bar', 100, [], {name: undefined});

        render(layer({decor: [zone], selectedDecorId: 'bar'}));
        expect(screen.getByText('New zone')).toBeInTheDocument();
        expect(all('Rect').some(({stroke}) => stroke === '#5B8CFF')).toBe(true);
    });

    test('a zone without a place of its own can still be chosen, unless it is hidden', () => {
        const select = vi.fn();
        const waiting = decor('zone', {id: 'bar', name: 'Bar', zone: {tableIds: [], visible: true, color: '#6366F1'}});
        const {rerender} = render(layer({decor: [waiting], onDecorSelect: select, selectedDecorId: 'bar'}));

        act(() => object('decor:bar').onTap?.({}));
        expect(select).toHaveBeenCalledExactlyOnceWith('bar');
        expect(screen.getByText('Bar')).toBeInTheDocument();
        rerender(layer({decor: [{...waiting, zone: {...waiting.zone!, visible: false}}]}));
        expect(screen.queryByText('Bar')).not.toBeInTheDocument();
    });
});

describe('zones on the canvas', () => {
    function setup(zones: DecorElement[]) {
        const on = {select: vi.fn(), change: vi.fn()};

        render(<StructureLayer elements={[]} decor={zones} tableData={[table('a', 130), table('b', 330)]} editor onChange={vi.fn()} selectedDecorId='bar'
            onDecorSelect={on.select} onDecorChange={on.change} roomWidth={600} roomHeight={400} snapStep={20}/>);

        return on;
    }

    test('takes over the tables of the place a drawn zone is moved to', () => {
        const {change, select} = setup([drawnZone('bar', 100, ['a'])]);

        drop('decor:bar', 300, 100);
        expect(change).toHaveBeenCalledExactlyOnceWith('bar', expect.objectContaining({x: 300, y: 100, zone: expect.objectContaining({tableIds: ['b']})}));
        act(() => object('decor:bar').onClick?.({}));
        expect(select).toHaveBeenCalledWith('bar');
    });

    test('turns red over another zone and goes back when it is dropped there', () => {
        const {change} = setup([drawnZone('bar', 100, ['a']), drawnZone('terrace', 300, ['b'])]);
        const node = new NodeDouble('canvas-decor:bar', 250, 80);
        const fills = () => all('Rect').map(({fill}) => fill);

        expect(fills()).not.toContain('#EF4444');
        act(() => object('decor:bar').onDragMove?.({target: node}));
        expect(fills()).toContain('#EF4444');
        expect(drop('decor:bar', 250, 80).at()).toEqual({x: 100, y: 100});
        expect(change).not.toHaveBeenCalled();
        expect(fills()).not.toContain('#EF4444');
    });

    test('moves only a selected, unlocked zone that was drawn by hand', () => {
        setup([drawnZone('bar', 100, [], {locked: true}), drawnZone('terrace', 300)]);
        expect(object('decor:bar').draggable).toBe(false);
        expect(object('decor:terrace').draggable).toBe(false);
    });

    test('leaves out a hidden zone', () => {
        const hidden = drawnZone('bar', 100);

        setup([{...hidden, zone: {...hidden.zone!, visible: false}}, drawnZone('terrace', 300)]);
        expect(document.getElementById('canvas-decor:bar')).toBeNull();
        expect(screen.getByText('terrace')).toBeInTheDocument();
    });
});

describe('the canvas around the objects', () => {
    const chairs = [decor('chair', {id: 'a'}), decor('chair', {id: 'b', x: 300, y: 200}), decor('chair', {id: 'c', x: 480, y: 340})];

    function setup(props: Partial<FloorCanvasProps> = {}) {
        const nodes = [...chairs.map(({id, x, y}) => new NodeDouble('canvas-decor:' + id, x, y)), new NodeDouble('canvas-structure:w', 0, 300)];
        const stage = {findOne: (matches: (node: NodeDouble) => boolean) => nodes.find(matches), draggable: vi.fn(), width: vi.fn(), height: vi.fn(),
            getPointerPosition: () => konva.pointer, getRelativePointerPosition: () => konva.pointer};

        render(<FloorCanvas editor venueId='venue' eventId='' gridStep={20} decorElements={chairs} guideObjects={canvasObjects([], [], chairs)}
            onDecorChange={vi.fn()} onStructureChange={vi.fn()} canvasViewportRef={{current: {scale: 1, position: {x: 0, y: 0}, containerSize: {width: 600, height: 400}}}}
            panBoundsConfig={{roomWidth: 600, roomHeight: 400, padding: 50}} roomWidth={600} roomHeight={400}
            stageRef={{current: stage as unknown as Konva.Stage}} canvasContainerRef={vi.fn()} containerWidth={600} containerHeight={400}
            scale={2} position={{x: 100, y: 0}} handleWheel={vi.fn()} handleDragStart={vi.fn()} handleDragEnd={vi.fn()}
            isDragging={false} transformRef={{current: {x: 0, y: 0, scale: 1}}} commitTransform={vi.fn()} {...props}/>);

        return {node: (key: string) => nodes.find(({name}) => name === 'canvas-' + key)!, stage: () => all('Stage')[0]};
    }

    /** The lines and rectangles that the guide layer draws right now. */
    function drawnGuides() {
        const lines: number[][] = [];
        const draw = (...values: number[]) => lines.push(values);

        all('Shape').at(-1)!.sceneFunc!({beginPath: vi.fn(), stroke: vi.fn(), setAttr: vi.fn(), fillRect: vi.fn(), moveTo: draw, lineTo: draw, strokeRect: draw});

        return lines;
    }

    test('lines a dragged object up with another one and shows the guide until it is dropped', () => {
        const {node, stage} = setup();
        const target = node('decor:a');

        act(() => stage().onDragStart?.({target}));
        target.position({x: 299, y: 100});
        act(() => stage().onDragMove?.({target}));
        expect(target.at()).toEqual({x: 300, y: 100});
        expect(drawnGuides()).toEqual([[300, 100], [300, 240]]);
        target.position({x: 100, y: 201});
        act(() => stage().onDragMove?.({target}));
        expect(target.at()).toEqual({x: 100, y: 200});
        expect(drawnGuides()).toEqual([[100, 200], [360, 200]]);
        act(() => stage().onDragEnd?.({target}));
        expect(drawnGuides()).toEqual([]);
    });

    test('drags a group along inside the floor and puts it back until the move is saved', () => {
        const {node, stage} = setup({dragObjects: () => canvasObjects([], [], chairs.slice(0, 2))});
        const target = node('decor:a');

        act(() => stage().onDragStart?.({target}));
        target.position({x: 700, y: 100});
        act(() => stage().onDragMove?.({target}));
        expect([target.at(), node('decor:b').at()]).toEqual([{x: 340, y: 100}, {x: 540, y: 200}]);
        act(() => stage().onDragEnd?.({target}));
        expect([target.at(), node('decor:b').at()]).toEqual([{x: 100, y: 100}, {x: 300, y: 200}]);
    });

    test('lets a single wall join other walls without guides', () => {
        const {node, stage} = setup({structureElements: [wall], guideObjects: canvasObjects([], [wall], chairs)});
        const target = node('structure:w');

        act(() => stage().onDragStart?.({target}));
        target.position({x: 299, y: 300});
        act(() => stage().onDragMove?.({target}));
        expect(target.at()).toEqual({x: 299, y: 300});
        expect(drawnGuides()).toEqual([]);
    });

    test('shows the rectangle while objects are being selected', () => {
        const {stage} = setup({onMarquee: vi.fn()});

        konva.pointer = {x: 200, y: 150};
        act(() => stage().onMouseDown?.({evt: {button: 0}, target: 'stage', currentTarget: 'stage'}));
        konva.pointer = {x: 50, y: 20};
        act(() => stage().onMouseMove?.({evt: {buttons: 1}}));
        expect(drawnGuides()).toEqual([[50, 20, 150, 130]]);
        act(() => stage().onMouseUp?.({}));
        expect(drawnGuides()).toEqual([]);
    });

    test.each([[true, '#EF4444'], [false, '#6366F1']])('shows whether a zone may be drawn there (blocked: %s)', (blocked, color) => {
        const {stage} = setup({zoneDrawing: true, inspectZoneDraw: () => blocked});

        konva.pointer = {x: 10, y: 10};
        act(() => stage().onMouseDown?.({}));
        konva.pointer = {x: 90, y: 60};
        act(() => stage().onMouseMove?.({evt: {buttons: 1}}));
        expect(all('Rect').map(({fill}) => fill)).toContain(color);
    });

    test('measures from click to click and names the distance', () => {
        const onMeasurePoint = vi.fn();
        const onCanvasClick = vi.fn();
        const {stage} = setup({measureMode: true, measurePoints: [{x: 0, y: 0}, {x: 30, y: 40}], onMeasurePoint, onCanvasClick});

        expect(screen.getByText('50.0 units')).toBeInTheDocument();
        konva.pointer = {x: 7, y: 9};
        act(() => stage().onClick?.({target: 'stage', currentTarget: 'stage'}));
        expect(onMeasurePoint).toHaveBeenCalledExactlyOnceWith({x: 7, y: 9});
        expect(onCanvasClick).not.toHaveBeenCalled();
    });

    test('reports where the mouse is on the floor, but not while something is dragged', () => {
        const onMouseMove = vi.fn();
        const {stage} = setup({onMouseMove});

        konva.pointer = {x: 300, y: 51};
        act(() => stage().onMouseMove?.({evt: {buttons: 0}}));
        expect(onMouseMove).toHaveBeenCalledExactlyOnceWith({x: 100, y: 26});
        act(() => stage().onMouseMove?.({evt: {buttons: 1}}));
        expect(onMouseMove).toHaveBeenCalledOnce();
    });

    test('moves and resizes nothing while the floor is being panned', () => {
        setup({panMode: true, selectedDecorId: 'a', onDecorSelect: vi.fn()});
        expect(object('decor:a').draggable).toBe(false);
        expect(all('Transformer')).toEqual([]);
    });

    test('outlines objects that stand on each other', () => {
        setup({collisions: [{key: 'table:a', box: {left: 0, top: 0, width: 10, height: 10}, points: [0, 0, 10, 0, 10, 10]}]});
        expect(all('Line').map(({points}) => points)).toContainEqual([0, 0, 10, 0, 10, 10]);
    });
});
