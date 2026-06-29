import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import ErrorDialog from '@appComponents/ErrorDialog';
import React from 'react';

function renderDialog(props: Partial<React.ComponentProps<typeof ErrorDialog>> = {}) {
    return render(
        <ThemeProvider>
            <ErrorDialog
                open={true}
                message='Test error message.'
                onCancel={vi.fn()}
                onBackToPage={vi.fn()}
                {...props}
            />
        </ThemeProvider>
    );
}

describe('ErrorDialog', () => {
    test('renders when open is true', () => {
        renderDialog();

        expect(screen.getByText('Error')).toBeInTheDocument();
        expect(screen.getByText('Test error message.')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /cancel/i})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /back to page/i})).toBeInTheDocument();
    });

    test('renders custom title', () => {
        renderDialog({title: 'Custom Error'});

        expect(screen.getByText('Custom Error')).toBeInTheDocument();
    });

    test('renders custom message', () => {
        renderDialog({message: 'Something went wrong.'});

        expect(screen.getByText('Something went wrong.')).toBeInTheDocument();
    });

    test('does not render when open is false', () => {
        render(
            <ThemeProvider>
                <ErrorDialog
                    open={false}
                    message='Hidden'
                    onCancel={vi.fn()}
                    onBackToPage={vi.fn()}
                />
            </ThemeProvider>
        );

        expect(screen.queryByText('Hidden')).not.toBeInTheDocument();
        expect(screen.queryByText('Error')).not.toBeInTheDocument();
    });

    test('calls onCancel when Cancel button is clicked', () => {
        const onCancel = vi.fn();
        renderDialog({onCancel});

        fireEvent.click(screen.getByRole('button', {name: /cancel/i}));

        expect(onCancel).toHaveBeenCalledOnce();
    });

    test('calls onBackToPage when Back to page button is clicked', () => {
        const onBackToPage = vi.fn();
        renderDialog({onBackToPage});

        fireEvent.click(screen.getByRole('button', {name: /back to page/i}));

        expect(onBackToPage).toHaveBeenCalledOnce();
    });

    test('calls onCancel when dialog backdrop is clicked', () => {
        const onCancel = vi.fn();
        renderDialog({onCancel});

        // Find the backdrop (the dialog's overlay)
        const backdrop = document.querySelector('.MuiBackdrop-root');
        expect(backdrop).toBeInTheDocument();
        fireEvent.click(backdrop!);

        expect(onCancel).toHaveBeenCalledOnce();
    });
});
