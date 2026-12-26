import {describe, expect, test} from 'vitest';
import {structureAppearance} from '@modules/floorEditor/utils/structureAppearance';
import {makeStructure} from '@modules/floorEditor/utils/structureGeometry';

describe('door swing', () => {
    const door = {...makeStructure('door', 0, 0, 10), width: 40, height: 10};

    test.each([
        ['left', 'up', 'M0 0V-40A40 40 0 0 1 40 0'],
        ['right', 'up', 'M40 0V-40A40 40 0 0 0 0 0'],
        ['left', 'down', 'M0 10V50A40 40 0 0 0 40 10'],
        ['right', 'down', 'M40 10V50A40 40 0 0 1 0 10'],
    ] as const)('hinged %s and opening %s sweeps the full door width', (hinge, swing, path) => {
        expect(structureAppearance({...door, hinge, swing}).mark?.path).toBe(path);
    });

    test('opens up from the left on doors saved before the settings existed', () => {
        expect(structureAppearance(door)).toEqual(structureAppearance({...door, hinge: 'left', swing: 'up'}));
    });
});
