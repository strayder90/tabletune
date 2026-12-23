import type {PropsWithChildren} from 'react';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import type Konva from 'konva';

import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';

type TouchHandler = (event: {evt: {touches: unknown[]}}) => void;
interface StageProps {
    draggable: boolean;
    onMouseDown: (event?: unknown) => void;
    onMouseUp: () => void;
    onTouchStart: TouchHandler;
    onTouchMove: TouchHandler;
    onTouchEnd: TouchHandler;
    onTap: (event: {target: unknown; currentTarget: unknown}) => void;
}

const konva = vi.hoisted(() => ({stage: {} as unknown, pointer: {x: 0, y: 0}}));

vi.mock('react-konva', () => ({
    Stage: ({children, ...props}: PropsWithChildren) => {
        konva.stage = props;

        return <div>{children}</div>;
    },
    Group: ({children}: PropsWithChildren) => <div>{children}</div>,
    Layer: ({children}: PropsWithChildren) => <div>{children}</div>,
    Line: () => <span data-testid='wall-guide'/>,
    Shape: () => null, Rect: () => null,
    useStrictMode: vi.fn(),
}));

const stage = () => konva.stage as StageProps;
const fingers = (count: number) => ({evt: {touches: Array.from({length: count})}});

function setup(zoneDrawing = false, invalid = false, selecting = false) {
    const onDrawStructure = vi.fn();
    const onZoneDraw = vi.fn();
    const onMarquee = vi.fn();
    const onCanvasClick = vi.fn();
    const transformRef = {current: {x: 0, y: 0, scale: 1}};
    const startDrag = vi.fn();
    const stageRef = {current: {draggable: vi.fn(), startDrag, getRelativePointerPosition: () => konva.pointer,
        x: vi.fn(), y: vi.fn(), scaleX: vi.fn(), scaleY: vi.fn(), setAttrs: vi.fn(), getLayers: () => [], batchDraw: vi.fn(), width: vi.fn(), height: vi.fn(),
    } as unknown as Konva.Stage};

    render(<FloorCanvas editor zoneDrawing={zoneDrawing} inspectZoneDraw={() => invalid} onZoneDraw={onZoneDraw}
        onMarquee={selecting ? onMarquee : undefined}
        drawStructureType={zoneDrawing || selecting ? undefined : 'wall'} onDrawStructure={onDrawStructure} onCanvasClick={onCanvasClick} eventId='' gridStep={8}
        canvasViewportRef={{current: {scale: 1, position: {x: 0, y: 0}, containerSize: {width: 800, height: 600}}}}
        panBoundsConfig={{roomWidth: 900, roomHeight: 600, padding: 50}} roomWidth={900} roomHeight={600}
        stageRef={stageRef} canvasContainerRef={vi.fn()} containerWidth={800} containerHeight={600}
        scale={1} position={{x: 0, y: 0}} handleWheel={vi.fn()} handleDragStart={vi.fn()} handleDragEnd={vi.fn()}
        isDragging={false} transformRef={transformRef} commitTransform={vi.fn()}/>);

    return {onDrawStructure, onZoneDraw, onMarquee, onCanvasClick, transformRef, startDrag};
}

describe('drag selection', () => {
    const press = (button: number, target = 'stage') => act(() => stage().onMouseDown({evt: {button}, target, currentTarget: 'stage'}));

    it('selects an area from the empty canvas, also when released outside it, and leaves clicks alone', () => {
        const {onMarquee} = setup(false, false, true);

        expect(stage().draggable).toBe(false);
        konva.pointer = {x: 150, y: 120};
        press(0);
        act(() => stage().onMouseUp());
        expect(onMarquee).not.toHaveBeenCalled();
        press(0);
        konva.pointer = {x: 30, y: 40};
        fireEvent.mouseUp(window);
        expect(onMarquee).toHaveBeenCalledExactlyOnceWith({x: 30, y: 40, width: 120, height: 80});
    });

    it('pans instead of selecting with the middle button', () => {
        const {onMarquee, startDrag} = setup(false, false, true);

        press(1);
        konva.pointer = {x: 500, y: 500};
        fireEvent.mouseUp(window);
        expect(startDrag).toHaveBeenCalledOnce();
        expect(onMarquee).not.toHaveBeenCalled();
    });

    it.each([['an object', 0, 'table'], ['the right button', 2, 'stage']])('does not start from %s', (_, button, target) => {
        const {onMarquee} = setup(false, false, true);

        konva.pointer = {x: 0, y: 0};
        press(button, target);
        konva.pointer = {x: 100, y: 100};
        fireEvent.mouseUp(window);
        expect(onMarquee).not.toHaveBeenCalled();
    });
});

describe('drawing zone boundaries', () => {
    it('sends a normalized rectangle on release and ignores clicks', () => {
        const {onZoneDraw} = setup(true);

        konva.pointer = {x: 150, y: 120};
        act(() => stage().onMouseDown());
        konva.pointer = {x: 30, y: 40};
        act(() => stage().onMouseUp());
        expect(onZoneDraw).toHaveBeenCalledExactlyOnceWith({x: 30, y: 40, width: 120, height: 80});

        act(() => {stage().onMouseDown(); stage().onMouseUp();});
        expect(onZoneDraw).toHaveBeenCalledOnce();
    });
});

describe('drawing walls by touch', () => {
    beforeEach(() => {
        konva.pointer = {x: 0, y: 0};
    });

    it('draws with one finger without panning the floor', () => {
        const {onDrawStructure, transformRef} = setup();
        const container = screen.getByTestId('floor-canvas-container');

        konva.pointer = {x: 20, y: 30};
        act(() => stage().onTouchStart(fingers(1)));
        fireEvent.touchStart(container, {touches: [{clientX: 20, clientY: 30}]});
        konva.pointer = {x: 220, y: 30};
        act(() => stage().onTouchMove(fingers(1)));
        fireEvent.touchMove(container, {touches: [{clientX: 220, clientY: 30}]});
        expect(screen.getByTestId('wall-guide')).toBeInTheDocument();
        act(() => stage().onTouchEnd(fingers(0)));

        expect(onDrawStructure).toHaveBeenCalledExactlyOnceWith({x: 20, y: 30}, {x: 220, y: 30});
        expect(transformRef.current).toEqual({x: 0, y: 0, scale: 1});
    });

    it('keeps the new wall selected when the release also counts as a tap', async () => {
        const {onDrawStructure, onCanvasClick} = setup();
        const background = {target: 'stage', currentTarget: 'stage'};

        act(() => stage().onTouchStart(fingers(1)));
        act(() => stage().onTouchEnd(fingers(0)));
        stage().onTap(background);
        expect(onDrawStructure).toHaveBeenCalledOnce();
        expect(onCanvasClick).not.toHaveBeenCalled();

        await new Promise((resolve) => setTimeout(resolve));
        stage().onTap(background);
        expect(onCanvasClick).toHaveBeenCalledOnce();
    });

    it('abandons the wall when a second finger starts a pinch', () => {
        const {onDrawStructure} = setup();

        act(() => stage().onTouchStart(fingers(1)));
        act(() => stage().onTouchStart(fingers(2)));
        act(() => stage().onTouchEnd(fingers(1)));

        expect(onDrawStructure).not.toHaveBeenCalled();
    });
});
