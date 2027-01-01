import {Group} from 'konva/lib/Group';
import {describe, expect, test} from 'vitest';

import {syncSceneOrder} from '../sceneOrder';

describe('scene order', () => {
    test('keeps zones behind other objects after a selection remount changes their order', () => {
        const scene = new Group();
        const zone = new Group({id: 'canvas-decor:zone'});
        const table = new Group({id: 'canvas-table:table'});
        const other = new Group({id: 'canvas-decor:other'});
        const order = ['decor:zone', 'decor:other', 'table:table'];

        scene.add(zone, other, table);
        zone.moveToTop();
        syncSceneOrder(scene, order);
        expect(scene.getChildren().map((node) => node.id())).toEqual(order.map((key) => 'canvas-' + key));
        other.moveToTop();
        syncSceneOrder(scene, order);
        expect(scene.getChildren().map((node) => node.id())).toEqual(order.map((key) => 'canvas-' + key));
        scene.destroy();
    });

    test('keeps the resize handles above everything else', () => {
        const scene = new Group();
        const wall = new Group({id: 'canvas-structure:wall'});
        const table = new Group({id: 'canvas-table:table'});
        // Real handles need a drawing surface, which the test browser does not have.
        const handles = Object.assign(new Group({id: 'handles'}), {getClassName: () => 'Transformer'});

        scene.add(table, handles, wall);
        syncSceneOrder(scene, ['structure:wall', 'table:table', 'table:gone']);
        expect(scene.getChildren().map((node) => node.id())).toEqual(['canvas-structure:wall', 'canvas-table:table', 'handles']);
        scene.destroy();
    });
});
