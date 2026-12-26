import type {ReactNode} from 'react';
import {act, renderHook} from '@testing-library/react';
import {MemoryRouter, useLocation} from 'react-router-dom';
import {describe, expect, test} from 'vitest';

import type {FloorMap, Table} from '@/types/firestore';
import {useEventZoneLayout} from '@modules/floorEditor/hooks/useEventZoneLayout';

const layout = {
    canvasWidth: 900, canvasHeight: 700, gridStep: 20, backgroundColor: '#333333',
    structureElements: [], decorElements: [], objectOrder: ['table:0'],
    secondLevel: {canvasWidth: 400, canvasHeight: 800, gridStep: 10, backgroundColor: '#ffffff',
        structureElements: [], decorElements: [], objectOrder: ['table:1']},
    tables: [
        {id: 'lower', label: 'T1', shape: 'square', capacity: 4, positionX: 100, positionY: 100, width: 60, height: 60, rotation: 0},
        {id: 'upper', label: 'T2', shape: 'square', capacity: 4, positionX: 100, positionY: 100, width: 60, height: 60, rotation: 0, level: 2},
    ],
};

describe('event floor levels', () => {
    test('opens the target table level from a snapshot even without the live floor', () => {
        const wrapper = ({children}: {children: ReactNode}) => <MemoryRouter initialEntries={['/floor?highlight=upper&date=2026-06-10']}>{children}</MemoryRouter>;
        const {result} = renderHook(() => ({...useEventZoneLayout(JSON.stringify(layout), 'venue', 'floor', undefined, undefined, 'upper'),
            location: useLocation()}), {wrapper});

        expect(result.current.level).toBe(2);
        expect(result.current.tables?.map(({id}) => id)).toEqual(['upper']);
        expect(result.current.canvasProps).toMatchObject({roomWidth: 400, roomHeight: 800, objectOrder: ['table:upper']});
        act(() => result.current.setLevel(1));
        expect(result.current.tables?.map(({id}) => id)).toEqual(['lower']);
        expect(result.current.location.search).toContain('date=2026-06-10');
        expect(result.current.location.search).toContain('level=1');
    });

    test('does not expose a live second level for an older single-level snapshot', () => {
        const {secondLevel: _secondLevel, ...oldLayout} = layout;
        const zone = {id: 'zone', type: 'zone', name: 'Dining', x: 10, y: 20, width: 100, height: 80,
            rotation: 0, locked: false, zone: {tableIds: ['lower'], color: '#123456', visible: true}};
        const live = {id: 'floor', secondLevel: layout.secondLevel} as unknown as FloorMap;
        const wrapper = ({children}: {children: ReactNode}) => <MemoryRouter>{children}</MemoryRouter>;
        const {result} = renderHook(() => useEventZoneLayout(JSON.stringify({...oldLayout, decorElements: [zone],
            tables: [layout.tables[0]]}), 'venue', 'floor', live, []), {wrapper});

        expect(result.current.hasSecondLevel).toBe(false);
        expect(result.current.level).toBe(1);
        expect(result.current.tables?.map(({id}) => id)).toEqual(['lower']);
    });

    test('keeps legacy ID-less snapshots on the first level when the live map gains a second', () => {
        const legacy = {...layout, secondLevel: undefined, tables: [{label: 'T1'}]};
        const live = {id: 'floor', secondLevel: layout.secondLevel} as unknown as FloorMap;
        const tables = layout.tables as unknown as Table[];
        const wrapper = ({children}: {children: ReactNode}) => <MemoryRouter initialEntries={['/?level=2']}>{children}</MemoryRouter>;
        const {result} = renderHook(() => useEventZoneLayout(JSON.stringify(legacy), 'venue', 'floor', live, tables), {wrapper});

        expect(result.current.hasSecondLevel).toBe(false);
        expect(result.current.tables?.map(({id}) => id)).toEqual(['lower']);
    });
});
