import {describe, expect, test} from 'vitest';
import {applyStructureChange, attachToWall, drawWall, dropPosition, makeStructure, moveStructures, wallEndpoints} from '@modules/floorEditor/utils/structureGeometry';

const room = {roomWidth: 600, roomHeight: 400};

describe('floor structure geometry', () => {
    test('carries doors along with a moved wall and lets a door moved on its own leave it', () => {
        const wall = {...makeStructure('wall', 200, 100, 10), id: 'wall', x: 100, y: 100, width: 200, rotation: 0};
        const door = {...attachToWall({...makeStructure('door', 150, 100, 10), id: 'door', x: 150, y: 100}, [wall])};

        expect(door.wallId).toBe('wall');
        const [, carried] = moveStructures([wall, door], new Map([['wall', {x: 130, y: 160}]]));
        expect(carried).toMatchObject({wallId: 'wall', x: door.x + 30, y: door.y + 60});
        const [, alone] = moveStructures([wall, door], new Map([['door', {x: 400, y: 350}]]));
        expect(alone.wallId).toBeUndefined();
    });

    test('joins wall centre lines when a whole wall is dropped near another', () => {
        const fixed = {...makeStructure('wall', 100, 100, 10), width: 100};
        const moving = {...makeStructure('wall', 300, 300, 10), width: 80, rotation: 90};
        const [joined] = wallEndpoints({...moving, ...dropPosition(moving, {x: 212, y: 111}, [fixed, moving], 10, room)});
        const [loose] = wallEndpoints({...moving, ...dropPosition(moving, {x: 312, y: 203}, [fixed, moving], 10, room)});

        expect(joined.x).toBeCloseTo(200);
        expect(joined.y).toBeCloseTo(106);
        // Too far away to join, so it falls back to the grid.
        expect(loose.x).toBeCloseTo(310);
        expect(loose.y).toBeCloseTo(200);
    });

    test('joins endpoints with grid snapping off', () => {
        const wall = {...makeStructure('wall', 100, 100, 10), width: 100};

        expect(drawWall({x: 207, y: 111}, {x: 200, y: 200}, {step: 1, existing: [wall], room})).toMatchObject({x: 206, y: 106, rotation: 90});
    });

    test('keeps walls drawn along or past the edge inside the room', () => {
        expect(drawWall({x: 0, y: 0}, {x: 900, y: 0}, {step: 10, existing: [], room}))
            .toEqual({x: 0, y: 0, width: 600, rotation: 0});
    });

    test('keeps openings centred when a wall gets thicker', () => {
        const wall = makeStructure('wall', 100, 100, 10);
        const door = attachToWall(makeStructure('door', 120, 100, 10), [wall]);

        expect(applyStructureChange([wall, door], wall.id, {height: 32})[1]).toMatchObject({x: 120, y: 110, wallId: wall.id});
    });

    test('drops door settings when the element becomes something else', () => {
        const door = {...makeStructure('door', 0, 0, 10), hinge: 'right' as const, swing: 'down' as const};
        const [changed] = applyStructureChange([door], door.id, {type: 'window'});

        expect(changed).not.toHaveProperty('hinge');
        expect(changed).not.toHaveProperty('swing');
    });

    test('snaps a new wall endpoint to an existing wall and keeps connected openings with a moved wall', () => {
        const wall = {...makeStructure('wall', 20, 20, 10), width: 100};
        const next = drawWall({x: 118, y: 22}, {x: 118, y: 92}, {step: 10, existing: [wall], room});

        expect(next).toMatchObject({x: 126, y: 26, width: 64, rotation: 90});

        const door = attachToWall({...makeStructure('door', 50, 25, 10), x: 50, y: 25}, [wall]);

        expect(door.wallId).toBe(wall.id);
        expect(applyStructureChange([wall, door], wall.id, {x: 40})[1].x).toBe(door.x + 20);
        const rotated = applyStructureChange([wall, door], wall.id, {rotation: 90});
        expect(rotated[1]).toMatchObject({rotation: 90, wallId: wall.id, y: 50});
        const independent = applyStructureChange(rotated, door.id, {rotation: 13.7});
        expect(independent[1]).not.toHaveProperty('wallId');
        expect(applyStructureChange(independent, door.id, {color: '#cccccc'})[1].rotation).toBe(13.7);
    });

    test('a door that is given another wall moves to the middle of it', () => {
        const wall = {...makeStructure('wall', 100, 200, 10), width: 200};
        const door = makeStructure('door', 500, 20, 10);
        const moved = applyStructureChange([wall, door], door.id, {wallId: wall.id})[1];

        expect(moved.wallId).toBe(wall.id);
        expect(moved.x + moved.width / 2).toBe(200);
        expect(moved.y + moved.height / 2).toBe(wall.y + wall.height / 2);
    });

    test('removes a cleared wall reference before saving and leaves unconnected openings detached', () => {
        const door = {...makeStructure('door', 200, 200, 10), wallId: 'old-wall'};
        const detached = applyStructureChange([door], door.id, {wallId: undefined})[0];

        expect(detached).not.toHaveProperty('wallId');
        expect(attachToWall(detached, [])).not.toHaveProperty('wallId');
    });
});

describe('two walls in reach', () => {
    const wall = {...makeStructure('wall', 100, 100, 10), id: 'wall', x: 100, y: 100, width: 100};
    const close = {...wall, id: 'close', y: 107};
    const door = {...makeStructure('door', 120, 110, 10), id: 'door'};

    test('a new wall and a door join the nearer one, whatever the order', () => {
        for (const walls of [[wall, close], [close, wall]]) {
            expect(drawWall({x: 203, y: 112}, {x: 200, y: 300}, {step: 1, existing: walls, room})).toMatchObject({y: 113});
            expect(attachToWall(door, walls)).toMatchObject({wallId: 'close'});
        }
    });

    test('a moved wall joins with the end that is nearer', () => {
        const left = {...wall, width: 100};
        const right = {...wall, id: 'right', x: 305, width: 100};
        const moving = {...wall, id: 'moving', x: 0, y: 300};
        const [start, end] = wallEndpoints({...moving, ...dropPosition(moving, {x: 203, y: 100}, [left, right, moving], 10, room)});

        expect([start.x, end.x]).toEqual([205, 305]);
    });

    test('a door goes along when it is moved, resized or given another wall, and stays as it is for a wall that is gone', () => {
        const [, attached] = applyStructureChange([wall, door], 'door', {x: 130});

        expect(attached).toMatchObject({wallId: 'wall', x: 130, y: 100});
        expect(applyStructureChange([wall, attached], 'door', {width: 90})[1]).toMatchObject({wallId: 'wall', x: 110, width: 90});
        expect(applyStructureChange([wall, attached], 'door', {wallId: 'gone'})[1]).toMatchObject({x: 130, y: 100});
        expect(applyStructureChange([wall, attached], 'gone', {x: 0})).toEqual([wall, attached]);
    });

    test('a wall that becomes a column lets its doors go', () => {
        const attached = {...door, wallId: 'wall'};

        expect(applyStructureChange([wall, attached], 'wall', {type: 'column'})[1]).not.toHaveProperty('wallId');
    });
});
