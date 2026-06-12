import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

// ── Mock hooks ──

const mockUseTable = vi.fn();
const mockUseUpdateTable = vi.fn();
const mockUseDeleteTable = vi.fn();

vi.mock('@/hooks/tables.hooks', () => ({
    useTable: (...args: unknown[]) => mockUseTable(...args),
    useUpdateTable: (...args: unknown[]) => mockUseUpdateTable(...args),
    useDeleteTable: (...args: unknown[]) => mockUseDeleteTable(...args),
}));

// Mock MUI icons
vi.mock('@mui/icons-material/Close', () => ({
    default: function MockCloseIcon() {
        return <span data-testid='close-icon' />;
    },
}));

import PropertiesPanel from '@modules/floorEditor/components/PropertiesPanel';
import type {Table, TableShape} from '@/types/firestore';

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
        createdAt: {seconds: 1000, nanoseconds: 0} as Table['createdAt'],
        updatedAt: {seconds: 1000, nanoseconds: 0} as Table['updatedAt'],
        ...overrides,
    } as Table;
}

describe('PropertiesPanel', () => {
    const mockMutate = vi.fn();
    const mockDeleteMutate = vi.fn();
    const onClose = vi.fn();

    beforeEach(() => {
        mockMutate.mockClear();
        mockDeleteMutate.mockReset();
        mockDeleteMutate.mockImplementation((_args, options) => options?.onSuccess?.());
        onClose.mockClear();

        mockUseTable.mockReturnValue({
            data: createTableData(),
            isLoading: false,
            isError: false,
        });

        mockUseUpdateTable.mockReturnValue({mutate: mockMutate, isPending: false});
        mockUseDeleteTable.mockReturnValue({mutate: mockDeleteMutate, isPending: false});
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    test('renders the panel with title and close button', () => {
        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        expect(screen.getByText('Table Properties')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /close properties panel/i})).toBeInTheDocument();
    });

    test('renders all sections: Identity, Transform, Status, Actions', () => {
        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        expect(screen.getByText('Identity')).toBeInTheDocument();
        expect(screen.getByText('Transform')).toBeInTheDocument();
        expect(screen.getByText('Status')).toBeInTheDocument();
        expect(screen.getByText('Delete Table')).toBeInTheDocument();
    });

    test('calls onClose when close button clicked', () => {
        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        fireEvent.click(screen.getByRole('button', {name: /close properties panel/i}));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('label field updates table via useUpdateTable on blur', () => {
        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const labelInput = screen.getByLabelText('Label');

        fireEvent.change(labelInput, {target: {value: 'NewLabel'}});
        fireEvent.blur(labelInput);

        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {label: 'NewLabel'},
        });
    });

    test('label field does not mutate on blur when value is unchanged', () => {
        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const labelInput = screen.getByLabelText('Label');
        fireEvent.blur(labelInput);

        // No change from initial value 'T1', so no mutation should fire
        expect(mockMutate).not.toHaveBeenCalled();
    });

    test('capacity field updates table via useUpdateTable on blur', () => {
        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const capacityInput = screen.getByLabelText('Capacity');

        fireEvent.change(capacityInput, {target: {value: '8'}});
        fireEvent.blur(capacityInput);

        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {capacity: 8},
        });
    });

    test('capacity field clamps to minimum of 1 on blur', () => {
        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const capacityInput = screen.getByLabelText('Capacity');

        fireEvent.change(capacityInput, {target: {value: '0'}});
        fireEvent.blur(capacityInput);

        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {capacity: 1},
        });
    });

    test('capacity field does not mutate on blur when value unchanged', () => {
        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const capacityInput = screen.getByLabelText('Capacity');

        // Initial capacity is 4 — blur without change should not mutate
        fireEvent.blur(capacityInput);

        expect(mockMutate).not.toHaveBeenCalled();
    });

    test('capacity field clamps to maximum of 20 on blur', () => {
        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const capacityInput = screen.getByLabelText('Capacity');

        fireEvent.change(capacityInput, {target: {value: '25'}});
        fireEvent.blur(capacityInput);

        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {capacity: 20},
        });
    });

    test('capacity field defaults to 1 for NaN input on blur', () => {
        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const capacityInput = screen.getByLabelText('Capacity');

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

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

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
        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const xInput = screen.getByLabelText('X');

        fireEvent.change(xInput, {target: {value: '1225'}});
        fireEvent.blur(xInput);

        // 1225 snapped to nearest 24 = 1225/24 ≈ 51.042 → 51 * 24 = 1224
        // 1224 !== initial positionX (1200) → mutation fires
        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {positionX: 1224},
        });
    });

    test('X field does not mutate on blur when value snaps to same position', () => {
        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const xInput = screen.getByLabelText('X');

        // 1200 is already snapped to grid (1200/24 = 50 exactly)
        fireEvent.change(xInput, {target: {value: '1200'}});
        fireEvent.blur(xInput);

        // Snapped value (1200) === initial positionX (1200) → no mutation
        expect(mockMutate).not.toHaveBeenCalled();
    });

    test('X field handles NaN input by defaulting to 0 and snapping', () => {
        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const xInput = screen.getByLabelText('X');

        fireEvent.change(xInput, {target: {value: 'abc'}});
        fireEvent.blur(xInput);

        // NaN → 0, snapToGrid(0, 24) = 0, 0 !== 1200 → mutation fires
        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {positionX: 0},
        });
    });

    test('Y field updates position with grid snap on blur', () => {
        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const yInput = screen.getByLabelText('Y');

        fireEvent.change(yInput, {target: {value: '815'}});
        fireEvent.blur(yInput);

        // 815 snapped to nearest 24 = 815/24 = 33.958... → 34 * 24 = 816
        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {positionY: 816},
        });
    });

    test('Y field does not mutate on blur when value snaps to same position', () => {
        // Use a pre-snapped Y value of 792 (33 * 24)
        mockUseTable.mockReturnValue({
            data: createTableData({positionY: 792}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const yInput = screen.getByLabelText('Y');

        fireEvent.change(yInput, {target: {value: '800'}});
        fireEvent.blur(yInput);

        // 800 snapped to nearest 24 = 33.33... → 33 * 24 = 792
        // 792 === initial positionY (792) → no mutation
        expect(mockMutate).not.toHaveBeenCalled();
    });

    test('W/H fields are hidden for round tables', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({shape: 'round'}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        expect(screen.queryByLabelText('W')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('H')).not.toBeInTheDocument();
    });

    test('W/H fields are shown for non-round tables', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({shape: 'square', width: 60, height: 60}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        expect(screen.getByLabelText('W')).toBeInTheDocument();
        expect(screen.getByLabelText('H')).toBeInTheDocument();
    });

    test('W field snaps to grid on blur', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({shape: 'square', width: 66, height: 60}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const wInput = screen.getByLabelText('W');

        fireEvent.change(wInput, {target: {value: '67'}});
        fireEvent.blur(wInput);

        // 67 snapped to nearest 24 = 67/24 ≈ 2.79 → 3 * 24 = 72
        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {width: 72},
        });
    });

    test('W field handles NaN input by defaulting to 0, snapping, then min 1', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({shape: 'square', width: 66, height: 60}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const wInput = screen.getByLabelText('W');

        fireEvent.change(wInput, {target: {value: 'abc'}});
        fireEvent.blur(wInput);

        // NaN → 0, snapToGrid(0, 24) = 0, Math.max(0, 1) = 1
        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {width: 1},
        });
    });

    test('H field snaps to grid on blur', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({shape: 'square', width: 60, height: 60}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const hInput = screen.getByLabelText('H');

        fireEvent.change(hInput, {target: {value: '71'}});
        fireEvent.blur(hInput);

        // 71 snapped to nearest 24 = 71/24 ≈ 2.958 → 3 * 24 = 72
        expect(mockMutate).toHaveBeenCalledWith({
            tableId: 'table-1',
            data: {height: 72},
        });
    });

    test('delete button calls useDeleteTable and onClose on success', () => {
        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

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

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const deleteBtn = screen.getByRole('button', {name: /delete table/i});
        fireEvent.click(deleteBtn);

        expect(screen.getByRole('alert')).toHaveTextContent('Network error');
        expect(onClose).not.toHaveBeenCalled();
    });

    test('delete error shows fallback message when error has no message', () => {
        mockDeleteMutate.mockImplementation((_args, options) => {
            options?.onError?.({});
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const deleteBtn = screen.getByRole('button', {name: /delete table/i});
        fireEvent.click(deleteBtn);

        expect(screen.getByRole('alert')).toHaveTextContent('Failed to delete table');
    });

    test('delete error can be dismissed via alert close button', () => {
        mockDeleteMutate.mockImplementation((_args, options) => {
            options?.onError?.(new Error('Fail'));
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const deleteBtn = screen.getByRole('button', {name: /delete table/i});
        fireEvent.click(deleteBtn);

        expect(screen.getByRole('alert')).toBeInTheDocument();

        // Dismiss the alert via its close button (aria-label 'Close')
        fireEvent.click(screen.getByRole('button', {name: /^close$/i}));
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    test('status chip shows correct label and color for free status', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({status: 'free'}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const chip = screen.getByText('Free');

        expect(chip).toBeInTheDocument();
    });

    test('status chip shows reserved label', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({status: 'reserved'}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        expect(screen.getByText('Reserved')).toBeInTheDocument();
    });

    test('status chip shows confirmed label', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({status: 'confirmed'}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        expect(screen.getByText('Confirmed')).toBeInTheDocument();
    });

    test('status chip shows occupied label', () => {
        mockUseTable.mockReturnValue({
            data: createTableData({status: 'occupied'}),
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        expect(screen.getByText('Occupied')).toBeInTheDocument();
    });

    test('shows spinner while loading with aria-label', () => {
        mockUseTable.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const spinner = screen.getByRole('progressbar');
        expect(spinner).toBeInTheDocument();
        expect(spinner).toHaveAttribute('aria-label', 'Loading table properties');
    });

    test('shows error message when table data fails to load', () => {
        mockUseTable.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        const errorEl = screen.getByText('Failed to load table data');
        expect(errorEl).toBeInTheDocument();
        expect(errorEl).toHaveAttribute('role', 'alert');
    });

    test('shows error message when table data is null', () => {
        mockUseTable.mockReturnValue({
            data: null,
            isLoading: false,
            isError: false,
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        expect(screen.getByText('Failed to load table data')).toBeInTheDocument();
    });

    test('panel has close button in loading state', () => {
        mockUseTable.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        expect(screen.getByRole('button', {name: /close properties panel/i})).toBeInTheDocument();
    });

    test('panel has close button in error state', () => {
        mockUseTable.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
        });

        render(<PropertiesPanel tableId='table-1' gridStep={24} onClose={onClose} />);

        expect(screen.getByRole('button', {name: /close properties panel/i})).toBeInTheDocument();
    });
});
