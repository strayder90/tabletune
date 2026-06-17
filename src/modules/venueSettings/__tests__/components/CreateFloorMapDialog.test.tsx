import React from 'react';
import {describe, expect, test, vi, afterEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui/ThemeProvider';
import CreateFloorMapDialog from '@modules/venueSettings/components/CreateFloorMapDialog';

const defaultProps = {
    open: true,
    onClose: vi.fn(),
    onSubmit: vi.fn(),
    isSubmitting: false,
    submitError: null as string | null,
};

function renderDialog(props: Partial<typeof defaultProps> = {}) {
    return render(
        <ThemeProvider>
            <CreateFloorMapDialog {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('CreateFloorMapDialog', () => {
    afterEach(() => {
        vi.clearAllMocks();
    });

    test('renders with default values', () => {
        renderDialog();

        expect(screen.getByText('New Floor Map')).toBeInTheDocument();
        expect(screen.getByRole('textbox', {name: /name/i})).toBeInTheDocument();
        expect(screen.getByLabelText('Canvas Width')).toHaveValue(1200);
        expect(screen.getByLabelText('Canvas Height')).toHaveValue(800);
        expect(screen.getByLabelText('Grid Step')).toHaveValue(24);
        expect(screen.getByLabelText('Background Color')).toHaveValue('#333333');
    });

    test('shows validation error for empty name', () => {
        renderDialog();

        const form = screen.getByRole('dialog').querySelector('form');

        expect(form).not.toBeNull();

        fireEvent.submit(form!);

        // Check that validation error is shown: helper text should exist
        const nameField = screen.getByRole('textbox', {name: /name/i});

        expect(nameField).toHaveAttribute('aria-invalid', 'true');
        // The helper text should contain the error message
        const helperText = document.querySelector('.MuiFormHelperText-root');

        expect(helperText).not.toBeNull();
        expect(helperText?.textContent).toBe('Name is required');
    });

    test('shows validation error for invalid hex color', () => {
        renderDialog();

        const bgInput = screen.getByLabelText('Background Color');

        fireEvent.change(bgInput, {target: {value: 'invalid'}});

        const form = screen.getByRole('dialog').querySelector('form');

        expect(form).not.toBeNull();

        fireEvent.submit(form!);

        // The helper text should contain the error message
        const helperTexts = document.querySelectorAll('.MuiFormHelperText-root');

        expect(helperTexts.length).toBeGreaterThan(0);

        const bgHelperText = Array.from(helperTexts).find(
            (el) => el.textContent === 'Must be a valid hex color (e.g. #333333)'
        );

        expect(bgHelperText).not.toBeNull();
    });

    test('calls onSubmit with correct data on valid submit', () => {
        const onSubmit = vi.fn();

        renderDialog({onSubmit});

        const nameInput = screen.getByRole('textbox', {name: /name/i});

        fireEvent.change(nameInput, {target: {value: 'Test Floor'}});
        fireEvent.click(screen.getByText('Create Floor Map'));

        expect(onSubmit).toHaveBeenCalledWith({
            name: 'Test Floor',
            canvasWidth: 1200,
            canvasHeight: 800,
            gridStep: 24,
            backgroundColor: '#333333',
        });
    });

    test('shows submit error alert when set', () => {
        renderDialog({submitError: 'Failed to create floor map'});

        expect(screen.getByRole('alert')).toHaveTextContent('Failed to create floor map');
    });

    test('cancel calls onClose', () => {
        const onClose = vi.fn();

        renderDialog({onClose});

        fireEvent.click(screen.getByText('Cancel'));
        expect(onClose).toHaveBeenCalled();
    });

    test('submit button disabled while isSubmitting', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByText('Creating...')).toBeDisabled();
    });

    test('submit button shows "Creating..." when submitting', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByText('Creating...')).toBeInTheDocument();
    });

    test('cancel button disabled while isSubmitting', () => {
        renderDialog({isSubmitting: true});

        const cancelButton = screen.getByText('Cancel');

        expect(cancelButton).toBeDisabled();
    });

    test('shows validation error for negative canvas width', () => {
        render(
            <ThemeProvider>
                <CreateFloorMapDialog
                    open={true}
                    onClose={vi.fn()}
                    onSubmit={vi.fn()}
                    isSubmitting={false}
                    submitError={null}
                />
            </ThemeProvider>
        );

        const widthInput = screen.getByLabelText(/canvas width/i);
        fireEvent.change(widthInput, {target: {value: '-5'}});

        const form = document.querySelector('form')!;
        fireEvent.submit(form);

        expect(screen.getByText('Must be a positive integer')).toBeInTheDocument();
    });

    test('resets form fields when dialog reopens', () => {
        const {rerender} = render(
            <ThemeProvider>
                <CreateFloorMapDialog
                    open={true}
                    onClose={vi.fn()}
                    onSubmit={vi.fn()}
                    isSubmitting={false}
                    submitError={null}
                />
            </ThemeProvider>
        );

        // Fill in some values
        const nameInput = screen.getByLabelText(/name/i);
        fireEvent.change(nameInput, {target: {value: 'Custom Map'}});

        const widthInput = screen.getByLabelText(/canvas width/i);
        fireEvent.change(widthInput, {target: {value: '500'}});

        // Close and reopen
        rerender(
            <ThemeProvider>
                <CreateFloorMapDialog
                    open={false}
                    onClose={vi.fn()}
                    onSubmit={vi.fn()}
                    isSubmitting={false}
                    submitError={null}
                />
            </ThemeProvider>
        );

        rerender(
            <ThemeProvider>
                <CreateFloorMapDialog
                    open={true}
                    onClose={vi.fn()}
                    onSubmit={vi.fn()}
                    isSubmitting={false}
                    submitError={null}
                />
            </ThemeProvider>
        );

        // Should have defaults
        expect(screen.getByLabelText(/name/i)).toHaveValue('');
        expect(screen.getByLabelText(/canvas width/i)).toHaveValue(1200);
    });
});
