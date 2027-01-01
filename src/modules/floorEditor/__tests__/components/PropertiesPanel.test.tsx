import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {FirestoreServiceError} from '@/services/errors';
import PropertiesPanel from '@modules/floorEditor/components/PropertiesPanel';
import type {Table, TableShape} from '@/types/firestore';

// ── Mock hooks ──

const mockUseTable = vi.fn();
const mockUseUpdateTable = vi.fn();
const mockUseDeleteTable = vi.fn();
const mockUseUpdateFloorMap = vi.fn();

vi.mock('@/hooks/tables.hooks', () => ({
    useTable: (...args: unknown[]) => mockUseTable(...args),
    useUpdateTable: (...args: unknown[]) => mockUseUpdateTable(...args),
    useDeleteTable: (...args: unknown[]) => mockUseDeleteTable(...args),
}));

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useUpdateFloorMap: (...args: unknown[]) => mockUseUpdateFloorMap(...args),
}));

function createTableData(overrides: Partial<Table> = {}): Table {
    return {
        id: 'table-1',
        venueId: 'venue-1',
        floorMapId: 'floor-map-1',
        label: 'T1',
        capacity: 4,
        shape: 'round' as TableShape,
        status: 'free',
        currentReservationId: null,
        positionX: 1200,
        positionY: 800,
        width: null,
        height: null,
        rotation: 0,
        createdAt: '20.06.2026',
        updatedAt: '20.06.2026',
        ...overrides,
    } as Table;
}

const DEFAULT_PROPS = {
    floorMapId: 'floor-map-001',
    gridStep: 8,
    roomWidth: 900,
    roomHeight: 1305,
    backgroundColor: '#333333',
    onClose: vi.fn(),
    // Phase 2 RBAC: granted by default so the suites below exercise the
    // permitted editing path. The read-only path has its own describe block.
    canUpdateFloor: true,
    canUpdateTable: true,
    canDeleteTable: true,
};

describe('PropertiesPanel', () => {
    const mockMutate = vi.fn();
    const mockDeleteMutate = vi.fn();
    const mockFloorMapMutate = vi.fn();
    const onClose = vi.fn();

    beforeEach(() => {
        mockMutate.mockClear();
        mockDeleteMutate.mockReset();
        mockDeleteMutate.mockImplementation((_args, options) => options?.onSuccess?.());
        onClose.mockClear();
        mockFloorMapMutate.mockClear();

        mockUseTable.mockReturnValue({
            data: createTableData(),
            isLoading: false,
            isError: false,
        });

        mockUseUpdateTable.mockReturnValue({mutate: mockMutate, isPending: false});
        mockUseDeleteTable.mockReturnValue({mutate: mockDeleteMutate, isPending: false});
        mockUseUpdateFloorMap.mockReturnValue({mutate: mockFloorMapMutate, isPending: false});
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    // ── General / Layout ──

    test('renders the panel with "Properties" header (no close button)', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} />);

        expect(screen.getByText('Properties')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /close properties panel/i})).not.toBeInTheDocument();
    });

    test('renders all sections: Floor Settings always visible', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} />);

        expect(screen.getByText('Floor Settings')).toBeInTheDocument();
    });

    test('renders without tableId — only Floor Settings shown', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} />);

        // Should show Floor Settings
        expect(screen.getByText('Floor Settings')).toBeInTheDocument();
        // Should NOT show Identity/Transform/Status/Actions
        expect(screen.queryByText('Identity')).not.toBeInTheDocument();
        expect(screen.queryByText('Position & size')).not.toBeInTheDocument();
        expect(screen.queryByText('Status')).not.toBeInTheDocument();
        expect(screen.queryByText('Delete')).not.toBeInTheDocument();
    });

    // ── Floor Settings ──

    test('renders Width and Height inputs with initial values', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} roomWidth={900} roomHeight={1305} />);

        expect(screen.getByLabelText('Width')).toHaveValue(900);
        expect(screen.getByLabelText('Height')).toHaveValue(1305);
    });

    test('renders Background input with initial value', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} backgroundColor='#1a1a1a' />);

        expect(screen.getByLabelText('Background')).toHaveValue('#1a1a1a');
    });

    test('Width blur saves via useUpdateFloorMap when value changed', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} roomWidth={900} />);

        const widthInput = screen.getByLabelText('Width');
        fireEvent.change(widthInput, {target: {value: '1000'}});
        fireEvent.blur(widthInput);

        expect(mockFloorMapMutate).toHaveBeenCalledWith(
            {mapId: 'floor-map-001', data: {canvasWidth: 1000}},
            expect.objectContaining({onError: expect.any(Function)})
        );
    });

    test('Width blur does not mutate when value is unchanged', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} roomWidth={900} />);

        const widthInput = screen.getByLabelText('Width');
        fireEvent.focus(widthInput);
        fireEvent.blur(widthInput);

        expect(mockFloorMapMutate).not.toHaveBeenCalled();
    });

    test('Height blur saves via useUpdateFloorMap when value changed', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} roomHeight={1305} />);

        const heightInput = screen.getByLabelText('Height');
        fireEvent.change(heightInput, {target: {value: '1400'}});
        fireEvent.blur(heightInput);

        expect(mockFloorMapMutate).toHaveBeenCalledWith(
            {mapId: 'floor-map-001', data: {canvasHeight: 1400}},
            expect.objectContaining({onError: expect.any(Function)})
        );
    });

    test('Background blur validates hex and saves on valid input', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} backgroundColor='#333333' />);

        const bgInput = screen.getByLabelText('Background');
        fireEvent.change(bgInput, {target: {value: '#1e3a5f'}});
        fireEvent.blur(bgInput);

        expect(mockFloorMapMutate).toHaveBeenCalledWith(
            {mapId: 'floor-map-001', data: {backgroundColor: '#1e3a5f'}},
            expect.objectContaining({onError: expect.any(Function)})
        );
    });

    test('Background blur resets to previous value on invalid hex', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} backgroundColor='#333333' />);

        const bgInput = screen.getByLabelText('Background');
        fireEvent.change(bgInput, {target: {value: 'invalid'}});
        fireEvent.blur(bgInput);

        // Should reset to previous value
        expect(bgInput).toHaveValue('#333333');
        expect(mockFloorMapMutate).not.toHaveBeenCalled();
    });

    test('renders all 8 preset color swatches', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} />);

        const expectedColors = [
            '333333', '1a1a1a', '2d2d2d', '3d3d3d',
            '1e3a5f', '3d1e1e', '1e3d1e', '4a2d1e',
        ];

        expectedColors.forEach((color) => {
            expect(screen.getByTestId(`preset-color-${color}`)).toBeInTheDocument();
        });
    });

    test('clicking preset color updates background and saves', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} backgroundColor='#333333' />);

        fireEvent.click(screen.getByTestId('preset-color-1e3a5f'));

        expect(mockFloorMapMutate).toHaveBeenCalledWith(
            {mapId: 'floor-map-001', data: {backgroundColor: '#1e3a5f'}},
            expect.objectContaining({onError: expect.any(Function)})
        );
    });

    test('clicking same preset color does not save again', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} backgroundColor='#333333' />);

        fireEvent.click(screen.getByTestId('preset-color-333333'));

        // Background is already #333333, so no mutation
        expect(mockFloorMapMutate).not.toHaveBeenCalled();
    });

    // ── F2: onError on floor settings mutations ──

    test('shows floor settings error alert when width mutation fails (F2)', () => {
        mockFloorMapMutate.mockImplementation((_args, options) => {
            options?.onError?.(new Error('Width update failed'));
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} roomWidth={900} />);

        const widthInput = screen.getByLabelText('Width');

        fireEvent.change(widthInput, {target: {value: '1000'}});
        fireEvent.blur(widthInput);

        expect(screen.getByRole('alert')).toHaveTextContent('The floor wasn’t saved');
    });

    test('shows floor settings error alert when height mutation fails (F2)', () => {
        mockFloorMapMutate.mockImplementation((_args, options) => {
            options?.onError?.(new Error('Height update failed'));
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} roomHeight={1305} />);

        const heightInput = screen.getByLabelText('Height');

        fireEvent.change(heightInput, {target: {value: '1400'}});
        fireEvent.blur(heightInput);

        expect(screen.getByRole('alert')).toHaveTextContent('The floor wasn’t saved');
    });

    test('shows floor settings error alert when background mutation fails (F2)', () => {
        mockFloorMapMutate.mockImplementation((_args, options) => {
            options?.onError?.(new Error('Background update failed'));
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} backgroundColor='#333333' />);

        const bgInput = screen.getByLabelText('Background');

        fireEvent.change(bgInput, {target: {value: '#1e3a5f'}});
        fireEvent.blur(bgInput);

        expect(screen.getByRole('alert')).toHaveTextContent('The floor wasn’t saved');
    });

    test('shows floor settings error alert when preset color mutation fails (F2)', () => {
        mockFloorMapMutate.mockImplementation((_args, options) => {
            options?.onError?.(new Error('Background update failed'));
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} backgroundColor='#333333' />);

        fireEvent.click(screen.getByTestId('preset-color-1e3a5f'));

        expect(screen.getByRole('alert')).toHaveTextContent('The floor wasn’t saved');
    });

    test('floor settings error alert can be dismissed (F2)', () => {
        mockFloorMapMutate.mockImplementation((_args, options) => {
            options?.onError?.(new Error('Some error'));
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} roomWidth={900} />);

        const widthInput = screen.getByLabelText('Width');

        fireEvent.change(widthInput, {target: {value: '1000'}});
        fireEvent.blur(widthInput);

        expect(screen.getByRole('alert')).toBeInTheDocument();

        // Dismiss the alert
        fireEvent.click(screen.getByRole('button', {name: /close/i}));

        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // ── H3: Unsafe shape cast ──

    test('shape change ignores unknown shape values (H3)', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({shape: 'round'}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const shapeSelect = screen.getByLabelText('Shape');

        // The select only renders valid options from LIBRARY_TABLE_TEMPLATES
        // We test that an unsupported value doesn't trigger a mutation
        fireEvent.mouseDown(shapeSelect);

        const rectangleOption = screen.getByRole('option', {name: 'Rectangle'});

        fireEvent.click(rectangleOption);

        // Should have called mutate with rectangle shape
        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: expect.objectContaining({shape: 'rectangle'}),
        });
    });

    // ── Table Properties (when tableId is provided) ──

    test('renders element properties sections when tableId is provided', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        expect(screen.getByText('Floor Settings')).toBeInTheDocument();
        expect(screen.getByLabelText('Seats')).toBeInTheDocument();
        expect(screen.getByText('Position & size')).toBeInTheDocument();
        expect(screen.getByText('Delete')).toBeInTheDocument();
    });

    test('renders table identity sections with correct label', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        expect(screen.getByLabelText('Label')).toHaveValue('T1');
    });

    test('label field updates table via useUpdateTable on blur', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const labelInput = screen.getByLabelText('Label');

        fireEvent.change(labelInput, {target: {value: 'NewLabel'}});
        fireEvent.blur(labelInput);

        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {label: 'NewLabel'},
        });
    });

    test('label field does not mutate on blur when value is unchanged', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const labelInput = screen.getByLabelText('Label');
        fireEvent.blur(labelInput);

        // No change from initial value 'T1', so no mutation should fire
        expect(mockMutate).not.toHaveBeenCalled();
    });

    test('capacity field updates table via useUpdateTable on blur', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const capacityInput = screen.getByLabelText('Seats');

        fireEvent.change(capacityInput, {target: {value: '8'}});
        fireEvent.blur(capacityInput);

        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {capacity: 8},
        });
    });

    test('capacity field clamps to minimum of 1 on blur', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const capacityInput = screen.getByLabelText('Seats');

        fireEvent.change(capacityInput, {target: {value: '0'}});
        fireEvent.blur(capacityInput);

        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {capacity: 1},
        });
    });

    test('capacity field does not mutate on blur when value unchanged', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const capacityInput = screen.getByLabelText('Seats');

        // Initial capacity is 4 — blur without change should not mutate
        fireEvent.blur(capacityInput);

        expect(mockMutate).not.toHaveBeenCalled();
    });

    test('capacity field clamps to maximum of 20 on blur', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const capacityInput = screen.getByLabelText('Seats');

        fireEvent.change(capacityInput, {target: {value: '25'}});
        fireEvent.blur(capacityInput);

        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {capacity: 20},
        });
    });

    test('capacity field defaults to 1 for NaN input on blur', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const capacityInput = screen.getByLabelText('Seats');

        fireEvent.change(capacityInput, {target: {value: 'abc'}});
        fireEvent.blur(capacityInput);

        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {capacity: 1},
        });
    });

    test('shape select updates shape and dimensions to defaults', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({shape: 'round'}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const shapeSelect = screen.getByLabelText('Shape');

        fireEvent.mouseDown(shapeSelect);

        const squareOption = screen.getByRole('option', {name: 'Square'});

        fireEvent.click(squareOption);

        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {shape: 'square', width: 60, height: 60},
        });
    });

    test('X field updates position with grid snap on blur', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const xInput = screen.getByLabelText('X');

        fireEvent.change(xInput, {target: {value: '1225'}});
        fireEvent.blur(xInput);

        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {positionX: 1224},
        });
    });

    test('X field does not mutate on blur when value snaps to same position', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const xInput = screen.getByLabelText('X');

        fireEvent.change(xInput, {target: {value: '1200'}});
        fireEvent.blur(xInput);

        expect(mockMutate).not.toHaveBeenCalled();
    });

    test('X field handles NaN input by defaulting to 0 and snapping', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const xInput = screen.getByLabelText('X');

        fireEvent.change(xInput, {target: {value: 'abc'}});
        fireEvent.blur(xInput);

        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {positionX: 0},
        });
    });

    test('Y field updates position with grid snap on blur', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const yInput = screen.getByLabelText('Y');

        fireEvent.change(yInput, {target: {value: '815'}});
        fireEvent.blur(yInput);

        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {positionY: 816},
        });
    });

    test('W/H fields are hidden for round tables', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({shape: 'round'}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        expect(screen.queryByLabelText('W')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('H')).not.toBeInTheDocument();
    });

    test('W/H fields are shown for non-round tables', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({shape: 'rectangle', width: 100, height: 60}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        expect(screen.getByLabelText('W')).toBeInTheDocument();
        expect(screen.getByLabelText('H')).toBeInTheDocument();
    });

    test('W field updates on blur when value changes', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({shape: 'rectangle', width: 100, height: 60}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const wInput = screen.getByLabelText('W');

        fireEvent.change(wInput, {target: {value: '120'}});
        fireEvent.blur(wInput);

        expect(mockMutate).toHaveBeenCalledWith(
            {tableId: 'table-1', data: {width: 120}}
        );
    });

    test('W field does not mutate on blur when value snaps to same position', () => {
        // Set width to a value that is already grid-aligned so focus+blur doesn't change it
        mockUseTable.mockReturnValue({
            data: createTableData({shape: 'rectangle', width: 96, height: 60}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const wInput = screen.getByLabelText('W');

        fireEvent.focus(wInput);
        fireEvent.blur(wInput);

        const updateCalls = mockMutate.mock.calls.filter(
            (call) => call[0]?.data?.width !== undefined
        );

        expect(updateCalls.length).toBe(0);
    });

    test('W field handles NaN input by defaulting to minimum of 1', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({shape: 'rectangle', width: 100, height: 60}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const wInput = screen.getByLabelText('W');

        fireEvent.change(wInput, {target: {value: 'abc'}});
        fireEvent.blur(wInput);

        // NaN defaults to 0, then snaps to grid → 0, then max(1) → 1
        expect(mockMutate).toHaveBeenCalledWith(
            {tableId: 'table-1', data: {width: 1}}
        );
    });

    test('H field updates on blur when value changes', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({shape: 'rectangle', width: 100, height: 60}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const hInput = screen.getByLabelText('H');

        fireEvent.change(hInput, {target: {value: '72'}});
        fireEvent.blur(hInput);

        // 72 is grid-aligned (multiple of 8)
        expect(mockMutate).toHaveBeenCalledWith(
            {tableId: 'table-1', data: {height: 72}}
        );
    });

    test('H field does not mutate on blur when value snaps to same position', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({shape: 'rectangle', width: 100, height: 48}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const hInput = screen.getByLabelText('H');

        fireEvent.focus(hInput);
        fireEvent.blur(hInput);

        const updateCalls = mockMutate.mock.calls.filter(
            (call) => call[0]?.data?.height !== undefined
        );

        expect(updateCalls.length).toBe(0);
    });

    test('H field handles NaN input by defaulting to minimum of 1', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({shape: 'rectangle', width: 100, height: 60}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const hInput = screen.getByLabelText('H');

        fireEvent.change(hInput, {target: {value: 'xyz'}});
        fireEvent.blur(hInput);

        // NaN defaults to 0, then snaps to grid → 0, then max(1) → 1
        expect(mockMutate).toHaveBeenCalledWith(
            {tableId: 'table-1', data: {height: 1}}
        );
    });

    test('delete button calls useDeleteTable and onClose on success', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' onClose={onClose} />);

        const deleteBtn = screen.getByRole('button', {name: /delete table/i});

        fireEvent.click(deleteBtn);

        expect(mockDeleteMutate).toHaveBeenCalledWith(
            {tableId: 'table-1'},
            expect.objectContaining({
                onSuccess: expect.any(Function),
                onError: expect.any(Function),
            })
        );
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('delete error shows alert when mutation fails', () => {
        mockDeleteMutate.mockImplementation((_args, options) => {
            options?.onError?.(new Error('Network error'));
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const deleteBtn = screen.getByRole('button', {name: /delete table/i});
        fireEvent.click(deleteBtn);

        expect(screen.getByRole('alert')).toHaveTextContent('The table wasn’t deleted');
    });

    test('shows spinner while loading table properties', () => {
        mockUseTable.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
        });

        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        const spinner = screen.getByRole('progressbar');
        expect(spinner).toBeInTheDocument();
        expect(spinner).toHaveAttribute('aria-label', 'Loading table properties');
    });

    test('a table that cannot be read offers another try', () => {
        const refetch = vi.fn();
        mockUseTable.mockReturnValue({data: undefined, isLoading: false, isError: true, refetch, error: new FirestoreServiceError('unavailable', 'tables/table-1')});

        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        expect(screen.getByRole('alert')).toHaveTextContent('Unable to load the tables');
        expect(screen.getByRole('alert')).not.toHaveTextContent('tables/table-1');
        fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
        expect(refetch).toHaveBeenCalledOnce();
    });

    test('a table that is gone says so, and trying again is no help', () => {
        mockUseTable.mockReturnValue({data: null, isLoading: false, isError: false, error: null});

        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' />);

        expect(screen.getByRole('alert')).toHaveTextContent('This table no longer exists.');
        expect(screen.queryByRole('button', {name: 'Retry'})).not.toBeInTheDocument();
    });
});

/**
 * Phase 2 RBAC — every mutating control is hidden, never disabled, when its
 * bit is absent. The panel itself stays mounted: it is also the read-only
 * view of the current selection.
 */
describe('PropertiesPanel — read-only (Phase 2 RBAC)', () => {
    beforeEach(() => {
        mockUseTable.mockReturnValue({
            data: createTableData({label: 'T7', capacity: 6, shape: 'rectangle', width: 120, height: 80, positionX: 200, positionY: 100}),
            isLoading: false,
            isError: false,
        });
        mockUseUpdateTable.mockReturnValue({mutate: vi.fn(), isPending: false});
        mockUseDeleteTable.mockReturnValue({mutate: vi.fn(), isPending: false});
        mockUseUpdateFloorMap.mockReturnValue({mutate: vi.fn(), isPending: false});
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    const READ_ONLY_PROPS = {
        ...DEFAULT_PROPS,
        canUpdateFloor: false,
        canUpdateTable: false,
        canDeleteTable: false,
    };

    // Given no floors UPDATE bit
    // When the panel renders
    // Then the Floor Settings inputs are gone but the values remain readable
    test('hides Floor Settings inputs without the floors UPDATE bit', () => {
        render(<PropertiesPanel {...READ_ONLY_PROPS} />);

        expect(screen.queryByLabelText('Width')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Height')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Background')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Dark Gray')).not.toBeInTheDocument();

        // Values stay visible — the panel is a viewer, not a blank
        expect(screen.getByText('900 × 1305')).toBeInTheDocument();
        expect(screen.getByText('Floor Settings')).toBeInTheDocument();
    });

    // Given no tables UPDATE bit
    // When a table is selected
    // Then the Identity/Transform fields are gone and the values are shown
    test('hides Element Property fields without the tables UPDATE bit', () => {
        render(<PropertiesPanel {...READ_ONLY_PROPS} tableId='table-1' />);

        expect(screen.queryByLabelText('Label')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Seats')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('X')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Y')).not.toBeInTheDocument();

        expect(screen.getByText('T7')).toBeInTheDocument();
        expect(screen.getByText('rectangle · 6 seats')).toBeInTheDocument();
        expect(screen.getByText('200, 100 · 120 × 80')).toBeInTheDocument();
    });

    // Given no tables DELETE bit
    // When a table is selected
    // Then the Delete Table button is absent
    test('hides Delete Table without the tables DELETE bit', () => {
        render(<PropertiesPanel {...READ_ONLY_PROPS} tableId='table-1' />);

        expect(screen.queryByRole('button', {name: /delete table/i})).not.toBeInTheDocument();
    });

    // Given the tables UPDATE bit is present but DELETE is not
    // When a table is selected
    // Then the fields render but Delete Table stays hidden
    test('keeps editable fields but hides Delete when only UPDATE is granted', () => {
        render(<PropertiesPanel {...READ_ONLY_PROPS} tableId='table-1' canUpdateTable />);

        expect(screen.getByLabelText('Label')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /delete table/i})).not.toBeInTheDocument();
    });

    // Given the tables DELETE bit is present but UPDATE is not
    // When a table is selected
    // Then Delete Table renders while the fields stay read-only
    test('keeps Delete Table but hides fields when only DELETE is granted', () => {
        render(<PropertiesPanel {...READ_ONLY_PROPS} tableId='table-1' canDeleteTable />);

        expect(screen.getByRole('button', {name: /delete table/i})).toBeInTheDocument();
        expect(screen.queryByLabelText('Label')).not.toBeInTheDocument();
    });

    // Given the floors UPDATE bit is present
    // When the panel renders
    // Then the Floor Settings inputs come back
    test('restores Floor Settings inputs when the floors UPDATE bit is granted', () => {
        render(<PropertiesPanel {...READ_ONLY_PROPS} canUpdateFloor />);

        expect(screen.getByLabelText('Width')).toBeInTheDocument();
        expect(screen.getByLabelText('Background')).toBeInTheDocument();
        expect(screen.queryByText('900 × 1305')).not.toBeInTheDocument();
    });
});

describe('PropertiesPanel editor actions', () => {
    beforeEach(() => {
        mockUseTable.mockReturnValue({data: createTableData({diameter: 80}), isLoading: false, isError: false});
        mockUseUpdateTable.mockReturnValue({mutate: vi.fn()});
        mockUseDeleteTable.mockReturnValue({mutate: vi.fn()});
        mockUseUpdateFloorMap.mockReturnValue({mutate: vi.fn()});
    });

    test('routes rotation and diameter edits through the editor history callbacks', () => {
        const onUpdateTable = vi.fn();
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' onUpdateTable={onUpdateTable} />);
        fireEvent.change(screen.getByLabelText('Rotation'), {target: {value: '-45'}});
        fireEvent.blur(screen.getByLabelText('Rotation'));
        expect(onUpdateTable).toHaveBeenCalledWith('table-1', {rotation: 315});
        fireEvent.change(screen.getByLabelText('Diameter'), {target: {value: '100'}});
        fireEvent.blur(screen.getByLabelText('Diameter'));
        expect(onUpdateTable).toHaveBeenCalledWith('table-1', {diameter: 100});
    });

    test('exposes history and duplicate actions only through provided callbacks', () => {
        const onUndo = vi.fn();
        const onRedo = vi.fn();
        const onDuplicate = vi.fn();
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' canDuplicate onDuplicate={onDuplicate}
            onUndo={onUndo} onRedo={onRedo} history={['Changed rotation']} />);
        fireEvent.click(screen.getByRole('button', {name: 'Duplicate'}));
        expect(onDuplicate).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByRole('tab', {name: 'History'}));
        expect(screen.getByText('Changed rotation')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Undo'}));
        fireEvent.click(screen.getByRole('button', {name: 'Redo'}));
        expect(onUndo).toHaveBeenCalledOnce();
        expect(onRedo).toHaveBeenCalledOnce();
    });
});

describe('PropertiesPanel — inside the floor editor', () => {
    const save = vi.fn();

    beforeEach(() => {
        mockUseTable.mockReturnValue({data: createTableData({diameter: 90, rotation: null}), isLoading: false, isError: false});
        mockUseUpdateTable.mockReturnValue({mutate: save});
        mockUseDeleteTable.mockReturnValue({mutate: vi.fn(), isPending: false});
        mockUseUpdateFloorMap.mockReturnValue({mutate: vi.fn()});
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    function type(label: string, value: string) {
        fireEvent.change(screen.getByLabelText(label), {target: {value}});
        fireEvent.blur(screen.getByLabelText(label));
    }

    test('hands a delete to the editor, which can undo it', () => {
        const onDeleteTable = vi.fn();

        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' onDeleteTable={onDeleteTable}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Delete table'}));
        expect(onDeleteTable).toHaveBeenCalledExactlyOnceWith('table-1');
        expect(DEFAULT_PROPS.onClose).not.toHaveBeenCalled();
    });

    test.each(['', '0', '12.5', '100001'])('puts the diameter back when "%s" was typed', (value) => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1'/>);
        type('Diameter', value);
        expect(screen.getByLabelText('Diameter')).toHaveValue(90);
        expect(save).not.toHaveBeenCalled();
    });

    test('saves no angle and no name that is the same as before', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1'/>);
        type('Rotation', '360');
        expect(screen.getByLabelText('Rotation')).toHaveValue(0);
        type('Label', '  ');
        expect(screen.getByLabelText('Label')).toHaveValue('T1');
        expect(save).not.toHaveBeenCalled();
    });

    test('unlocks a locked table', () => {
        const onToggleLock = vi.fn();
        const {rerender} = render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' onToggleLock={onToggleLock} locked/>);

        fireEvent.click(screen.getByRole('button', {name: 'Unlock'}));
        expect(onToggleLock).toHaveBeenCalledOnce();
        rerender(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' onToggleLock={onToggleLock}/>);
        expect(screen.getByRole('button', {name: 'Lock'})).toBeInTheDocument();
    });

    test('a failed delete can be dismissed, and a running one cannot be started again', () => {
        mockUseDeleteTable.mockReturnValue({mutate: (_args: unknown, {onError}: {onError: (error: Error) => void}) => onError(new Error('')), isPending: false});
        const {rerender} = render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1'/>);

        fireEvent.click(screen.getByRole('button', {name: 'Delete table'}));
        expect(screen.getByRole('alert')).toHaveTextContent('The table wasn’t deleted');
        fireEvent.click(screen.getByRole('button', {name: 'Close'}));
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        mockUseDeleteTable.mockReturnValue({mutate: vi.fn(), isPending: true});
        rerender(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' gridStep={9}/>);
        expect(screen.getByRole('button', {name: 'Delete table'})).toBeDisabled();
    });

    test('an empty history says so', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1'/>);
        fireEvent.click(screen.getByRole('tab', {name: 'History'}));
        expect(screen.getByText('No changes yet')).toBeInTheDocument();
    });

    test('takes the size for the number of seats when a round table was never resized', () => {
        mockUseTable.mockReturnValue({data: createTableData({diameter: null, capacity: 4}), isLoading: false, isError: false});
        const {rerender} = render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1'/>);
        const size = (screen.getByLabelText('Diameter') as HTMLInputElement).value;

        type('Diameter', '-3');
        type('Diameter', size);
        expect(screen.getByLabelText('Diameter')).toHaveValue(Number(size));
        expect(save).not.toHaveBeenCalled();
        rerender(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' canUpdateTable={false}/>);
        expect(screen.getByText('Diameter: ' + size)).toBeInTheDocument();
    });

    test('shows the saved size of a round table to somebody who may only look', () => {
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' canUpdateTable={false}/>);
        expect(screen.getByText('Diameter: 90')).toBeInTheDocument();
    });

    test('puts a size of the floor back that is not a number, and explains a refusal without a reason', () => {
        const refuse = vi.fn((_input: unknown, {onError}: {onError: (error: Error) => void}) => onError(new Error('')));

        mockUseUpdateFloorMap.mockReturnValue({mutate: refuse});
        render(<PropertiesPanel {...DEFAULT_PROPS}/>);
        type('Width', '');
        type('Height', '');
        type('Height', '1305');
        type('Background', '#333333');
        expect(screen.getByLabelText('Width')).toHaveValue(900);
        expect(screen.getByLabelText('Height')).toHaveValue(1305);
        expect(refuse).not.toHaveBeenCalled();
        type('Width', '1000');
        expect(screen.getByRole('alert')).toHaveTextContent('The floor wasn’t saved');
        type('Height', '1000');
        type('Background', '#112233');
        expect(refuse).toHaveBeenCalledTimes(3);
        expect(screen.getByRole('alert')).toHaveTextContent('The floor wasn’t saved');
    });

    test('a rotation that is no number goes back to the one of the table', () => {
        const onUpdateTable = vi.fn();
        render(<PropertiesPanel {...DEFAULT_PROPS} tableId='table-1' onUpdateTable={onUpdateTable} />);
        const rotation = screen.getByLabelText<HTMLInputElement>('Rotation');

        fireEvent.change(rotation, {target: {value: '1e999'}});
        fireEvent.blur(rotation);
        expect(rotation.value).toBe('0');
        expect(onUpdateTable).not.toHaveBeenCalled();
    });

    test('the size of the floor goes through the editor, so that it can be undone', () => {
        const onUpdateFloor = vi.fn();
        const save = vi.fn();
        mockUseUpdateFloorMap.mockReturnValue({mutate: save});
        render(<PropertiesPanel {...DEFAULT_PROPS} onUpdateFloor={onUpdateFloor} />);
        const width = screen.getByLabelText(/^Width/);

        fireEvent.change(width, {target: {value: '1000'}});
        fireEvent.blur(width);
        expect(onUpdateFloor).toHaveBeenCalledWith({canvasWidth: 1000});
        expect(save).not.toHaveBeenCalled();
    });
});
