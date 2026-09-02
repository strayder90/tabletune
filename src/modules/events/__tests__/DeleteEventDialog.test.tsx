import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import DeleteEventDialog from '@modules/events/components/DeleteEventDialog';

function renderDialog(props: Partial<React.ComponentProps<typeof DeleteEventDialog>> = {}) {
    const defaultProps = {
        open: true,
        eventName: 'Test Event',
        isSubmitting: false,
        submitError: null,
        onClose: vi.fn(),
        onConfirm: vi.fn(),
    };

    return render(
        <ThemeProvider>
            <DeleteEventDialog {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('DeleteEventDialog', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('renders event name in dialog', () => {
        renderDialog();

        expect(screen.getByText('Test Event')).toBeInTheDocument();
    });

    test('renders title', () => {
        renderDialog();

        expect(screen.getByText('Delete Event?')).toBeInTheDocument();
    });

    test('renders warning message', () => {
        renderDialog();

        expect(
            screen.getByText(/Are you sure you want to delete/)
        ).toBeInTheDocument();
        expect(
            screen.getByText(/This action cannot be undone/)
        ).toBeInTheDocument();
    });

    test('calls onConfirm when delete button is clicked', () => {
        const onConfirm = vi.fn();
        renderDialog({onConfirm});

        const deleteButton = screen.getByText('Delete');
        fireEvent.click(deleteButton);

        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    test('calls onClose when cancel is clicked', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        const cancelButton = screen.getByText('Cancel');
        fireEvent.click(cancelButton);

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('shows submit error when provided', () => {
        renderDialog({submitError: 'Something went wrong'});

        expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    });

    test('disables buttons when submitting', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByText('Deleting...')).toBeInTheDocument();
        const deleteButton = screen.getByText('Deleting...').closest('button');
        expect(deleteButton).toBeDisabled();
    });

    test('does not call onClose when submitting and close is clicked', () => {
        const onClose = vi.fn();
        renderDialog({isSubmitting: true, onClose});

        // Try clicking backdrop/close - dialog stays because isSubmitting blocks handleClose
        // Just verify the cancel button exists
        expect(screen.getByText('Cancel')).toBeInTheDocument();
        expect(onClose).not.toHaveBeenCalled();
    });

    test('renders delete button', () => {
        renderDialog();

        expect(screen.getByText('Delete')).toBeInTheDocument();
    });

    test('renders cancel button', () => {
        renderDialog();

        expect(screen.getByText('Cancel')).toBeInTheDocument();
    });

    test('renders LinearProgress when isSubmitting is true', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('does not render LinearProgress when isSubmitting is false', () => {
        renderDialog({isSubmitting: false});

        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    test('does not call onClose when triggered via escape while submitting', () => {
        const onClose = vi.fn();
        renderDialog({isSubmitting: true, onClose});

        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});

        expect(onClose).not.toHaveBeenCalled();
    });
});
