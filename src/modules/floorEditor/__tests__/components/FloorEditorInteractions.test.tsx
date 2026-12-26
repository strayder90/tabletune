import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import type {FloorMap, Table} from '@/types/firestore';
import type {FloorCanvasProps} from '@modules/floorEditor/types';
import type {CanvasKey} from '@modules/floorEditor/utils/canvasTools';
import FloorEditorShell from '@modules/floorEditor/components/FloorEditorShell';

const mocks = vi.hoisted(() => ({
    bits: new Set<string>(), panelRenders: 0, canvas: {} as unknown, tables: [] as unknown[], draft: undefined as unknown,
}));

vi.mock('@modules/floorEditor/components/FloorCanvas', async () => {
    const {useDraftTables} = await import('@modules/floorEditor/hooks/useFloorDraft');

    return {default: function CanvasDouble(props: FloorCanvasProps) {
        mocks.canvas = props;
        mocks.draft = useDraftTables();

        return <div data-testid='canvas'/>;
    }};
});
vi.mock('@modules/floorEditor/components/LibrarySidebar', () => ({
    FLOOR_DRAG_TYPE: 'table', STRUCTURE_DRAG_TYPE: 'structure', DECOR_DRAG_TYPE: 'decor',
    default: () => {
        mocks.panelRenders++;

        return null;
    },
}));
vi.mock('@modules/floorEditor/components/FloorEditorTopBar', () => ({default: () => null}));
vi.mock('@modules/floorEditor/components/PropertiesPanel', () => ({
    default: ({tableId, canDeleteTable, onToggleLock}: {tableId?: string; canDeleteTable?: boolean; onToggleLock?: () => void}) =>
        <div data-testid='table-properties' data-deletable={String(!!canDeleteTable)}><input aria-label='Label'/>{tableId}<button onClick={onToggleLock}>Toggle lock</button></div>,
}));
vi.mock('@modules/floorEditor/hooks/useCanvasZoom', () => ({
    useCanvasZoom: () => ({scale: 1, position: {x: 0, y: 0}, relativeZoom: 0, transformRef: {current: {x: 0, y: 0, scale: 1}}}),
}));
vi.mock('@/hooks/tables.hooks', () => ({useTablesByFloorMap: () => ({data: mocks.tables, isLoading: false, isError: false})}));
vi.mock('@modules/floorEditor/hooks/useFloorPersistence', () => ({
    useFloorPersistence: () => ({save: vi.fn(), error: null, busy: false, setError: vi.fn()}),
}));
vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: () => ({isReady: true, can: (resource: string, action: number) => mocks.bits.has(`${resource}:${action}`)}),
}));

const table = (id: string, positionX: number): Table => ({id, venueId: 'v', floorMapId: 'f', label: id.toUpperCase(), shape: 'square',
    capacity: 4, positionX, positionY: 100, width: 80, height: 80, rotation: 0, createdAt: '', updatedAt: ''});
const chair = {id: 'c', type: 'chair' as const, x: 500, y: 500, width: 30, height: 30, rotation: 0, locked: false};
const map: FloorMap = {id: 'f', venueId: 'v', organizationId: 'o', name: 'Main', activeMap: false, canvasWidth: 900, canvasHeight: 900,
    gridStep: 20, backgroundColor: '#333333', createdAt: '', updatedAt: '', decorElements: [chair]};

const canvas = () => mocks.canvas as FloorCanvasProps;
const tables = () => mocks.draft as Table[];
const selected = () => canvas().multiSelectedKeys ?? (canvas().selectedTableId ? [`table:${canvas().selectedTableId}`] : []);
const positions = () => Object.fromEntries(tables().map(({id, positionX}) => [id, positionX]));
const press = (key: string, options: object = {}, target: Element | Window = document.body) => fireEvent.keyDown(target, {key, ...options});
const ctrl = (key: string, options: object = {}) => press(key, {ctrlKey: true, ...options});

function click(key: CanvasKey, modifiers: {shiftKey?: boolean; ctrlKey?: boolean} = {}) {
    fireEvent.pointerDown(screen.getByTestId('canvas'), modifiers);
    act(() => {
        const id = key.slice(key.indexOf(':') + 1);

        if (key.startsWith('table:')) canvas().onTableClick?.(id);
        else canvas().onDecorSelect?.(id);
    });
}

function setup(floor: FloorMap = map) {
    render(<FloorEditorShell floorMapId='f' activeMap={floor}/>);
}

describe('floor editor interactions', () => {
    beforeEach(() => {
        mocks.bits = new Set(['tables:2', 'tables:4', 'tables:8', 'floors:4']);
        mocks.tables = [table('a', 100), table('b', 300)];
    });

    test('adds to the selection with Shift or Ctrl, and starts over on a plain click', () => {
        setup();
        click('table:a');
        click('table:b', {shiftKey: true});
        click('decor:c', {ctrlKey: true});
        expect(selected()).toEqual(['table:a', 'table:b', 'decor:c']);
        expect(screen.getByText('3 selected')).toBeInTheDocument();
        click('table:b', {shiftKey: true});
        expect(selected()).toEqual(['table:a', 'decor:c']);
        click('table:b');
        expect(selected()).toEqual(['table:b']);
    });

    test('follows the mouse in the status bar without rendering the panels', () => {
        const media = vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({matches: query.includes('min-width: 1536px'), media: query,
            addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn()}) as unknown as MediaQueryList);

        setup();
        const renders = mocks.panelRenders;

        act(() => canvas().onMouseMove?.({x: 120, y: 80}));
        expect(screen.getByText(/x: 120 {2}y: 80/, {normalizer: (text) => text})).toBeInTheDocument();
        expect(mocks.panelRenders).toBe(renders);
        media.mockRestore();
    });

    test('selects what the drag rectangle touches', () => {
        setup();
        act(() => canvas().onMarquee?.({x: 150, y: 50, width: 200, height: 100}));
        expect(selected()).toEqual(['table:a', 'table:b']);
        press('Escape');
        expect(selected()).toEqual([]);
    });

    test('selects and moves a group as one, until it is ungrouped', () => {
        setup();
        ctrl('a');
        ctrl('g');
        press('Escape');
        click('table:a');
        expect(selected()).toEqual(['table:a', 'table:b', 'decor:c']);
        press('ArrowRight');
        press('ArrowRight', {shiftKey: true});
        expect(positions()).toEqual({a: 121, b: 321});
        ctrl('g', {shiftKey: true});
        press('Escape');
        click('table:a');
        expect(selected()).toEqual(['table:a']);
    });

    test('duplicates and pastes with new names, and undoes each in one step', () => {
        setup();
        act(() => canvas().onMarquee?.({x: 150, y: 50, width: 200, height: 100}));
        ctrl('c');
        ctrl('v');
        expect(tables()).toHaveLength(4);
        expect(new Set(tables().map(({label}) => label)).size).toBe(4);
        expect(selected()).toHaveLength(2);
        expect(canvas().collisions).toEqual([]);
        ctrl('d');
        expect(tables()).toHaveLength(6);
        ctrl('z');
        ctrl('z');
        expect(tables()).toHaveLength(2);
        ctrl('y');
        expect(tables()).toHaveLength(4);
    });

    test('deletes the selection and restores it with one undo', () => {
        setup();
        ctrl('a');
        press('Delete');
        expect(tables()).toEqual([]);
        expect(canvas().decorElements).toEqual([]);
        ctrl('z');
        expect(tables()).toHaveLength(2);
        expect(canvas().decorElements).toEqual([chair]);
    });

    test('leaves the keyboard to focused fields', () => {
        setup();
        click('table:a');
        const field = screen.getByLabelText('Label');

        press('Delete', {}, field);
        press('ArrowRight', {}, field);
        press('a', {ctrlKey: true}, field);
        expect(positions()).toEqual({a: 100, b: 300});
        expect(selected()).toEqual(['table:a']);
    });

    test('protects a locked table from the keyboard, bulk selection and deletion', () => {
        setup({...map, lockedTableIds: ['a']});
        click('table:a');
        press('ArrowRight');
        press('Delete');
        expect(positions()).toEqual({a: 100, b: 300});
        expect(screen.getByTestId('table-properties')).toHaveAttribute('data-deletable', 'false');
        ctrl('a');
        expect(selected()).toEqual(['table:b', 'decor:c']);
        click('table:a');
        fireEvent.click(screen.getByRole('button', {name: 'Toggle lock'}));
        press('Delete');
        expect(positions()).toEqual({b: 300});
    });

    test('only deletes what the role may delete', () => {
        mocks.bits.delete('tables:8');
        setup();
        ctrl('a');
        press('Delete');
        expect(tables()).toHaveLength(2);
        expect(canvas().decorElements).toEqual([]);
    });

    test('lists layers front to back and reorders them', () => {
        setup();
        fireEvent.click(screen.getByRole('button', {name: /Layers/}));
        const layers = () => within(screen.getByRole('list', {name: 'Layers, front to back'})).getAllByRole('listitem').map((item) => item.textContent);

        expect(layers()[0]).toBe('Chair');
        fireEvent.click(screen.getByRole('button', {name: 'Send Chair backward'}));
        expect(layers()[1]).toBe('Chair');
        fireEvent.click(screen.getByRole('button', {name: 'Lock Chair'}));
        expect(canvas().decorElements?.[0].locked).toBe(true);
        expect(screen.getByRole('button', {name: 'Send Chair backward'})).toBeDisabled();
    });

    test('pans while Space is held', () => {
        setup();
        press(' ');
        expect(canvas().panMode).toBe(true);
        fireEvent.keyUp(document.body, {key: ' '});
        expect(canvas().panMode).toBe(false);
    });
});
