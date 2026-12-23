import type {PropsWithChildren} from 'react';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import type Konva from 'konva';

import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';

type TouchHandler = (event: {evt: {touches: unknown[]}}) => void;
interface StageProps {
    onMouseDown: () => void;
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

function setup(zoneDrawing = false, invalid = false) {
    const onDrawStructure = vi.fn();
    const onZoneDraw = vi.fn();
    const onCanvasClick = vi.fn();
    const transformRef = {current: {x: 0, y: 0, scale: 1}};
    const stageRef = {current: {draggable: vi.fn(), getRelativePointerPosition: () => konva.pointer,
        x: vi.fn(), y: vi.fn(), scaleX: vi.fn(), scaleY: vi.fn(), batchDraw: vi.fn(), width: vi.fn(), height: vi.fn(),
    } as unknown as Konva.Stage};

    render(<FloorCanvas editor zoneDrawing={zoneDrawing} inspectZoneDraw={() => invalid} onZoneDraw={onZoneDraw}
        drawStructureType={zoneDrawing ? undefined : 'wall'} onDrawStructure={onDrawStructure} onCanvasClick={onCanvasClick} eventId='' gridStep={8}
        canvasViewportRef={{current: {scale: 1, position: {x: 0, y: 0}, containerSize: {width: 800, height: 600}}}}
        panBoundsConfig={{roomWidth: 900, roomHeight: 600, padding: 50}} roomWidth={900} roomHeight={600}
        stageRef={stageRef} canvasContainerRef={vi.fn()} containerWidth={800} containerHeight={600}
        scale={1} position={{x: 0, y: 0}} handleWheel={vi.fn()} handleDragStart={vi.fn()} handleDragEnd={vi.fn()}
        isDragging={false} transformRef={transformRef} commitTransform={vi.fn()}/>);

    return {onDrawStructure, onZoneDraw, onCanvasClick, transformRef};
}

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
