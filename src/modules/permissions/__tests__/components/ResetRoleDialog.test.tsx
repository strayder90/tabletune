import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import ResetRoleDialog from '@/modules/permissions/components/ResetRoleDialog';

function renderDialog(props: Partial<React.ComponentProps<typeof ResetRoleDialog>> = {}) {
    const defaults = {
        open: true,
        roleName: 'Manager',
        isSubmitting: false,
        onClose: vi.fn(),
        onConfirm: vi.fn(),
    };

    return render(
        <ThemeProvider>
            <ResetRoleDialog {...defaults} {...props} />
        </ThemeProvider>
    );
}

describe('ResetRoleDialog', () => {
    test('renders the role name and the reset warning', () => {
        renderDialog();

        expect(screen.getByText('Reset Role')).toBeInTheDocument();
        expect(screen.getByText(/Reset "Manager" back to its default permissions\?/)).toBeInTheDocument();
    });

    test('calls onConfirm from the reset button', () => {
        const onConfirm = vi.fn();
        renderDialog({onConfirm});

        fireEvent.click(screen.getByRole('button', {name: 'Reset'}));

        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    test('calls onClose from the cancel button', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('shows a resetting label and disables actions while submitting', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByRole('button', {name: 'Resetting...'})).toBeDisabled();
        expect(screen.getByRole('button', {name: 'Cancel'})).toBeDisabled();
    });

    test('renders LinearProgress when isSubmitting is true', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('does not render LinearProgress when isSubmitting is false', () => {
        renderDialog({isSubmitting: false});

        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });
});