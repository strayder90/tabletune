import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import ConfirmActivateDialog from '@modules/events/components/ConfirmActivateDialog';

function renderDialog(props: Partial<React.ComponentProps<typeof ConfirmActivateDialog>> = {}) {
    const defaultProps = {
        open: true,
        activeEventName: 'Current Active Event',
        newEventName: 'New Event',
        isSubmitting: false,
        onClose: vi.fn(),
        onConfirm: vi.fn(),
    };

    return render(
        <ThemeProvider>
            <ConfirmActivateDialog {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('ConfirmActivateDialog', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('renders title', () => {
        renderDialog();

        expect(screen.getByText('Activate Event?')).toBeInTheDocument();
    });

    test('renders both event names in dialog', () => {
        renderDialog();

        expect(screen.getByText('Current Active Event')).toBeInTheDocument();
        expect(screen.getByText('New Event')).toBeInTheDocument();
    });

    test('renders confirmation message', () => {
        renderDialog();

        expect(
            screen.getByText(/event is already activated/)
        ).toBeInTheDocument();
        expect(
            screen.getByText(/Do you want to proceed/)
        ).toBeInTheDocument();
    });

    test('calls onConfirm when Yes, Activate button is clicked', () => {
        const onConfirm = vi.fn();
        renderDialog({onConfirm});

        const yesButton = screen.getByText('Yes, Activate');
        fireEvent.click(yesButton);

        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    test('calls onClose when No button is clicked', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        const noButton = screen.getByText('No');
        fireEvent.click(noButton);

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('shows Activating... text when submitting', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByText('Activating...')).toBeInTheDocument();
    });

    test('disables buttons when submitting', () => {
        renderDialog({isSubmitting: true});

        const activatingButton = screen.getByText('Activating...').closest('button');
        expect(activatingButton).toBeDisabled();

        const noButton = screen.getByText('No').closest('button');
        expect(noButton).toBeDisabled();
    });

    test('does not trigger onClose when submitting', () => {
        const onClose = vi.fn();
        renderDialog({isSubmitting: true, onClose});

        expect(screen.getByText('No')).toBeInTheDocument();
        expect(onClose).not.toHaveBeenCalled();
    });

    test('renders Yes, Activate button', () => {
        renderDialog();

        expect(screen.getByText('Yes, Activate')).toBeInTheDocument();
    });

    test('renders No button', () => {
        renderDialog();

        expect(screen.getByText('No')).toBeInTheDocument();
    });

    test('renders nothing when closed', () => {
        renderDialog({open: false});

        expect(screen.queryByText('Activate Event?')).not.toBeInTheDocument();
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
