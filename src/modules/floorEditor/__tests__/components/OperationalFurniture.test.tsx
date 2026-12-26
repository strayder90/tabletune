import type {PropsWithChildren} from 'react';
import {render} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import type {DecorElement, StructureElement, Table} from '@/types/firestore';
import {StructureLayer} from '@modules/floorEditor/components/StructureLayer';

// Konva ignores a node that is not listening, so a press goes to whatever lies under it.
vi.mock('react-konva', () => ({
    Group: ({children, id, listening = true}: PropsWithChildren<{id?: string; listening?: boolean}>) =>
        <div data-id={id} data-takes-clicks={String(listening)}>{children}</div>,
    Shape: () => null, Rect: () => null, Path: () => null, Text: () => null, Circle: () => null, Line: () => null,
    Ellipse: () => null, Transformer: () => null,
}));

const place = {x: 40, y: 40, width: 100, height: 60, rotation: 0, locked: false};
const structures: StructureElement[] = [{...place, id: 'wall', type: 'wall', color: '#667788', layer: 0}];
const zone: DecorElement = {...place, id: 'zone', type: 'zone', name: 'Dining', zone: {tableIds: ['t1'], color: '#123456', visible: true}};
const decor: DecorElement[] = [{...place, id: 'plant', type: 'plant'}, {...place, id: 'chair', type: 'chair'}, zone];
const tables = [{id: 't1', label: 'T1', shape: 'square', capacity: 4, positionX: 50, positionY: 50,
    width: 60, height: 60, rotation: 0}] as Table[];

function takesClicks(editor: boolean) {
    const {container} = render(<StructureLayer elements={structures} decor={decor} tableData={tables} editor={editor}
        tables={new Map([['t1', <i key='t1'/>]])} objectOrder={['table:t1', 'structure:wall', 'decor:plant', 'decor:chair', 'decor:zone']}
        onSelect={vi.fn()} onDecorSelect={vi.fn()} roomWidth={900} roomHeight={600} snapStep={8}/>);

    return [...container.querySelectorAll<HTMLElement>('[data-id]')].map(({dataset}) => dataset.takesClicks);
}

describe('furniture on operational floors', () => {
    test('never takes a click, even when it is stacked above the tables', () => {
        const operational = takesClicks(false);

        expect(operational).toHaveLength(4);
        expect(new Set(operational)).toEqual(new Set(['false']));
        expect(takesClicks(true)).toContain('true');
    });
});
