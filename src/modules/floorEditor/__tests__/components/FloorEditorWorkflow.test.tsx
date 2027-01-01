/**
 * The whole editor at work: the real library, toolbar and property panels around a stand-in for the drawing surface.
 * What a user does on the canvas is played back through the callbacks the canvas receives.
 */
import {getContrastRatio, ThemeProvider} from '@mui/material/styles';
import {act, createEvent, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import type {DecorElement, FloorMap, StructureElement, Table} from '@/types/firestore';
import type {FloorCanvasProps} from '@modules/floorEditor/types';
import FloorEditorShell from '@modules/floorEditor/components/FloorEditorShell';
import {MAX_DECOR, MAX_TABLES} from '@modules/floorEditor/utils/gridUtils';
import {MAX_STRUCTURES} from '@modules/floorEditor/utils/structureGeometry';
import {lightTheme, theme as darkTheme} from '@utils/mui/theme';

const mocks = vi.hoisted(() => ({
    bits: new Set<string>(), canvas: {} as unknown, draft: [] as unknown, tables: [] as unknown[], tablesFailed: false,
    save: vi.fn(), downloadFile: vi.fn(), floorPdf: vi.fn(), floorPng: vi.fn(), drawnTables: -1,
    importError: {value: null as string | null}, setImportError: vi.fn(),
}));

vi.mock('@modules/floorEditor/components/FloorCanvas', async () => {
    const {useDraftTables} = await import('@modules/floorEditor/hooks/useFloorDraft');

    return {default: function CanvasDouble(props: FloorCanvasProps) {
        const drafts = useDraftTables();

        // The export draws a second canvas out of sight and waits until it holds every table.
        if (props.layoutTables && props.containerWidth === 1) {
            const drawn = mocks.drawnTables < 0 ? props.layoutTables.length : mocks.drawnTables;

            // A real canvas also holds walls and layers, which must not count as tables.
            const nodes = [{id: () => 'canvas-structure:w'}, ...Array.from({length: drawn}, (_, index) => ({id: () => `canvas-table:${index}`}))];

            props.stageRef!.current = {find: (matches: (node: {id: () => string}) => boolean) => nodes.filter(matches)} as never;

            return null;
        }
        mocks.canvas = props;
        mocks.draft = drafts;

        return <div data-testid='canvas'/>;
    }};
});
vi.mock('@modules/floorEditor/hooks/useCanvasZoom', () => ({
    useCanvasZoom: () => ({scale: 1, position: {x: 0, y: 0}, relativeZoom: 0, transformRef: {current: {x: 0, y: 0, scale: 1}}}),
}));
vi.mock('@modules/floorEditor/hooks/useContainerSize', () => ({
    useContainerSize: () => ({ref: vi.fn(), width: 800, height: 800, held: false, holdWidth: vi.fn()}),
}));
vi.mock('@modules/floorEditor/utils/floorImage', () => ({floorPdf: mocks.floorPdf, floorPng: mocks.floorPng}));
vi.mock('@/utils/download', () => ({downloadFile: mocks.downloadFile}));
vi.mock('@/hooks/tables.hooks', () => {
    const idle = () => ({mutate: vi.fn(), isPending: false});

    return {useTablesByFloorMap: () => ({data: mocks.tablesFailed ? undefined : mocks.tables, isLoading: false, isError: mocks.tablesFailed, error: mocks.tablesFailed ? new Error('x') : null}),
        useTable: () => ({data: undefined}), useUpdateTable: idle, useDeleteTable: idle};
});
vi.mock('@/hooks/floorMaps.hooks', () => ({useUpdateFloorMap: () => ({mutate: vi.fn()})}));
vi.mock('@modules/floorEditor/hooks/useFloorPersistence', () => ({
    useFloorPersistence: () => ({save: mocks.save, importFile: vi.fn(), error: mocks.importError.value, busy: false, setError: mocks.setImportError}),
}));
vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: () => ({isReady: true, can: (resource: string, action: number) => mocks.bits.has(`${resource}:${action}`)}),
}));

const table = (id: string, positionX: number, positionY = 100, rest: Partial<Table> = {}): Table => ({id, venueId: 'v', floorMapId: 'f',
    label: id.toUpperCase(), shape: 'square', capacity: 4, positionX, positionY, width: 80, height: 80, rotation: 0, createdAt: '', updatedAt: '', ...rest});
const decor = (type: DecorElement['type'], rest: Partial<DecorElement> = {}): DecorElement =>
    ({id: type, type, x: 500, y: 500, width: 60, height: 60, rotation: 0, locked: false, ...rest});
const zone = (id: string, name: string, tableIds: string[], rest: Partial<DecorElement> = {}): DecorElement =>
    decor('zone', {id, name, zone: {tableIds, visible: true, color: '#6366F1'}, ...rest});
const wall = (id: string, x: number, y: number): StructureElement =>
    ({id, type: 'wall', x, y, width: 200, height: 10, rotation: 0, color: '#888888', layer: 1, locked: false});
const map: FloorMap = {id: 'f', venueId: 'v', organizationId: 'o', name: 'Main', activeMap: false, canvasWidth: 900, canvasHeight: 900,
    gridStep: 20, backgroundColor: '#333333', createdAt: '', updatedAt: ''};

const canvas = () => mocks.canvas as FloorCanvasProps;
const tables = () => mocks.draft as Table[];
const decorations = () => canvas().decorElements ?? [];
const structures = () => canvas().structureElements ?? [];
const assigned = (id: string) => decorations().find((item) => item.id === id)?.zone?.tableIds;
const button = (name: string | RegExp) => screen.getByRole('button', {name});
const press = (name: string | RegExp) => fireEvent.click(button(name));
const openLibrary = (section: string) => press(section + ' section');
const clickTable = (id: string) => act(() => canvas().onTableClick?.(id));
const clickDecor = (id: string) => act(() => canvas().onDecorSelect?.(id));
const clickStructure = (id: string) => act(() => canvas().onStructureSelect?.(id));
const clickEmptyFloor = () => act(() => canvas().onCanvasClick?.({target: {getStage: () => null}} as never));
const alert = () => screen.getByRole('alert');

function type(label: string | RegExp, value: string) {
    const field = screen.getByLabelText(label);

    fireEvent.change(field, {target: {value}});
    fireEvent.blur(field);
}

/** Drags a tile of the library onto the floor. */
function dragToFloor(tile: string, clientX: number, clientY: number) {
    const held = new Map<string, string>();
    const dataTransfer = {setData: (kind: string, value: string) => held.set(kind, value), getData: (kind: string) => held.get(kind) ?? '',
        get types() { return [...held.keys()]; }, effectAllowed: ''};

    fireEvent.dragStart(button(tile), {dataTransfer});
    const accepted = !fireEvent.dragOver(screen.getByTestId('canvas'), {dataTransfer});

    const drop = createEvent.drop(screen.getByTestId('canvas'), {dataTransfer});

    // The test browser leaves the mouse position out of drag events.
    Object.defineProperties(drop, {clientX: {value: clientX}, clientY: {value: clientY}});
    fireEvent(screen.getByTestId('canvas'), drop);

    return accepted;
}

function setup(floor: Partial<FloorMap> = {}, props: Partial<React.ComponentProps<typeof FloorEditorShell>> = {}) {
    return render(<FloorEditorShell floorMapId='f' activeMap={{...map, ...floor}} {...props}/>);
}

function useScreen(matches: (query: string) => boolean) {
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({matches: matches(query), media: query, addEventListener: vi.fn(),
        removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn()}) as unknown as MediaQueryList);
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.bits = new Set(['tables:2', 'tables:4', 'tables:8', 'floors:2', 'floors:4']);
    mocks.tables = [table('a', 100), table('b', 300)];
    mocks.tablesFailed = false;
    mocks.drawnTables = -1;
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe('zones', () => {
    test('assigns the tables clicked after adding a zone, and selects tables again once that is finished', () => {
        setup();
        openLibrary('Zones and Regions');
        press('Add zone');
        const [{id}] = decorations();

        clickTable('a');
        clickTable('b');
        expect(assigned(id)).toEqual(['a', 'b']);
        expect(button(/New zone 2 tables · 8 seats/)).toBeInTheDocument();
        clickTable('a');
        expect(assigned(id)).toEqual(['b']);
        press('Finish canvas selection');
        clickTable('a');
        expect(assigned(id)).toEqual(['b']);
        expect(canvas().selectedTableId).toBe('a');
    });

    test('stops assigning on Escape and keeps the zone selected', () => {
        setup();
        openLibrary('Zones and Regions');
        press('Add zone');
        expect(canvas().zoneDrawing).toBe(true);
        clickEmptyFloor();
        expect(canvas().selectedDecorId).toBe(decorations()[0].id);
        fireEvent.keyDown(document.body, {key: 'Escape'});
        expect(canvas().zoneDrawing).toBe(false);
        expect(canvas().selectedDecorId).toBe(decorations()[0].id);
    });

    test('keeps a table in one zone only', () => {
        setup({decorElements: [zone('terrace', 'Terrace', ['a']), zone('bar', 'Bar area', [])]});
        clickDecor('bar');
        press('Select tables on canvas');
        clickTable('a');
        expect(assigned('bar')).toEqual([]);
        expect(assigned('terrace')).toEqual(['a']);
        press(/^Select tables from list$/);
        expect(screen.getByLabelText('A · Terrace')).toBeDisabled();
        fireEvent.click(screen.getByLabelText('B · 4 seats'));
        expect(assigned('bar')).toEqual(['b']);
    });

    test('assigns every table inside a rectangle drawn on the floor, and grows it for a table outside', () => {
        setup({decorElements: [zone('bar', 'Bar area', [])]});
        clickDecor('bar');
        press('Select tables on canvas');
        act(() => canvas().onZoneDraw?.({x: 80, y: 80, width: 120, height: 120}));
        expect(assigned('bar')).toEqual(['a']);
        expect(decorations()[0]).toMatchObject({x: 80, y: 80, width: 120, height: 120});
        clickTable('b');
        expect(assigned('bar')).toEqual(['a', 'b']);
        expect(decorations()[0].width).toBeGreaterThan(300);
    });

    test('refuses a rectangle over another zone, while drawing and after', () => {
        setup({decorElements: [zone('terrace', 'Terrace', ['b']), zone('bar', 'Bar area', [])]});
        clickDecor('bar');
        press('Select tables on canvas');
        const across = {x: 80, y: 80, width: 400, height: 120};

        expect(canvas().inspectZoneDraw?.(across)).toBe(true);
        expect(canvas().inspectZoneDraw?.({x: 80, y: 80, width: 120, height: 120})).toBe(false);
        act(() => canvas().onZoneDraw?.(across));
        expect(alert()).toHaveTextContent('Zones cannot overlap');
        expect(assigned('bar')).toEqual([]);
    });

    test('does not grow a drawn zone over another one', () => {
        mocks.tables = [table('a', 100), table('b', 300), table('c', 500)];
        setup({decorElements: [zone('middle', 'Middle', ['b']), zone('bar', 'Bar area', [])]});
        clickDecor('bar');
        press('Select tables on canvas');
        act(() => canvas().onZoneDraw?.({x: 80, y: 80, width: 120, height: 120}));
        clickTable('c');
        expect(alert()).toHaveTextContent('Zones cannot overlap');
        expect(assigned('bar')).toEqual(['a']);
    });

    test('hides and shows a zone from the library, but not a locked one', () => {
        setup({decorElements: [zone('terrace', 'Terrace', ['a']), zone('bar', 'Bar area', [], {locked: true})]});
        openLibrary('Zones and Regions');
        press('Hide Terrace');
        expect(decorations()[0].zone?.visible).toBe(false);
        press('Show Terrace');
        expect(decorations()[0].zone?.visible).toBe(true);
        expect(button('Hide Bar area')).toBeDisabled();
        press(/Terrace 1 tables/);
        expect(canvas().selectedDecorId).toBe('terrace');
    });

    test('finds zones by name in the library', () => {
        setup({decorElements: [zone('terrace', 'Terrace', []), zone('bar', 'Bar area', [])]});
        fireEvent.change(screen.getByLabelText('Search elements'), {target: {value: 'terr'}});
        expect(button('Hide Terrace')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Hide Bar area'})).not.toBeInTheDocument();
    });

    test('changes how a zone looks, and goes back to the default name when the name is cleared', () => {
        setup({decorElements: [zone('bar', 'Bar area', [])]});
        clickDecor('bar');
        type('Area name', '  ');
        expect(decorations()[0].name).toBe('New zone');
        press('Center of zone');
        type('Font size', '20');
        type('Opacity (%)', '50');
        fireEvent.click(screen.getByLabelText('Show zone'));
        expect(decorations()[0]).toMatchObject({style: {fontSize: 20, opacity: 0.5}, zone: {labelPosition: 'center', visible: false}});
        type('Font size', '5000');
        expect(screen.getByLabelText('Font size')).toHaveValue(20);
    });

    test('searches the table list of a zone', () => {
        setup({decorElements: [zone('bar', 'Bar area', [])]});
        clickDecor('bar');
        press(/^Select tables from list$/);
        fireEvent.change(screen.getByLabelText('Search tables'), {target: {value: 'zz'}});
        expect(screen.getByText('No matching tables.')).toBeInTheDocument();
    });
});

describe('objects from the library', () => {
    test('drops each kind of object where the mouse is released', () => {
        setup();
        openLibrary('Tables and Seating');
        openLibrary('Structure');
        expect(dragToFloor('Place Chair', 400, 400)).toBe(true);
        expect(decorations()[0]).toMatchObject({type: 'chair', x: 380, y: 380});
        dragToFloor('Column', 600, 600);
        expect(structures()).toHaveLength(1);
        expect(canvas().selectedStructureId).toBe(structures()[0].id);
        dragToFloor('Place Round table', 500, 700);
        expect(tables()).toHaveLength(3);
        expect(tables()[2]).toMatchObject({shape: 'round', positionX: 500, positionY: 700});
        expect(canvas().selectedTableId).toBe(tables()[2].id);
    });

    test('ignores a file dragged in from outside the app', () => {
        setup();
        const dataTransfer = {types: ['Files'], getData: () => ''};

        expect(fireEvent.dragOver(screen.getByTestId('canvas'), {dataTransfer})).toBe(true);
        fireEvent.drop(screen.getByTestId('canvas'), {dataTransfer});
        expect(tables()).toHaveLength(2);
        expect(decorations()).toEqual([]);
    });

    test('names shapes that show text', () => {
        setup();
        openLibrary('Basic Shapes');
        press('Place Text label');
        type('Label text', 'Entrance');
        press('Place Direction indicator');
        expect(decorations().map(({name}) => name)).toEqual(['Entrance', 'N']);
        type('Label text', ' ');
        expect(screen.getByLabelText('Label text')).toHaveValue('N');
    });

    test('does not place an object that is larger than the floor', () => {
        setup({canvasWidth: 100, canvasHeight: 100});
        openLibrary('Venue Features');
        press('Place Swimming pool');
        expect(alert()).toHaveTextContent('too large for the floor');
        expect(decorations()).toEqual([]);
    });

    test('stops at the largest number of tables a floor may hold', () => {
        mocks.tables = Array.from({length: MAX_TABLES}, (_, index) => table('t' + index, 0));
        setup();
        openLibrary('Tables and Seating');
        press('Place Round table');
        expect(alert()).toHaveTextContent(`at most ${MAX_TABLES} tables`);
        expect(tables()).toHaveLength(MAX_TABLES);
    });

    test('asks to choose a place when there is no room near the middle', () => {
        mocks.tables = [table('a', 0, 0, {width: 120, height: 120})];
        setup({canvasWidth: 120, canvasHeight: 120});
        openLibrary('Tables and Seating');
        press('Place Round table');
        expect(alert()).toHaveTextContent('No space nearby');
        expect(tables()).toHaveLength(1);
    });

    test('adds nothing while a preview is open', () => {
        setup();
        press('Toggle preview');
        fireEvent.drop(screen.getByTestId('canvas'), {dataTransfer: {types: [], getData: () => 'chair'}});
        expect(decorations()).toEqual([]);
        fireEvent.keyDown(document.body, {key: 'Escape'});
        expect(button('Toggle preview')).toBeInTheDocument();
    });
});

describe('object properties', () => {
    test('moves and resizes by typing, and restores a value that is not possible', () => {
        setup({decorElements: [decor('sofa')]});
        clickDecor('sofa');
        type('X', '200');
        type('Rotation', '45');
        expect(decorations()[0]).toMatchObject({x: 200, rotation: 45});
        type('Rotation', '');
        expect(screen.getByLabelText('Rotation')).toHaveValue(45);
        type('Rotation', '900');
        expect(decorations()[0].rotation).toBe(45);
    });

    test('keeps an object on the floor when it is turned or placed over the edge', () => {
        setup({decorElements: [decor('sofa', {width: 800, height: 60, x: 50, y: 0})], canvasHeight: 500});
        clickDecor('sofa');
        type('Rotation', '90');
        expect(alert()).toHaveTextContent('too large for the floor');
        expect(decorations()[0].rotation).toBe(0);
        type('X', '5000');
        expect(decorations()[0].x).toBe(100);
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    test('keeps a circle round, whichever side is changed', () => {
        setup({decorElements: [decor('shapeCircle')]});
        clickDecor('shapeCircle');
        act(() => canvas().onDecorChange?.('shapeCircle', {width: 90}));
        expect(decorations()[0]).toMatchObject({width: 90, height: 90});
        act(() => canvas().onDecorChange?.('shapeCircle', {height: 40}));
        expect(decorations()[0]).toMatchObject({width: 40, height: 40});
    });

    test('protects a locked object until it is unlocked', () => {
        setup({decorElements: [decor('sofa')]});
        clickDecor('sofa');
        press('Lock');
        expect(button('Delete')).toBeDisabled();
        act(() => canvas().onDecorChange?.('sofa', {x: 0}));
        expect(decorations()[0].x).toBe(500);
        press('Unlock');
        press('Duplicate');
        expect(decorations()).toHaveLength(2);
        press('Delete');
        expect(decorations().map(({id}) => id)).toEqual(['sofa']);
        clickDecor('sofa');
        press('Close');
        expect(canvas().selectedDecorId).toBeNull();
    });

    test('styles a shape', async () => {
        setup({decorElements: [decor('shapeRectangle'), decor('shapePolygon')]});
        clickDecor('shapeRectangle');
        type('Border thickness', '4');
        type('Corner radius', '12');
        type('Opacity (%)', '40');
        type('Fill color HEX', '#112233');
        type('Border color HEX', '#445566');
        expect(decorations()[0].style).toMatchObject({strokeWidth: 4, cornerRadius: 12, opacity: 0.4, fill: '#112233', stroke: '#445566'});
        clickDecor('shapePolygon');
        fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Polygon sides'}));
        fireEvent.click(await screen.findByRole('option', {name: '6'}));
        expect(decorations()[1].points).toHaveLength(12);
    });
});

describe('walls and doors', () => {
    test('draws a wall between two points and then lets go of the tool', () => {
        setup();
        openLibrary('Structure');
        press('Draw wall');
        expect(canvas().drawStructureType).toBe('wall');
        act(() => canvas().onDrawStructure?.({x: 100, y: 500}, {x: 400, y: 500}));
        expect(structures()).toHaveLength(1);
        expect(structures()[0]).toMatchObject({type: 'wall', width: 300});
        expect(canvas().selectedStructureId).toBe(structures()[0].id);
        expect(canvas().drawStructureType).toBeNull();
    });

    test('adds no wall for a click without a drag, or when drawing is cancelled', () => {
        setup();
        openLibrary('Structure');
        press('Draw wall');
        act(() => canvas().onDrawStructure?.({x: 100, y: 500}, {x: 100, y: 500}));
        expect(structures()).toEqual([]);
        press('Draw wall');
        fireEvent.keyDown(document.body, {key: 'Escape'});
        expect(canvas().drawStructureType).toBeNull();
    });

    test('turns a door around and protects it once locked', () => {
        setup({structureElements: [wall('w', 100, 500), {...wall('d', 150, 500), type: 'door', width: 60}]});
        clickStructure('d');
        press('Flip hinge');
        press('Flip side');
        expect(structures()[1]).toMatchObject({hinge: 'right', swing: 'down'});
        press('Lock');
        act(() => canvas().onStructureChange?.('d', {x: 0}));
        expect(structures()[1].x).toBe(150);
        press('Unlock');
        press('Duplicate');
        expect(structures()).toHaveLength(3);
        press('Delete');
        expect(structures()).toHaveLength(2);
    });

    test('frees the doors of a wall that is deleted', () => {
        setup({structureElements: [wall('w', 100, 500), {...wall('d', 150, 500), type: 'door', width: 60, wallId: 'w'}]});
        clickStructure('w');
        press('Delete');
        expect(structures()).toHaveLength(1);
        expect(structures()[0].id).toBe('d');
        expect(structures()[0].wallId).toBeUndefined();
        clickStructure('d');
        press('Close');
        expect(canvas().selectedStructureId).toBeNull();
    });
});

describe('tools', () => {
    test('measures between two points, starts over with a third, and clears', () => {
        setup();
        openLibrary('Tools');
        press('Measure');
        act(() => canvas().onMeasurePoint?.({x: 101, y: 99}));
        act(() => canvas().onMeasurePoint?.({x: 5000, y: -50}));
        expect(canvas().measurePoints).toEqual([{x: 100, y: 100}, {x: 900, y: 0}]);
        act(() => canvas().onMeasurePoint?.({x: 40, y: 40}));
        expect(canvas().measurePoints).toEqual([{x: 40, y: 40}]);
        press('Clear measurement');
        expect(canvas().measurePoints).toEqual([]);
        press('Select');
        expect(canvas().measureMode).toBe(false);
    });

    test('collects objects by tapping them, then aligns and locks them together', () => {
        mocks.tables = [table('a', 100, 100), table('b', 300, 160)];
        setup({decorElements: [decor('chair')]});
        openLibrary('Tools');
        press('Multi-select');
        clickTable('a');
        clickTable('b');
        clickDecor('chair');
        clickDecor('chair');
        expect(canvas().multiSelectedKeys).toEqual(['table:a', 'table:b']);
        press('Top');
        expect(tables().map(({positionY}) => positionY)).toEqual([100, 100]);
        press('Lock selection');
        expect(canvas().lockedTableIds).toEqual(['a', 'b']);
        clickTable('a');
        expect(canvas().multiSelectedKeys).toEqual([]);
    });

    test('spreads three tables evenly', () => {
        mocks.tables = [table('a', 100), table('b', 200), table('c', 500)];
        setup();
        fireEvent.keyDown(document.body, {key: 'a', ctrlKey: true});
        openLibrary('Tools');
        press('Horizontal');
        expect(tables().map(({positionX}) => positionX)).toEqual([100, 300, 500]);
    });

    test('drags a group from any of its members', () => {
        setup();
        fireEvent.keyDown(document.body, {key: 'a', ctrlKey: true});
        press('Group');
        clickEmptyFloor();
        expect(canvas().multiSelectedKeys).toBeUndefined();
        expect(canvas().dragObjects?.('table:a').map(({key}) => key)).toEqual(['table:a', 'table:b']);
        act(() => canvas().onGroupMove?.('table:a', 140, 100));
        expect(tables().map(({positionX}) => positionX)).toEqual([140, 340]);
    });

    test('adds to the selection with a second rectangle while Shift is held', () => {
        setup();
        clickTable('a');
        fireEvent.pointerDown(screen.getByTestId('canvas'), {shiftKey: true});
        act(() => canvas().onMarquee?.({x: 290, y: 90, width: 100, height: 100}));
        expect(canvas().multiSelectedKeys).toEqual(['table:a', 'table:b']);
        clickEmptyFloor();
        expect(canvas().multiSelectedKeys).toEqual(['table:a', 'table:b']);
    });

    test('places objects freely when snapping is off', () => {
        setup();
        openLibrary('Tools');
        fireEvent.click(within(screen.getByTestId('sidebar-section-tools')).getByRole('switch', {name: 'Snap to grid'}));
        openLibrary('Tables and Seating');
        dragToFloor('Place Chair', 403, 407);
        expect(decorations()[0]).toMatchObject({x: 389, y: 393});
    });
});

describe('several objects at once', () => {
    beforeEach(() => {
        setup({decorElements: [decor('chair')]});
        fireEvent.keyDown(document.body, {key: 'a', ctrlKey: true});
    });

    test('locks them together', () => {
        press('Lock');
        expect(canvas().lockedTableIds).toEqual(['a', 'b']);
        expect(decorations()[0].locked).toBe(true);
        expect(canvas().multiSelectedKeys).toBeUndefined();
    });

    test('deletes them, and brings them back from the history', () => {
        press('Delete');
        expect(tables()).toEqual([]);
        press('History');
        expect(screen.getByText('Deleted 3 elements')).toBeInTheDocument();
        fireEvent.click(within(button('History').parentElement!).getByRole('button', {name: 'Undo'}));
        expect(tables()).toHaveLength(2);
    });

    test('selects from the layer list, one at a time or several with Shift', () => {
        press('Layers');
        const list = within(screen.getByRole('list', {name: 'Layers, front to back'}));

        fireEvent.click(list.getByRole('button', {name: 'Chair'}));
        expect(canvas().selectedDecorId).toBe('chair');
        fireEvent.click(list.getByRole('button', {name: 'A'}), {shiftKey: true});
        expect(canvas().multiSelectedKeys).toEqual(['decor:chair', 'table:a']);
    });

    test('reorders layers by dragging one onto another', () => {
        press('Layers');
        const items = () => within(screen.getByRole('list', {name: 'Layers, front to back'})).getAllByRole('listitem');
        const names = () => items().map((item) => item.textContent);

        expect(names()).toEqual(['Chair', 'B', 'A']);
        fireEvent.dragStart(items()[2]);
        fireEvent.dragOver(items()[0]);
        fireEvent.drop(items()[0]);
        expect(names()).toEqual(['A', 'Chair', 'B']);
    });
});

describe('saving, exporting and leaving', () => {
    test('saves the difference, and shows why a save failed without losing the changes', async () => {
        mocks.save.mockRejectedValueOnce(new Error('No connection'));
        setup();
        type('Floor Name', 'Garden');
        press('Save');
        expect(await screen.findByText('The floor wasn’t saved')).toBeInTheDocument();
        press('Save');
        await waitFor(() => expect(button('Save')).toBeDisabled());
        expect(mocks.save).toHaveBeenLastCalledWith(expect.objectContaining({floor: expect.objectContaining({name: 'Main'})}),
            expect.objectContaining({floor: expect.objectContaining({name: 'Garden'})}));
    });

    test('restores the saved floor when changes are discarded', () => {
        setup();
        type('Floor Name', 'Garden');
        press('Discard');
        expect(screen.getByLabelText('Floor Name')).toHaveValue('Main');
    });

    test('leaves without a question when nothing changed', () => {
        const onExit = vi.fn();

        setup({}, {onExit});
        press('Back to floor maps');
        expect(onExit).toHaveBeenCalledOnce();
    });

    test('stays when the question about unsaved changes is closed', () => {
        const onExit = vi.fn();

        setup({}, {onExit});
        type('Floor Name', 'Garden');
        press('Back to floor maps');
        fireEvent.click(within(screen.getByRole('dialog', {name: 'Unsaved changes'})).getByRole('button', {name: 'Close'}));
        expect(onExit).not.toHaveBeenCalled();
    });

    test('downloads both floors in one PDF', async () => {
        mocks.floorPdf.mockResolvedValue('pdf');
        mocks.tables = [table('a', 100), table('up', 100, 100, {level: 2})];
        setup({secondLevel: {canvasWidth: 900, canvasHeight: 900, gridStep: 20, backgroundColor: '#333333'}});
        press('Floor menu');
        fireEvent.click(screen.getByRole('menuitem', {name: 'Export as PDF'}));
        await waitFor(() => expect(mocks.downloadFile).toHaveBeenCalledWith('pdf', 'Main', 'pdf'));
        expect(mocks.floorPdf.mock.calls[0][0].map(({title}: {title: string}) => title)).toEqual(['Main – Floor 1', 'Main – Floor 2']);
    });

    test('downloads the floor on screen as a picture, named after the floor', async () => {
        mocks.floorPng.mockResolvedValue('png');
        setup();
        press('Floor menu');
        fireEvent.mouseEnter(screen.getByRole('menuitem', {name: 'Export as image'}));
        expect(screen.getByRole('menuitem', {name: 'Export as image'})).toHaveFocus();
        fireEvent.click(screen.getByRole('menuitem', {name: 'Export as image'}));
        await waitFor(() => expect(mocks.downloadFile).toHaveBeenCalledWith('png', 'Main', 'png'));
        expect(mocks.floorPdf).not.toHaveBeenCalled();
    });

    test('says that a picture could not be made, without the words of the browser', async () => {
        mocks.floorPng.mockRejectedValue(new Error('Canvas is too large'));
        setup();
        press('Floor menu');
        fireEvent.click(screen.getByRole('menuitem', {name: 'Export as image'}));
        expect(await screen.findByText('The floor wasn’t exported')).toBeInTheDocument();
        expect(screen.queryByText(/Canvas is too large/)).not.toBeInTheDocument();
        expect(mocks.downloadFile).not.toHaveBeenCalled();
    });

    test('gives up on a picture that never finishes drawing', async () => {
        vi.useFakeTimers();

        try {
            mocks.drawnTables = 1;
            setup();
            press('Floor menu');
            fireEvent.click(screen.getByRole('menuitem', {name: 'Export as image'}));
            await act(() => vi.advanceTimersByTimeAsync(6000));
            expect(screen.getByText('The picture of the floor could not be made. Try again or use another format.')).toBeInTheDocument();
        } finally {
            vi.useRealTimers();
        }
    });

    test('says why a floor plan could not be imported, and takes it away when somebody closes it', () => {
        mocks.importError.value = 'This file holds no floor plan.';

        try {
            setup();
            expect(alert()).toHaveTextContent('This file holds no floor plan.');
            fireEvent.click(within(alert()).getByRole('button', {name: 'Close'}));
            expect(mocks.setImportError).toHaveBeenCalledWith(null);
        } finally {
            mocks.importError.value = null;
        }
    });

    test('reports a floor file that could not be downloaded until somebody closes it', () => {
        mocks.downloadFile.mockImplementation(() => {throw new Error('Downloads are blocked');});
        setup();
        press('Floor menu');
        fireEvent.click(screen.getByRole('menuitem', {name: 'Export floor plan'}));
        expect(alert()).toHaveTextContent('The floor wasn’t exported');
        fireEvent.click(within(alert()).getByRole('button', {name: 'Close'}));
        expect(screen.queryByText('The floor wasn’t exported')).not.toBeInTheDocument();
    });
});

describe('access and small screens', () => {
    test('blocks editing when the tables cannot be loaded', () => {
        mocks.tablesFailed = true;
        setup();
        expect(alert()).toHaveTextContent('Unable to load the tables');
        openLibrary('Tables and Seating');
        press('Place Round table');
        expect(tables()).toBeUndefined();
        expect(canvas().interactive).toBe(false);
    });

    test('lets a role without floor rights move tables but not the furniture', () => {
        mocks.bits = new Set(['tables:4']);
        setup({decorElements: [decor('chair')]});
        expect(canvas().interactive).toBe(true);
        expect(canvas().onDecorSelect).toBeUndefined();
        expect(canvas().onStructureChange).toBeUndefined();
        expect(screen.getByLabelText('Floor Name')).toBeDisabled();
        press('Layers');
        expect(button('Chair')).toBeDisabled();
        expect(button('A')).toBeEnabled();
    });

    test('shows one side panel at a time on a small screen', () => {
        useScreen((query) => query === '(max-width: 979px)');
        setup({decorElements: [decor('chair')], structureElements: [wall('w', 100, 500)]});
        const open = () => [button(/library/).getAttribute('aria-pressed'), button('Toggle properties').getAttribute('aria-pressed')];

        expect(open()).toEqual(['false', 'false']);
        press('Show library');
        expect(open()).toEqual(['true', 'false']);
        press('Toggle properties');
        expect(open()).toEqual(['false', 'true']);

        for (const select of [() => clickTable('a'), () => clickDecor('chair'), () => clickStructure('w')]) {
            press('Show library');
            select();
            expect(open()).toEqual(['false', 'true']);
        }
    });
});

describe('typing in the panels', () => {
    const choose = (label: string, option: string) => {
        fireEvent.mouseDown(screen.getByRole('combobox', {name: label}));
        fireEvent.click(screen.getByRole('option', {name: option}));
    };

    test('renames and resizes the floor, and puts back what is not possible', () => {
        setup();
        type('Floor Name', ' Garden ');
        type('Width', '1200');
        type('Height', '1000');
        expect(canvas()).toMatchObject({roomWidth: 1200, roomHeight: 1000});
        expect(screen.getByLabelText('Floor Name')).toHaveValue('Garden');

        type('Floor Name', ' ');
        type('Width', '0');
        type('Height', '12.5');
        expect(screen.getByLabelText('Floor Name')).toHaveValue('Garden');
        expect(screen.getByLabelText('Width')).toHaveValue(1200);
        expect(screen.getByLabelText('Height')).toHaveValue(1000);
        expect(canvas()).toMatchObject({roomWidth: 1200, roomHeight: 1000});
    });

    test('hides the floor settings while something is selected, and opens them on request', () => {
        setup();
        const settings = () => screen.getByRole('button', {name: /Floor Settings/});

        expect(settings()).toHaveAttribute('aria-expanded', 'true');
        clickTable('a');
        expect(settings()).toHaveAttribute('aria-expanded', 'false');
        fireEvent.click(settings());
        expect(settings()).toHaveAttribute('aria-expanded', 'true');
    });

    test('ties a window to a wall, lets go of it, turns it and makes it a door', () => {
        setup({structureElements: [wall('w', 100, 500), {...wall('g', 150, 500), type: 'window', width: 60}]});
        clickStructure('g');
        choose('Wall', 'Wall 1');
        expect(structures()[1].wallId).toBe('w');
        choose('Wall', 'None');
        expect(structures()[1].wallId).toBeUndefined();

        type('Rotation', '30');
        expect(structures()[1].rotation).toBe(30);
        choose('Type', 'Door');
        expect(structures()[1].type).toBe('door');
        press('Flip hinge');
        press('Flip hinge');
        press('Flip side');
        press('Flip side');
        expect(structures()[1]).toMatchObject({hinge: 'left', swing: 'up'});
    });

    test('Enter finishes a number, and a number that stays the same changes nothing', () => {
        setup({structureElements: [wall('w', 100, 500)], decorElements: [decor('sofa'), decor('shapeText')]});
        clickStructure('w');
        const finish = (label: string, value: string) => {
            const field = screen.getByLabelText<HTMLInputElement>(label);

            act(() => field.focus());
            fireEvent.change(field, {target: {value}});
            fireEvent.keyDown(field, {key: 'a'});
            expect(field).toHaveFocus();
            fireEvent.keyDown(field, {key: 'Enter'});
        };

        finish('Length', '300');
        expect(structures()[0].width).toBe(300);
        clickDecor('sofa');
        finish('X', '200');
        expect(decorations()[0].x).toBe(200);
        finish('X', '200');
        clickDecor('shapeText');
        finish('Font size', '40');
        expect(decorations()[1].style).toMatchObject({fontSize: 40});
        finish('Font size', '9000');
        expect(screen.getByLabelText('Font size')).toHaveValue(40);

        press('Undo');
        press('Undo');
        press('Undo');
        expect(button('Undo')).toBeDisabled();
        expect(structures()[0].width).toBe(200);
    });

    test('sets how the text of a label looks', () => {
        setup({decorElements: [decor('shapeText', {name: 'Entrance'})]});
        clickDecor('shapeText');
        choose('Font weight', '700');
        choose('Text alignment', 'right');
        expect(decorations()[0].style).toMatchObject({fontWeight: 700, textAlign: 'right'});
    });

    test('brings an object to the front and sends it back, alone or with others', () => {
        setup({decorElements: [decor('sofa'), decor('chair')]});
        const order = () => canvas().objectOrder?.filter((key) => key.startsWith('decor:')).at(-1);

        clickDecor('sofa');
        press('Bring to front');
        expect(order()).toBe('decor:sofa');
        press('Send to back');
        expect(canvas().objectOrder?.[0]).toBe('decor:sofa');

        fireEvent.keyDown(document.body, {key: 'a', ctrlKey: true});
        press('Send to back');
        press('Bring to front');
        expect(canvas().objectOrder).toHaveLength(4);
    });

    test('moves one layer up and down, and an empty floor says that it is empty', () => {
        setup({structureElements: [wall('w', 100, 500)]});
        press('Layers');
        const names = () => within(screen.getByRole('list', {name: 'Layers, front to back'})).getAllByRole('listitem').map((item) => item.textContent);

        expect(names()).toEqual(['B', 'A', 'Wall']);
        press('Bring Wall forward');
        expect(names()).toEqual(['B', 'Wall', 'A']);
        press('Send Wall backward');
        expect(names()).toEqual(['B', 'A', 'Wall']);
        fireEvent.drop(screen.getAllByRole('listitem')[0]);
        expect(names()).toEqual(['B', 'A', 'Wall']);

        fireEvent.keyDown(document.body, {key: 'a', ctrlKey: true});
        fireEvent.keyDown(document.body, {key: 'Delete'});
        expect(screen.getByText('This floor is empty.')).toBeInTheDocument();
    });

    test('groups objects, marks them in the layers, and takes the group apart', () => {
        setup();
        fireEvent.keyDown(document.body, {key: 'a', ctrlKey: true});
        press(/^Group/);
        press('Layers');
        expect(screen.getAllByTitle('In a group')).toHaveLength(2);
        fireEvent.keyDown(document.body, {key: 'a', ctrlKey: true});
        press(/^Ungroup/);
        expect(screen.queryByTitle('In a group')).not.toBeInTheDocument();
    });
});

describe.each([['light', lightTheme], ['dark', darkTheme]])('the library in the %s theme', (_mode, theme) => {
    test('shows which tool is in use, and its tip is readable', () => {
        render(<ThemeProvider theme={theme}><FloorEditorShell floorMapId='f' activeMap={map}/></ThemeProvider>);
        openLibrary('Structure');
        const line = (name: string) => getComputedStyle(button(name)).borderColor;

        expect(line('Draw wall')).toBe(line('Door'));
        press('Draw wall');
        expect(button('Draw wall')).toHaveAttribute('aria-pressed', 'true');
        expect(line('Draw wall')).not.toBe(line('Door'));
        const tip = getComputedStyle(screen.getByText(/^Tip:/).parentElement!).color;

        expect(getContrastRatio(tip, theme.palette.backgroundInput)).toBeGreaterThanOrEqual(4.5);
    });
});

describe('keys', () => {
    const key = (name: string, options: object = {}) => fireEvent.keyDown(document.body, {key: name, ...options});

    test('Space moves the floor only while it is held, and lets go when the window loses the focus', () => {
        setup();
        key(' ');
        expect(canvas().panMode).toBe(true);
        key(' ', {repeat: true});
        fireEvent.keyUp(document.body, {key: 'a'});
        expect(canvas().panMode).toBe(true);
        fireEvent.keyUp(document.body, {key: ' '});
        expect(canvas().panMode).toBe(false);
        key(' ');
        fireEvent.blur(window);
        expect(canvas().panMode).toBe(false);
    });

    test('a combination that means nothing here is left to the browser, and so is copying text', () => {
        setup();
        expect(key('p', {ctrlKey: true})).toBe(true);
        expect(key('q')).toBe(true);
        vi.spyOn(window, 'getSelection').mockReturnValue({toString: () => 'some text'} as Selection);
        expect(key('c', {ctrlKey: true})).toBe(true);
    });

    test('nothing can be deleted or copied while a preview is open', () => {
        setup();
        key('a', {ctrlKey: true});
        press('Toggle preview');
        key('Delete');
        key('d', {ctrlKey: true});
        expect(tables()).toHaveLength(2);
    });

    test('the Pan button does the same as holding Space', () => {
        setup();
        press('Pan');
        expect(canvas().panMode).toBe(true);
    });
});

describe('moving from one tool to the next', () => {
    const escape = () => fireEvent.keyDown(document.body, {key: 'Escape'});
    const shift = () => fireEvent.pointerDown(screen.getByTestId('canvas'), {shiftKey: true});

    test.each([
        ['placing a table', () => dragToFloor('Place Square table', 500, 700)],
        ['placing a door', () => press('Door')],
        ['drawing a wall', () => press('Draw wall')],
        ['choosing a zone', () => press(/Terrace 1 tables/)],
        ['Escape', escape],
    ])('measuring ends with %s', (_name, next) => {
        setup({decorElements: [zone('terrace', 'Terrace', ['a'])]});
        ['Tables and Seating', 'Structure', 'Zones and Regions', 'Tools'].forEach(openLibrary);
        press('Measure');
        expect(canvas().measureMode).toBe(true);
        next();
        expect(canvas().measureMode).toBe(false);
        expect(canvas().measurePoints).toEqual([]);
    });

    test('Draw wall pressed again puts the tool away', () => {
        setup();
        openLibrary('Structure');
        press('Draw wall');
        press('Draw wall');
        expect(canvas().drawStructureType).toBeNull();
    });

    test('a new wall and a new door are drawn above what is there', () => {
        setup({structureElements: [{...wall('w', 100, 500), layer: 3}]});
        openLibrary('Structure');
        press('Draw wall');
        act(() => canvas().onDrawStructure?.({x: 100, y: 700}, {x: 400, y: 700}));
        press('Door');
        expect(structures().map(({layer}) => layer)).toEqual([3, 4, 5]);
    });

    test('Select pressed while nothing else is in use keeps the selection', () => {
        setup();
        clickTable('a');
        press('Select');
        expect(canvas().selectedTableId).toBe('a');
    });

    test('a tap on the empty floor keeps what was collected with Multi-select', () => {
        setup();
        openLibrary('Tools');
        press('Multi-select');
        clickTable('a');
        clickEmptyFloor();
        expect(canvas().multiSelectedKeys).toEqual(['table:a']);
    });

    test('Shift starts a selection when there is none, by a click and by a rectangle, and adds to several', () => {
        setup({decorElements: [decor('chair')]});
        shift();
        clickTable('a');
        expect(canvas().selectedTableId).toBe('a');
        escape();
        shift();
        act(() => canvas().onMarquee?.({x: 90, y: 90, width: 300, height: 100}));
        expect(canvas().multiSelectedKeys).toEqual(['table:a', 'table:b']);
        shift();
        act(() => canvas().onMarquee?.({x: 490, y: 490, width: 100, height: 100}));
        expect(canvas().multiSelectedKeys).toEqual(['table:a', 'table:b', 'decor:chair']);
        expect(canvas().dragObjects?.('table:a').map(({key}) => key)).toEqual(['table:a', 'table:b', 'decor:chair']);
    });

    test('an object that is neither chosen nor in a group moves alone', () => {
        setup();
        expect(canvas().dragObjects?.('table:a')).toEqual([]);
    });
});

describe('small steps of the editor', () => {
    test('a table taken out of a drawn zone goes back in without changing the zone', () => {
        setup({decorElements: [decor('chair'), zone('bar', 'Bar area', [])]});
        clickDecor('bar');
        press('Select tables on canvas');
        act(() => canvas().onZoneDraw?.({x: 40, y: 40, width: 200, height: 200}));
        clickTable('a');
        expect(assigned('bar')).toEqual([]);
        clickTable('a');
        expect(assigned('bar')).toEqual(['a']);
        expect(decorations()[1]).toMatchObject({x: 40, y: 40, width: 200, height: 200});
        clickTable('b');
        expect(assigned('bar')).toEqual(['a', 'b']);
        expect(decorations()[0]).toMatchObject({id: 'chair', x: 500, y: 500});
    });

    test('a circle keeps its size when only its color changes', () => {
        setup({decorElements: [decor('shapeCircle')]});
        clickDecor('shapeCircle');
        type('Fill color HEX', '#112233');
        expect(decorations()[0]).toMatchObject({width: 60, height: 60, style: {fill: '#112233'}});
    });

    test('a floor that is full takes no more walls or furniture', () => {
        setup({structureElements: Array.from({length: MAX_STRUCTURES}, (_, index) => wall(`w${index}`, 100, 500)),
            decorElements: Array.from({length: MAX_DECOR}, (_, index) => decor('chair', {id: `c${index}`}))});
        openLibrary('Structure');
        openLibrary('Tables and Seating');
        press('Door');
        press('Place Chair');
        press('Draw wall');
        act(() => canvas().onDrawStructure?.({x: 100, y: 700}, {x: 400, y: 700}));
        expect(structures()).toHaveLength(MAX_STRUCTURES);
        expect(decorations()).toHaveLength(MAX_DECOR);
    });

    test('a table is deleted from its properties, which can be folded away', () => {
        setup();
        clickTable('a');
        const heading = button('Properties');

        expect(heading).toHaveAttribute('aria-expanded', 'true');
        fireEvent.click(heading);
        expect(heading).toHaveAttribute('aria-expanded', 'false');
        fireEvent.click(heading);
        press('Delete table');
        expect(tables().map(({id}) => id)).toEqual(['b']);
    });

    test('hiding the properties stops choosing tables for a zone', () => {
        setup({decorElements: [zone('bar', 'Bar area', [])]});
        clickDecor('bar');
        press('Select tables on canvas');
        press('Toggle properties');
        expect(canvas().zoneDrawing).toBe(false);
    });

    test('a role that only changes the furniture can still copy and delete several objects', () => {
        mocks.bits = new Set(['floors:4']);
        setup({decorElements: [decor('chair'), decor('sofa', {x: 700})]});
        fireEvent.keyDown(document.body, {key: 'a', ctrlKey: true});
        fireEvent.keyDown(document.body, {key: 'd', ctrlKey: true});
        expect(decorations()).toHaveLength(4);
        fireEvent.keyDown(document.body, {key: 'Delete'});
        expect(decorations()).toHaveLength(2);
        expect(tables()).toHaveLength(2);
    });

    test('Escape keeps the floor open, and without a page to go back to the editor leads to the floor maps', async () => {
        const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => undefined);

        setup();
        type('Floor Name', 'Garden');
        press('Back to floor maps');
        fireEvent.keyDown(screen.getByRole('dialog', {name: 'Unsaved changes'}), {key: 'Escape'});
        expect(assign).not.toHaveBeenCalled();
        fireEvent.click(await screen.findByRole('button', {name: 'Back to floor maps'}));
        press('Yes');
        expect(assign).toHaveBeenCalledWith('/floor-maps');
    });

    test('on a small screen the library makes room for what is chosen or drawn', () => {
        useScreen((query) => query === '(max-width: 979px)');
        setup();
        const libraryOpen = () => button(/library/).getAttribute('aria-pressed');

        press('Show library');
        fireEvent.keyDown(document.body, {key: 'a', ctrlKey: true});
        expect(libraryOpen()).toBe('false');
        press('Show library');
        openLibrary('Structure');
        press('Draw wall');
        expect(libraryOpen()).toBe('false');
        press('Toggle properties');
        press('Toggle properties');
        expect(button('Toggle properties')).toHaveAttribute('aria-pressed', 'false');
        expect(libraryOpen()).toBe('false');
    });
});
