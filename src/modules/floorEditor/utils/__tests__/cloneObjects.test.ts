import {describe, expect, test} from 'vitest';

import type {DecorElement, Table} from '@/types/firestore';
import {canvasObjects} from '@modules/floorEditor/utils/canvasTools';
import {clipObjects, cloneObjects, copyOffset, type CanvasClip} from '@modules/floorEditor/utils/cloneObjects';
import {makeStructure} from '@modules/floorEditor/utils/structureGeometry';

const table: Table = {id: 't', venueId: 'v', floorMapId: 'f', label: 'T1', shape: 'square', capacity: 4,
    positionX: 100, positionY: 100, width: 80, height: 80, rotation: 0, createdAt: '', updatedAt: ''};
const zone: DecorElement = {id: 'z', type: 'zone', x: 80, y: 80, width: 200, height: 200, rotation: 0, locked: true,
    zone: {tableIds: ['t', 'elsewhere'], color: '#123456', visible: true}};
const wall = {...makeStructure('wall', 0, 0, 10), id: 'w', x: 0, y: 400, width: 200, rotation: 0};
const door = {...makeStructure('door', 0, 0, 10), id: 'd', x: 50, y: 400, wallId: 'w'};
const source: CanvasClip = {tables: [table], structures: [wall, door], decor: [zone],
    groups: [{id: 'g', keys: ['table:t', 'structure:w']}, {id: 'partly', keys: ['structure:d', 'decor:missing']}],
    order: ['structure:w', 'decor:z', 'table:t', 'structure:d']};
const room = {step: 20, roomWidth: 600, roomHeight: 600};

describe('copying objects', () => {
    test('gives copies new IDs while keeping the links between them', () => {
        const clip = clipObjects(['table:t', 'structure:w', 'structure:d', 'decor:z'], source);
        const copy = cloneObjects(clip, {dx: 20, dy: 20, structures: source.structures, nextLabel: () => 'T9'});
        const [newWall, newDoor] = copy.structures;
        const [created] = copy.creates;

        expect(created.input).toMatchObject({label: 'T9', positionX: 120, positionY: 120});
        expect(newWall.id).not.toBe('w');
        expect(newDoor.wallId).toBe(newWall.id);
        expect(copy.decor[0]).toMatchObject({locked: false, zone: {tableIds: [created.id]}});
        expect(copy.groups.map(({keys}) => keys)).toEqual([[`table:${created.id}`, `structure:${newWall.id}`]]);
        expect(copy.order[2]).toBe(`table:${created.id}`);
    });

    test('puts copied tables in free space, or leaves them in place when that space is free', () => {
        const clip = clipObjects(['table:t'], source);
        const blocked = canvasObjects([table, {...table, id: 'right', positionX: 220}], [], []);

        expect(copyOffset(clip, blocked, {...room, attempt: 1})).toEqual({dx: 0, dy: 120});
        expect(copyOffset(clip, [], {...room, attempt: 0})).toEqual({dx: 0, dy: 0});
    });

    test('looks further away when nothing next to the original is free', () => {
        const row = {left: 0, width: 600};
        const offset = copyOffset(clipObjects(['table:t'], source), [{...row, top: 0, height: 380}], {...room, attempt: 1});

        expect(offset).toEqual({dx: 0, dy: 320});
        // Only a 100 high strip is left, too narrow to keep room for seats.
        expect(copyOffset(clipObjects(['table:t'], source), [{...row, top: 0, height: 500}], {...room, attempt: 1})).toEqual({dx: 0, dy: 400});
    });

    test('refuses copies that are larger than the floor', () => {
        expect(copyOffset(clipObjects(['structure:w'], source), [], {...room, roomWidth: 150, attempt: 1})).toBeNull();
    });

    test('moves a copy a little when it has no table, and nothing at all when nothing was copied', () => {
        const place = {...room, attempt: 2};

        expect(copyOffset(clipObjects(['structure:w'], source), [], place)).toEqual({dx: 40, dy: 40});
        expect(copyOffset(clipObjects([], source), [], place)).toEqual({dx: 0, dy: 0});
    });

    test('puts the copy of a table a step aside when the whole floor is taken', () => {
        const everywhere = [{left: 0, top: 0, width: 600, height: 600}];

        expect(copyOffset(clipObjects(['table:t'], source), everywhere, {...room, attempt: 0})).toEqual({dx: 20, dy: 20});
    });

    test('a round table keeps its size', () => {
        const round = {...table, shape: 'round' as const, diameter: 90};
        const copy = cloneObjects({...source, tables: [round], structures: [], decor: [], groups: []}, {dx: 0, dy: 0, structures: [], nextLabel: () => 'T9'});

        expect(copy.creates[0].input).toMatchObject({shape: 'round', diameter: 90});
    });
});

test('a copy of a table without a place lands in the corner', () => {
    const clip = {...source, tables: [{...table, positionX: null, positionY: null}], structures: [], decor: []};

    expect(cloneObjects(clip, {dx: 20, dy: 40, structures: [], nextLabel: () => 'T2'}).creates[0].input).toMatchObject({positionX: 20, positionY: 40});
});
