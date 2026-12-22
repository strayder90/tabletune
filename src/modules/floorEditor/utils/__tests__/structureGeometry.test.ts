import {applyStructureChange, attachToWall, drawWall, makeStructure} from '@modules/floorEditor/utils/structureGeometry';

describe('floor structure geometry', () => {
    it('snaps a new wall endpoint to an existing wall and keeps connected openings with a moved wall', () => {
        const wall = {...makeStructure('wall', 20, 20, 10), width: 100};
        const next = drawWall({x: 118, y: 22}, {x: 118, y: 92}, 10, [wall]);

        expect(next).toMatchObject({x: 120, y: 20, width: 70, rotation: 90});

        const door = attachToWall({...makeStructure('door', 50, 25, 10), x: 50, y: 25}, [wall]);

        expect(door.wallId).toBe(wall.id);
        expect(applyStructureChange([wall, door], wall.id, {x: 40})[1].x).toBe(door.x + 20);
        const rotated = applyStructureChange([wall, door], wall.id, {rotation: 90});
        expect(rotated[1]).toMatchObject({rotation: 90, wallId: wall.id, y: 50});
        const independent = applyStructureChange(rotated, door.id, {rotation: 13.7});
        expect(independent[1]).not.toHaveProperty('wallId');
        expect(applyStructureChange(independent, door.id, {color: '#cccccc'})[1].rotation).toBe(13.7);
    });

    it('removes a cleared wall reference before saving and leaves unconnected openings detached', () => {
        const door = {...makeStructure('door', 200, 200, 10), wallId: 'old-wall'};
        const detached = applyStructureChange([door], door.id, {wallId: undefined})[0];

        expect(detached).not.toHaveProperty('wallId');
        expect(attachToWall(detached, [])).not.toHaveProperty('wallId');
    });
});
