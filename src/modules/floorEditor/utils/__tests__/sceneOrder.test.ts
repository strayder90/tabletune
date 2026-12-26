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
});
