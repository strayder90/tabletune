import {describe, expect, test} from 'vitest';

import type {FloorMap, StructureElement, Table} from '@/types/firestore';
import {assertTableLabels, floorPlanChanges} from '@modules/floorEditor/utils/floorPlanChanges';

const wall: StructureElement = {id: 'w', type: 'wall', x: 0, y: 0, width: 100, height: 10, rotation: 0, locked: false, color: '#112233', layer: 0};
const floor: FloorMap = {id: 'f', venueId: 'v', organizationId: 'o', name: 'Main', activeMap: false, canvasWidth: 900, canvasHeight: 700,
    gridStep: 20, backgroundColor: '#333333', createdAt: '', updatedAt: '', structureElements: [wall]};
const table = (id: string, changes: Partial<Table> = {}): Table => ({id, venueId: 'v', floorMapId: 'f', label: id.toUpperCase(), shape: 'round',
    capacity: 4, positionX: 50, positionY: 50, width: 80, height: 80, rotation: 0, createdAt: '', updatedAt: '', ...changes});

describe('floor plan changes', () => {
    test('writes only the fields that differ, however the draft got there', () => {
        const before = {floor, tables: [table('a'), table('b'), table('c')]};
        const after = {floor: {...floor, canvasWidth: 800, objectOrder: undefined}, tables: [table('a', {positionX: 90}), table('b', {updatedAt: 'later'}),
            table('draft-1', {label: ' New ', level: 2})]};

        expect(floorPlanChanges(before, after)).toEqual({
            floor: {canvasWidth: 800}, removes: ['c'], updates: [{id: 'a', changes: {positionX: 90}}],
            creates: [{id: 'draft-1', input: {venueId: 'v', floorMapId: 'f', level: 2, label: 'New', shape: 'round', capacity: 4, positionX: 50,
                positionY: 50, width: 80, height: 80, rotation: 0, diameter: null}}],
        });
    });

    test('ignores field order inside an element but not a changed value or a new element order', () => {
        const reversed = Object.fromEntries(Object.entries(wall).reverse()) as unknown as StructureElement;
        const second = {...wall, id: 'x'};
        const changes = (elements: StructureElement[], source = [wall]) => floorPlanChanges(
            {floor: {...floor, structureElements: source}, tables: []}, {floor: {...floor, structureElements: elements}, tables: []}).floor;

        expect(changes([reversed])).toBeUndefined();
        expect(changes([{...wall, rotation: 5}])).toEqual({structureElements: [{...wall, rotation: 5}]});
        expect(changes([second, wall], [wall, second])).toEqual({structureElements: [second, wall]});
    });

    test('allows swapped names, and rejects a new duplicate whatever its case or spaces', () => {
        const before = {floor, tables: [table('a'), table('b')]};
        const check = (tables: Table[]) => () => assertTableLabels(tables, floorPlanChanges(before, {floor, tables}));

        expect(check([table('a', {label: 'B'}), table('b', {label: 'A'})])).not.toThrow();
        expect(check([table('a', {label: ' b '}), table('b')])).toThrow('already called b');
        expect(check([...before.tables, table('draft-1', {label: '  '})])).toThrow('Enter a table label');
    });

    test('does not block unrelated changes because of an older duplicate name', () => {
        const before = {floor, tables: [table('a'), table('b', {label: 'A'}), table('c')]};
        const tables = [...before.tables.slice(0, 2), table('c', {capacity: 6})];

        expect(() => assertTableLabels(tables, floorPlanChanges(before, {floor, tables}))).not.toThrow();
    });
});

test('something that was removed is stored as nothing, because a missing field would leave it there', () => {
    const before = {floor: {...floor, objectOrder: ['structure:w']}, tables: [table('a', {diameter: 90})]};
    const after = {floor, tables: [table('a')]};

    expect(floorPlanChanges(before, after)).toMatchObject({floor: {objectOrder: null}, updates: [{id: 'a', changes: {diameter: null}}]});
});
