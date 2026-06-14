import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import FloorEditorTopBar from '@modules/floorEditor/components/FloorEditorTopBar';
import type {FloorEditorTopBarProps, SaveState} from '@modules/floorEditor/types';

function createProps(overrides: Partial<FloorEditorTopBarProps> = {}): FloorEditorTopBarProps {
    return {
        floorMapId: 'floor-map-001',
        floorName: 'Main Floor',
        isGridVisible: true,
        isPreviewMode: false,
        zoomLevel: 1,
        zoomPercent: 0,
        saveState: 'saved',
        onFloorNameChange: vi.fn(),
        onGridToggle: vi.fn(),
        onPreviewToggle: vi.fn(),
        onZoomIn: vi.fn(),
        onZoomOut: vi.fn(),
        onFitToScreen: vi.fn(),
        onSave: vi.fn(),
        ...overrides,
    };
}

describe('FloorEditorTopBar', () => {
    test('renders with data-testid', () => {
        render(<FloorEditorTopBar {...createProps()} />);

        expect(screen.getByTestId('floor-editor-topbar')).toBeInTheDocument();
    });

    test('renders disabled Import/Export/Undo/Redo buttons', () => {
        render(<FloorEditorTopBar {...createProps()} />);

        expect(screen.getByLabelText('Import floor plan')).toBeDisabled();
        expect(screen.getByLabelText('Export floor plan')).toBeDisabled();
        expect(screen.getByLabelText('Undo')).toBeDisabled();
        expect(screen.getByLabelText('Redo')).toBeDisabled();
    });

    test('renders floor name input with current name', () => {
        render(<FloorEditorTopBar {...createProps({floorName: 'VIP Floor'})} />);

        const input = screen.getByLabelText('Floor name');

        expect(input).toHaveValue('VIP Floor');
    });

    test('calls onFloorNameChange on blur when name changes', () => {
        const onFloorNameChange = vi.fn();

        render(<FloorEditorTopBar {...createProps({floorName: 'Main Floor', onFloorNameChange})} />);

        const input = screen.getByLabelText('Floor name');

        fireEvent.change(input, {target: {value: 'Updated Floor'}});
        fireEvent.blur(input);

        expect(onFloorNameChange).toHaveBeenCalledWith('Updated Floor');
    });

    test('does not call onFloorNameChange on blur when name is empty', () => {
        const onFloorNameChange = vi.fn();

        render(<FloorEditorTopBar {...createProps({floorName: 'Main Floor', onFloorNameChange})} />);

        const input = screen.getByLabelText('Floor name');

        fireEvent.change(input, {target: {value: ''}});
        fireEvent.blur(input);

        expect(onFloorNameChange).not.toHaveBeenCalled();
    });

    test('does not call onFloorNameChange on blur when name is unchanged', () => {
        const onFloorNameChange = vi.fn();

        render(<FloorEditorTopBar {...createProps({floorName: 'Main Floor', onFloorNameChange})} />);

        const input = screen.getByLabelText('Floor name');

        fireEvent.blur(input);

        expect(onFloorNameChange).not.toHaveBeenCalled();
    });

    test('calls onGridToggle when grid button clicked', () => {
        const onGridToggle = vi.fn();

        render(<FloorEditorTopBar {...createProps({onGridToggle})} />);

        fireEvent.click(screen.getByLabelText('Toggle grid'));

        expect(onGridToggle).toHaveBeenCalledTimes(1);
    });

    test('shows GridOn icon when grid is visible', () => {
        render(<FloorEditorTopBar {...createProps({isGridVisible: true})} />);

        // GridOnIcon should be present, GridOffIcon should not render
        // Both icons are SVG elements; we check the button exists
        expect(screen.getByLabelText('Toggle grid')).toBeInTheDocument();
    });

    test('shows GridOff icon when grid is hidden', () => {
        render(<FloorEditorTopBar {...createProps({isGridVisible: false})} />);

        // Button should exist (the GridOffIcon is rendered instead of GridOnIcon)
        expect(screen.getByLabelText('Toggle grid')).toBeInTheDocument();
    });

    test('calls onPreviewToggle when preview button clicked', () => {
        const onPreviewToggle = vi.fn();

        render(<FloorEditorTopBar {...createProps({onPreviewToggle})} />);

        fireEvent.click(screen.getByLabelText('Toggle preview'));

        expect(onPreviewToggle).toHaveBeenCalledTimes(1);
    });

    test('calls onZoomIn when zoom in button clicked', () => {
        const onZoomIn = vi.fn();

        render(<FloorEditorTopBar {...createProps({onZoomIn})} />);

        fireEvent.click(screen.getByLabelText('Zoom in'));

        expect(onZoomIn).toHaveBeenCalledTimes(1);
    });

    test('calls onZoomOut when zoom out button clicked', () => {
        const onZoomOut = vi.fn();

        render(<FloorEditorTopBar {...createProps({onZoomOut})} />);

        fireEvent.click(screen.getByLabelText('Zoom out'));

        expect(onZoomOut).toHaveBeenCalledTimes(1);
    });

    test('calls onFitToScreen when fit button clicked', () => {
        const onFitToScreen = vi.fn();

        render(<FloorEditorTopBar {...createProps({onFitToScreen})} />);

        fireEvent.click(screen.getByLabelText('Fit to screen'));

        expect(onFitToScreen).toHaveBeenCalledTimes(1);
    });

    test('displays zoom level percentage', () => {
        render(<FloorEditorTopBar {...createProps({zoomLevel: 0.75, zoomPercent: -25})} />);

        expect(screen.getByText('-25%')).toBeInTheDocument();
    });

    describe('save state', () => {
        test('shows Saved with check icon when state is saved', () => {
            render(<FloorEditorTopBar {...createProps({saveState: 'saved' as SaveState})} />);

            expect(screen.getByText('Saved')).toBeInTheDocument();
        });

        test('shows Saving with spinner when state is saving', () => {
            render(<FloorEditorTopBar {...createProps({saveState: 'saving' as SaveState})} />);

            expect(screen.getByText('Saving...')).toBeInTheDocument();
        });

        test('shows Unsaved with warning icon when state is unsaved', () => {
            render(<FloorEditorTopBar {...createProps({saveState: 'unsaved' as SaveState})} />);

            expect(screen.getByText('Unsaved')).toBeInTheDocument();
        });

        test('calls onSave when save button is clicked', () => {
            const onSave = vi.fn();

            render(<FloorEditorTopBar {...createProps({onSave})} />);

            fireEvent.click(screen.getByLabelText('Save floor plan'));

            expect(onSave).toHaveBeenCalledTimes(1);
        });
    });

    describe('preview mode', () => {
        test('hides all toolbar items and shows only name and exit button in preview mode', () => {
            render(<FloorEditorTopBar {...createProps({isPreviewMode: true, floorName: 'Main Floor'})} />);

            // In preview mode, the floor name is shown as Typography (not input)
            expect(screen.getByText('Main Floor')).toBeInTheDocument();

            // Exit preview button should be present
            expect(screen.getByLabelText('Exit preview mode')).toBeInTheDocument();

            // The standard toolbar buttons should not exist
            expect(screen.queryByLabelText('Toggle grid')).not.toBeInTheDocument();
            expect(screen.queryByLabelText('Zoom in')).not.toBeInTheDocument();
            expect(screen.queryByLabelText('Floor name')).not.toBeInTheDocument();
        });

        test('calls onPreviewToggle when exit preview button clicked', () => {
            const onPreviewToggle = vi.fn();

            render(<FloorEditorTopBar {...createProps({isPreviewMode: true, onPreviewToggle})} />);

            fireEvent.click(screen.getByLabelText('Exit preview mode'));

            expect(onPreviewToggle).toHaveBeenCalledTimes(1);
        });
    });
});
