import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import RenameFloorMapDialog from '@modules/floors/components/RenameFloorMapDialog';
import type {RenameFloorMapDialogProps} from '@modules/floors/types';

const defaultProps: RenameFloorMapDialogProps = {
    open: true,
    currentName: 'Main Floor',
    onClose: vi.fn(),
    onSubmit: vi.fn(),
    isSubmitting: false,
    submitError: null,
};

function renderComponent(props: Partial<RenameFloorMapDialogProps> = {}): ReturnType<typeof render> {
    return render(<RenameFloorMapDialog {...defaultProps} {...props} />);
}

describe('RenameFloorMapDialog', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // ── Open / close ──
    test('renders dialog with current name pre-filled', () => {
        renderComponent();

        expect(screen.getByText('Rename Floor Map')).toBeInTheDocument();
        expect(screen.getByDisplayValue('Main Floor')).toBeInTheDocument();
        expect(screen.getByText('Save')).toBeInTheDocument();
        expect(screen.getByText('Cancel')).toBeInTheDocument();
    });

    test('does not render when open is false', () => {
        renderComponent({open: false});

        expect(screen.queryByText('Rename Floor Map')).not.toBeInTheDocument();
    });

    test('calls onClose when Cancel is clicked', () => {
        const onClose = vi.fn();
        renderComponent({onClose});

        fireEvent.click(screen.getByText('Cancel'));
        expect(onClose).toHaveBeenCalled();
    });

    test('does not call onClose when dialog is closed during submission', () => {
        const onClose = vi.fn();
        renderComponent({onClose, isSubmitting: true});

        // Cancel should be disabled when submitting
        expect(screen.getByText('Cancel')).toBeDisabled();
    });

    // ── Validation ──
    test('shows validation error for empty name', () => {
        renderComponent();

        const input = screen.getByLabelText('Name');
        fireEvent.change(input, {target: {value: ''}});

        fireEvent.click(screen.getByText('Save'));

        expect(screen.getByText('Name cannot be empty')).toBeInTheDocument();
    });

    test('shows validation error for whitespace-only name', () => {
        renderComponent();

        const input = screen.getByLabelText('Name');
        fireEvent.change(input, {target: {value: '   '}});

        fireEvent.click(screen.getByText('Save'));

        expect(screen.getByText('Name cannot be empty')).toBeInTheDocument();
    });

    test('clears error when user starts typing', () => {
        renderComponent();

        const input = screen.getByLabelText('Name');

        // Trigger validation error
        fireEvent.change(input, {target: {value: ''}});
        fireEvent.click(screen.getByText('Save'));
        expect(screen.getByText('Name cannot be empty')).toBeInTheDocument();

        // Type something — error should clear
        fireEvent.change(input, {target: {value: 'New Name'}});
        expect(screen.queryByText('Name cannot be empty')).not.toBeInTheDocument();
    });

    // ── Submit ──
    test('calls onSubmit with new name', () => {
        const onSubmit = vi.fn();
        renderComponent({onSubmit, currentName: 'Old Name'});

        const input = screen.getByLabelText('Name');
        fireEvent.change(input, {target: {value: 'New Name'}});

        fireEvent.click(screen.getByText('Save'));

        expect(onSubmit).toHaveBeenCalledWith('New Name');
    });

    test('trims whitespace on submit', () => {
        const onSubmit = vi.fn();
        renderComponent({onSubmit, currentName: 'Old Name'});

        const input = screen.getByLabelText('Name');
        fireEvent.change(input, {target: {value: '  Spaced Name  '}});

        fireEvent.click(screen.getByText('Save'));

        expect(onSubmit).toHaveBeenCalledWith('Spaced Name');
    });

    test('submits on Enter key press', () => {
        const onSubmit = vi.fn();
        renderComponent({onSubmit, currentName: 'Old Name'});

        const input = screen.getByLabelText('Name');
        fireEvent.change(input, {target: {value: 'New Name'}});
        fireEvent.keyDown(input, {key: 'Enter'});

        expect(onSubmit).toHaveBeenCalledWith('New Name');
    });

    // ── Submitting state ──
    test('disables buttons when isSubmitting is true', () => {
        renderComponent({isSubmitting: true});

        expect(screen.getByText('Cancel')).toBeDisabled();
        expect(screen.getByText('Saving...')).toBeDisabled();
    });

    // ── Error display ──
    test('shows submit error alert', () => {
        renderComponent({submitError: 'Failed to rename'});

        expect(screen.getByText('Failed to rename')).toBeInTheDocument();
    });

    test('does not show submit error when null', () => {
        renderComponent({submitError: null});

        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});
