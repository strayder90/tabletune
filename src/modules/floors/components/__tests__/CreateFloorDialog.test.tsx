import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {ThemeProvider} from '@utils/mui';

import CreateFloorDialog from '../CreateFloorDialog';

function renderComponent(props: {
    open?: boolean;
    onClose?: () => void;
    onSubmit?: (name: string) => void;
    isSubmitting?: boolean;
} = {}) {
    const defaultProps = {
        open: true,
        onClose: vi.fn(),
        onSubmit: vi.fn(),
        isSubmitting: false,
    };

    return render(
        <ThemeProvider>
            <CreateFloorDialog {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

function getTextField(): HTMLInputElement {
    return screen.getByPlaceholderText('e.g. Main Floor, VIP Lounge');
}

describe('CreateFloorDialog', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('renders dialog with title', () => {
        renderComponent();

        expect(screen.getByText('Add New Floor')).toBeInTheDocument();
    });

    test('renders floor name text field with placeholder', () => {
        renderComponent();

        const input = getTextField();
        expect(input).toBeInTheDocument();
    });

    test('renders Reset and Submit buttons', () => {
        renderComponent();

        expect(screen.getByText('Reset')).toBeInTheDocument();
        expect(screen.getByText('Submit')).toBeInTheDocument();
    });

    test('Submit is disabled when floor name is empty', () => {
        renderComponent();

        const submitButton = screen.getByText('Submit');
        expect(submitButton).toBeDisabled();
    });

    test('Submit is enabled when floor name is entered', () => {
        renderComponent();

        const input = getTextField();
        fireEvent.change(input, {target: {value: 'Main Floor'}});

        const submitButton = screen.getByText('Submit');
        expect(submitButton).toBeEnabled();
    });

    test('calls onSubmit with trimmed floor name', () => {
        const onSubmit = vi.fn();
        renderComponent({onSubmit});

        const input = getTextField();
        fireEvent.change(input, {target: {value: '  Main Floor  '}});

        fireEvent.click(screen.getByText('Submit'));

        expect(onSubmit).toHaveBeenCalledWith('Main Floor');
    });

    test('calls onClose when dialog backdrop is clicked', () => {
        const onClose = vi.fn();
        renderComponent({onClose});

        const backdrop = document.querySelector('.MuiBackdrop-root');
        if (backdrop) {
            fireEvent.click(backdrop);
        }

        expect(onClose).toHaveBeenCalled();
    });

    test('does not call onClose when isSubmitting is true', () => {
        const onClose = vi.fn();
        renderComponent({onClose, isSubmitting: true});

        const backdrop = document.querySelector('.MuiBackdrop-root');
        if (backdrop) {
            fireEvent.click(backdrop);
        }

        expect(onClose).not.toHaveBeenCalled();
    });

    test('resets floor name when Reset is clicked', () => {
        renderComponent();

        const input = getTextField();
        fireEvent.change(input, {target: {value: 'Main Floor'}});

        expect(input).toHaveValue('Main Floor');

        fireEvent.click(screen.getByText('Reset'));

        expect(input).toHaveValue('');
    });

    test('Submit is disabled when isSubmitting is true', () => {
        renderComponent({isSubmitting: true});

        const submitButton = screen.getByText('Saving...');
        expect(submitButton).toBeDisabled();
    });

    test('text field is disabled when isSubmitting is true', () => {
        renderComponent({isSubmitting: true});

        const input = getTextField();
        expect(input).toBeDisabled();
    });

    test('Reset is disabled when isSubmitting is true', () => {
        renderComponent({isSubmitting: true});

        const resetButton = screen.getByText('Reset');
        expect(resetButton).toBeDisabled();
    });

    test('does not render dialog content when dialog is closed', () => {
        const {container} = render(
            <ThemeProvider>
                <CreateFloorDialog open={false} onClose={vi.fn()} onSubmit={vi.fn()} isSubmitting={false} />
            </ThemeProvider>
        );

        // Dialog title should not be visible
        expect(container.textContent).not.toContain('Add New Floor');
    });
});
