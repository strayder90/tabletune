import {render, screen} from '@testing-library/react';
import {beforeEach, expect, test, vi} from 'vitest';

import type {FloorMap, Table} from '@/types/firestore';
import FloorMapThumbnail from '@modules/floors/components/FloorMapThumbnail';

const mocks = vi.hoisted(() => ({tables: undefined as unknown}));

vi.mock('@/hooks/tables.hooks', () => ({useTablesByFloorMap: () => ({data: mocks.tables})}));
vi.mock('@modules/floorEditor/components/FloorDrawing', () => ({
    default: ({tables, scale}: {tables: Table[]; scale: number}) => <p>{`${tables.map(({label}) => label).join()} at ${scale}`}</p>,
}));

const floor: FloorMap = {id: 'f', venueId: 'v', organizationId: 'o', name: 'Hall', activeMap: true, canvasWidth: 540, canvasHeight: 800, gridStep: 20,
    backgroundColor: '#333333', createdAt: '', updatedAt: ''};

beforeEach(() => {
    mocks.tables = [{label: 'T1', level: 1}, {label: 'Up', level: 2}, {label: 'Old'}];
});

test('shows the whole first floor, without the tables from upstairs', () => {
    render(<FloorMapThumbnail floorMap={floor}/>);
    expect(screen.getByText('T1,Old at 0.1')).toBeInTheDocument();
});

test('shows the walls while the tables are loading', () => {
    mocks.tables = undefined;
    render(<FloorMapThumbnail floorMap={floor}/>);
    expect(screen.getByText('at 0.1')).toBeInTheDocument();
});

test('leaves out a floor without a size', () => {
    const {container} = render(<FloorMapThumbnail floorMap={{...floor, canvasHeight: 0}}/>);
    expect(container).toBeEmptyDOMElement();
});
