import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import DeleteRoleDialog from '@/modules/permissions/components/DeleteRoleDialog';
import type {DeleteRoleMode} from '@/modules/permissions/types';

function renderDialog(props: Partial<React.ComponentProps<typeof DeleteRoleDialog>> = {}) {
    const defaults = {
        open: true,
        roleName: 'Door Host',
        mode: 'confirm' as DeleteRoleMode,
        assignedCount: 0,
        isSubmitting: false,
        onClose: vi.fn(),
        onConfirm: vi.fn(),
    };

    return render(
        <ThemeProvider>
            <DeleteRoleDialog {...defaults} {...props} />
        </ThemeProvider>
    );
}

describe('DeleteRoleDialog', () => {
    test('renders the role name and a delete confirmation', () => {
        renderDialog();

        expect(screen.getByText('Delete Role?')).toBeInTheDocument();
        expect(screen.getByText(/Are you sure you want to delete "Door Host" role\?/)).toBeInTheDocument();
    });

    test('enables the delete button in confirm mode', () => {
        renderDialog();

        expect(screen.getByRole('button', {name: 'Delete'})).toBeEnabled();
    });

    test('blocks delete when the role is assigned to users', () => {
        renderDialog({mode: 'assigned', assignedCount: 3});

        expect(screen.getByText(/assigned to 3 users/)).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Delete'})).toBeDisabled();
    });

    test('blocks delete with singular wording for one assigned user', () => {
        renderDialog({mode: 'assigned', assignedCount: 1});

        expect(screen.getByText(/assigned to 1 user/)).toBeInTheDocument();
    });

    test('blocks delete when the current user holds the role', () => {
        renderDialog({mode: 'self'});

        expect(screen.getByText(/You are currently assigned to this role\./)).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Delete'})).toBeDisabled();
    });

    test('blocks delete while assigned users are still being checked', () => {
        renderDialog({mode: 'checking'});

        expect(screen.getByText('Confirming assigned users…')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Delete'})).toBeDisabled();
    });

    test('blocks delete when the assigned-users query failed', () => {
        renderDialog({mode: 'unavailable'});

        expect(screen.getByText(/Couldn't verify assigned users\./)).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Delete'})).toBeDisabled();
    });

    test('calls onConfirm from the delete button', () => {
        const onConfirm = vi.fn();
        renderDialog({onConfirm});

        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));

        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    test('calls onClose from the cancel button', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('shows a deleting label and disables actions while submitting', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByRole('button', {name: 'Deleting...'})).toBeDisabled();
        expect(screen.getByRole('button', {name: 'Cancel'})).toBeDisabled();
    });

    test('does not confirm while submitting', () => {
        const onConfirm = vi.fn();
        renderDialog({isSubmitting: true, onConfirm});

        fireEvent.click(screen.getByRole('button', {name: 'Deleting...'}));

        expect(onConfirm).not.toHaveBeenCalled();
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