import React from 'react';
import {describe, expect, test, vi, afterEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui/ThemeProvider';
import RenameFloorMapDialog from '@modules/venueSettings/components/RenameFloorMapDialog';

const defaultProps = {
    open: true,
    currentName: 'Main Floor',
    onClose: vi.fn(),
    onSubmit: vi.fn(),
    isSubmitting: false,
    submitError: null as string | null,
};

function renderDialog(props: Partial<typeof defaultProps> = {}) {
    return render(
        <ThemeProvider>
            <RenameFloorMapDialog {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('RenameFloorMapDialog', () => {
    afterEach(() => {
        vi.clearAllMocks();
    });

    test('opens with prefilled name', () => {
        renderDialog();

        expect(screen.getByText('Rename Floor Map')).toBeInTheDocument();
        expect(screen.getByLabelText('Name')).toHaveValue('Main Floor');
    });

    test('validates non-empty name', () => {
        renderDialog();

        const nameInput = screen.getByLabelText('Name');

        fireEvent.change(nameInput, {target: {value: ''}});
        fireEvent.click(screen.getByText('Save'));

        expect(screen.getByText('Name cannot be empty')).toBeInTheDocument();
    });

    test('calls onSubmit with new name', () => {
        const onSubmit = vi.fn();

        renderDialog({onSubmit});

        const nameInput = screen.getByLabelText('Name');

        fireEvent.change(nameInput, {target: {value: 'Renamed Floor'}});
        fireEvent.click(screen.getByText('Save'));

        expect(onSubmit).toHaveBeenCalledWith('Renamed Floor');
    });

    test('shows submit error alert when set', () => {
        renderDialog({submitError: 'Failed to rename'});

        expect(screen.getByRole('alert')).toHaveTextContent('Failed to rename');
    });

    test('cancel calls onClose', () => {
        const onClose = vi.fn();

        renderDialog({onClose});

        fireEvent.click(screen.getByText('Cancel'));
        expect(onClose).toHaveBeenCalled();
    });

    test('submit button disabled while isSubmitting', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByText('Saving...')).toBeDisabled();
    });

    test('Enter key submits', () => {
        const onSubmit = vi.fn();

        renderDialog({onSubmit});

        const nameInput = screen.getByLabelText('Name');

        fireEvent.change(nameInput, {target: {value: 'New Name'}});
        fireEvent.keyDown(nameInput, {key: 'Enter'});

        expect(onSubmit).toHaveBeenCalledWith('New Name');
    });
});
