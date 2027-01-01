import {act, render, screen} from '@testing-library/react';
import {createRef} from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import type {EditorCanvasHandle} from '@modules/floorEditor/components/EditorCanvas';
import type {FloorCanvasProps} from '@modules/floorEditor/types';
import EditorCanvas from '@modules/floorEditor/components/EditorCanvas';
import {createLiveValue} from '@modules/floorEditor/hooks/useLiveValue';

const mocks = vi.hoisted(() => ({
    size: {width: 800, height: 600, held: false, ref: () => {}, holdWidth: vi.fn()},
    onZoom: undefined as ((relative: number) => void) | undefined,
}));

vi.mock('@modules/floorEditor/components/FloorCanvas', () => ({default: () => <div data-testid='canvas'/>}));
vi.mock('@modules/floorEditor/hooks/useContainerSize', () => ({useContainerSize: () => mocks.size}));
vi.mock('@modules/floorEditor/hooks/useCanvasZoom', () => ({
    useCanvasZoom: (...args: unknown[]) => {
        mocks.onZoom = args.at(-1) as typeof mocks.onZoom;

        return {scale: 2, position: {x: 100, y: 50}, relativeZoom: 25, transformRef: {current: {x: 100, y: 50, scale: 2}}};
    },
}));

const room = {roomWidth: 900, roomHeight: 600, panBoundsConfig: {roomWidth: 900, roomHeight: 600, padding: 50}, venueId: 'v', eventId: '', gridStep: 20} as FloorCanvasProps;

function setup() {
    const zoomPercent = createLiveValue(100);
    const handle = createRef<EditorCanvasHandle>();
    const canvas = (level: number) => <EditorCanvas {...room} ref={handle} level={level} zoomPercent={zoomPercent}/>;
    const {rerender} = render(canvas(1));

    return {zoomPercent, handle, frame: () => screen.getByTestId('canvas').parentElement!, again: () => rerender(canvas(2))};
}

describe('the canvas of the editor', () => {
    beforeEach(() => {
        mocks.size = {...mocks.size, held: false};
    });

    test('reports the zoom when it opens and on every step of the wheel', () => {
        const {zoomPercent} = setup();

        expect(zoomPercent.get()).toBe(125);
        act(() => mocks.onZoom!(-40));
        expect(zoomPercent.get()).toBe(60);
    });

    test('turns a place on the screen into a place on the floor', () => {
        const {handle} = setup();

        expect(handle.current!.toFloor(300, 250)).toEqual({x: 100, y: 100});
        expect(handle.current!.center()).toEqual({x: 150, y: 125});
    });

    test('passes on that a side panel starts to move', () => {
        const {handle} = setup();

        handle.current!.holdWidth(500, 200);
        expect(mocks.size.holdWidth).toHaveBeenCalledExactlyOnceWith(500, 200);
    });

    test('keeps one size in the middle of the space while a side panel moves', () => {
        const {frame, again} = setup();

        expect(frame().style.width).toBe('');
        mocks.size = {...mocks.size, held: true};
        again();
        expect(frame().style.width).toBe('800px');
        expect(frame().style.marginLeft).toContain('400px');
    });
});
