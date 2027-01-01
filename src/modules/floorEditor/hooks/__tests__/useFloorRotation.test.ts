import {act, renderHook} from '@testing-library/react';
import {afterEach, expect, test, vi} from 'vitest';

import {useFloorRotation} from '@modules/floorEditor/hooks/useFloorRotation';
import {useFloorMapViewport} from '@modules/floorEditor/hooks/useFloorMapViewport';
import {floorTransform} from '@modules/floorEditor/utils/viewRotation';
import {computeFitTransform} from '@modules/floorEditor/utils/canvasGestures';

const session = vi.hoisted(() => ({mobile: true, uid: 'one'}));

vi.mock('@mui/material', () => ({useMediaQuery: () => session.mobile}));
vi.mock('@redux/hooks', () => ({useAppSelector: () => ({uid: session.uid})}));
vi.mock('@modules/floorEditor/hooks/useContainerSize', () => ({useContainerSize: () => ({width: 402, height: 650})}));

afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    session.mobile = true;
    session.uid = 'one';
});

test('auto fit uses measured space and ignores small gains, without writing a preference', () => {
    const {result, rerender} = renderHook(([w, h, height]) => useFloorRotation('map', 1, w, h, 390, height),
        {initialProps: [1000, 700, 650]});

    expect(result.current.rotation).toBe(90);
    rerender([1000, 900, 650]);
    expect(result.current.rotation).toBe(0);
    rerender([1000, 700, 310]);
    expect(result.current.rotation).toBe(0);
    rerender([700, 1000, 650]);
    expect(result.current.rotation).toBe(0);
    expect(localStorage.length).toBe(0);
});

test('each user, map and level remembers even an explicit zero and desktop ignores the choice', () => {
    const {result, rerender, unmount} = renderHook(({id, level}) => useFloorRotation(id, level, 1000, 700, 390, 650),
        {initialProps: {id: 'main', level: 1}});

    for (const angle of [180, 270, 0]) {
        act(() => result.current.rotate?.());
        expect(result.current.rotation).toBe(angle);
    }
    rerender({id: 'main', level: 2});
    expect(result.current.rotation).toBe(90);
    act(() => result.current.rotate?.());
    rerender({id: 'terrace', level: 2});
    expect(result.current.rotation).toBe(90);
    session.uid = 'two';
    rerender({id: 'main', level: 2});
    expect(result.current.rotation).toBe(90);
    session.uid = 'one';
    rerender({id: 'main', level: 2});
    expect(result.current.rotation).toBe(180);
    session.mobile = false;
    rerender({id: 'main', level: 2});
    expect(result.current.rotation).toBe(0);
    expect(result.current.rotate).toBeUndefined();
    unmount();
    session.mobile = true;
    expect(renderHook(() => useFloorRotation('main', 1, 1000, 700, 390, 650)).result.current.rotation).toBe(0);
});

test('bad or unavailable device storage never stops rotation', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValueOnce('45').mockImplementation(() => {throw new Error('blocked');});
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {throw new Error('blocked');});
    const {result, rerender} = renderHook((id) => useFloorRotation(id, 1, 1000, 700, 390, 650), {initialProps: 'first'});

    expect(result.current.rotation).toBe(90);
    rerender('another');
    expect(result.current.rotation).toBe(90);
    act(() => result.current.rotate?.());
    expect(result.current.rotation).toBe(180);
});

test('the operational camera fits the turned bounds and recenter keeps the chosen angle', () => {
    const {result} = renderHook(() => useFloorMapViewport(1000, 700, 'main', 1));

    expect(result.current.viewport.panBoundsConfig).toMatchObject({roomWidth: 700, roomHeight: 1000});
    expect(result.current.viewport.scale).toBeCloseTo(386 / 700);
    act(() => result.current.rotate?.());
    act(() => result.current.fitToScreen());
    expect(result.current.viewport.viewRotation).toBe(180);
    expect(result.current.viewport.panBoundsConfig).toMatchObject({roomWidth: 1000, roomHeight: 700});
    expect(result.current.viewport.scale).toBeCloseTo(386 / 1000);
});

test('the room fits with 8px edges even below the usual minimum zoom', () => {
    const fit = computeFitTransform({width: 316, height: 616}, {width: 4000, height: 8000}, 8);

    expect(fit).toEqual({x: 8, y: 8, scale: 0.075});
    expect(floorTransform(0, 1000, 700)).toEqual({rotation: 0, offsetX: 0, offsetY: 0});
    expect(floorTransform(90, 1000, 700)).toEqual({rotation: 90, offsetX: 0, offsetY: 700});
    expect(floorTransform(180, 1000, 700)).toEqual({rotation: 180, offsetX: 1000, offsetY: 700});
    expect(floorTransform(270, 1000, 700)).toEqual({rotation: 270, offsetX: 1000, offsetY: 0});
});

test('nothing can be turned before there is a floor, a place to draw it and somebody to remember it for', () => {
    const turn = (id: string | undefined, width: number) => renderHook(() => useFloorRotation(id, 1, 1000, 700, width, 650)).result.current.rotate;

    expect([turn(undefined, 390), turn('main', 0)]).toEqual([undefined, undefined]);
    session.uid = '';
    expect(turn('main', 390)).toBeUndefined();
});
