import {describe, expect, test} from 'vitest';

import type {StructureType} from '@/types/firestore';
import {structureAppearance} from '@modules/floorEditor/utils/structureAppearance';
import {makeStructure} from '@modules/floorEditor/utils/structureGeometry';
import {STRUCTURE_TYPES} from '@modules/floorEditor/components/StructureLibrary';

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

describe('other structures', () => {
    const look = (type: StructureType) => structureAppearance({...makeStructure(type, 0, 0, 10), width: 60, height: 30, color: '#ABCDEF'});

    test('can be told apart without reading a name', () => {
        const seen = STRUCTURE_TYPES.map((type) => JSON.stringify(look(type)));

        expect(new Set(seen).size).toBe(STRUCTURE_TYPES.length);
    });

    test('a window shows its glass, stairs their steps, and a column is round', () => {
        expect(look('window').mark).toMatchObject({path: 'M0 15H60', stroke: '#ABCDEF'});
        expect(look('stairs').mark?.path.match(/M/g)).toHaveLength(5);
        expect(look('column').radius).toBe(15);
        expect(look('entrance').label).toBe('IN');
        expect(look('exit').label).toBe('OUT');
    });
});
