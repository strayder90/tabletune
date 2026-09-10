import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import RoleFormDialog from '@/modules/permissions/components/RoleFormDialog';
import type {Permission, Role} from '@/types/firestore';

const permissions: Permission[] = [
    {id: 'dashboard.view', name: 'View Dashboard', description: 'See the dashboard', groupId: 'dashboard', groupLabel: 'Dashboard', createdAt: '', updatedAt: ''},
    {id: 'activityLogs.view', name: 'View Activity Logs', description: 'See activity', groupId: 'dashboard', groupLabel: 'Dashboard', createdAt: '', updatedAt: ''},
    {id: 'venues.manage', name: 'Manage Venues', description: 'Create venues', groupId: 'venue', groupLabel: 'Venue', createdAt: '', updatedAt: ''},
    {id: 'tables.manage', name: 'Manage Tables', description: 'Edit tables', groupId: 'venue', groupLabel: 'Venue', createdAt: '', updatedAt: ''},
];

const systemRole: Role = {
    id: 'manager',
    name: 'Manager',
    description: 'Manages daily operations',
    type: 'system',
    permissions: ['dashboard.view', 'activityLogs.view'],
    organizationId: null,
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

const customRole: Role = {
    id: 'door_host',
    name: 'Door Host',
    description: 'Greets guests',
    type: 'custom',
    permissions: ['dashboard.view'],
    organizationId: 'org-1',
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

function renderDialog(props: Partial<React.ComponentProps<typeof RoleFormDialog>> = {}) {
    const defaults = {
        open: true,
        role: null,
        permissions,
        isSubmitting: false,
        isDeleting: false,
        submitError: null,
        onClose: vi.fn(),
        onSubmit: vi.fn(),
    };

    return render(
        <ThemeProvider>
            <RoleFormDialog {...defaults} {...props} />
        </ThemeProvider>
    );
}

describe('RoleFormDialog', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('renders in create mode with a custom role title', () => {
        renderDialog();

        expect(screen.getByText('Create Custom Role')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Create Role'})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Delete'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Reset to Default'})).not.toBeInTheDocument();
    });

    test('renders permission groups with counts', () => {
        renderDialog();

        expect(screen.getByText('Dashboard')).toBeInTheDocument();
        expect(screen.getByText('Venue')).toBeInTheDocument();
        expect(screen.getByText('View Dashboard')).toBeInTheDocument();
        expect(screen.getByText('Manage Venues')).toBeInTheDocument();
    });

    test('falls back to the shipped catalog when the permissions query is empty', () => {
        renderDialog({permissions: []});

        // Groups come from DEFAULT_PERMISSIONS_CATALOG — never a dead-end form.
        expect(screen.getByText('Dashboard')).toBeInTheDocument();
        expect(screen.getByText('Staff')).toBeInTheDocument();
        expect(screen.getByText('View Dashboard')).toBeInTheDocument();
        expect(screen.getByTestId('perm-toggle-reservations.view')).toBeInTheDocument();
    });

    test('renders in edit mode for a custom role with delete action', () => {
        renderDialog({role: customRole, onDelete: vi.fn()});

        expect(screen.getByText('Edit Role')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Delete'})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Reset to Default'})).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Save Changes'})).toBeInTheDocument();
    });

    test('renders in edit mode for a custom role without delete action', () => {
        renderDialog({role: customRole});

        expect(screen.getByText('Edit Role')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Delete'})).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Save Changes'})).toBeInTheDocument();
    });

    test('renders in edit mode for a system role with name locked and reset action', () => {
        renderDialog({role: systemRole, onReset: vi.fn()});

        expect(screen.getByRole('textbox', {name: /role name/i})).toBeDisabled();
        expect(screen.getByRole('button', {name: 'Reset to Default'})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Delete'})).not.toBeInTheDocument();
    });

    test('prefills the form with the role values in edit mode', () => {
        renderDialog({role: customRole, onDelete: vi.fn()});

        expect(screen.getByRole('textbox', {name: /role name/i})).toHaveValue('Door Host');
        expect(
            within(screen.getByTestId('perm-toggle-dashboard.view')).getByRole('checkbox')
        ).toBeChecked();
    });

    test('shows validation errors when submitting an empty create form', async () => {
        renderDialog();

        fireEvent.click(screen.getByRole('button', {name: 'Create Role'}));

        expect(await screen.findByText('Role name is required')).toBeInTheDocument();
        expect(await screen.findByText('Select at least one permission')).toBeInTheDocument();
    });

    test('submits the form with trimmed values in create mode', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        fireEvent.change(screen.getByRole('textbox', {name: /role name/i}), {target: {value: '  Door Host  '}});
        fireEvent.change(screen.getByRole('textbox', {name: /description/i}), {target: {value: '  Greets guests  '}});
        fireEvent.click(within(screen.getByTestId('perm-toggle-venues.manage')).getByRole('checkbox'));
        fireEvent.click(screen.getByRole('button', {name: 'Create Role'}));

        await waitFor(() => {
            expect(onSubmit.mock.calls[0][0]).toEqual({
                name: 'Door Host',
                description: 'Greets guests',
                permissionIds: ['venues.manage'],
            });
        });
    });

    test('toggles a whole permission group from the master checkbox', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        fireEvent.change(screen.getByRole('textbox', {name: /role name/i}), {target: {value: 'Door Host'}});
        fireEvent.click(within(screen.getByTestId('group-toggle-venue')).getByRole('checkbox'));
        fireEvent.click(screen.getByRole('button', {name: 'Create Role'}));

        await waitFor(() => {
            expect(onSubmit.mock.calls[0][0]).toEqual(
                expect.objectContaining({
                    permissionIds: expect.arrayContaining(['venues.manage', 'tables.manage']),
                })
            );
        });
    });

    test('shows a progress bar and creating label while submitting', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Creating...'})).toBeDisabled();
    });

    test('shows a progress bar and saving label while editing', () => {
        renderDialog({role: customRole, isSubmitting: true});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Saving...'})).toBeDisabled();
    });

    test('shows the submit error from the crud layer', () => {
        renderDialog({submitError: 'A role with this name already exists.'});

        expect(screen.getByText('A role with this name already exists.')).toBeInTheDocument();
    });

    test('calls onClose from the close icon', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        fireEvent.click(screen.getByRole('button', {name: 'Close dialog'}));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('calls onClose from the cancel button', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('fires onDelete from the delete button in custom edit mode', () => {
        const onDelete = vi.fn();
        renderDialog({role: customRole, onDelete});

        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));

        expect(onDelete).toHaveBeenCalledTimes(1);
    });

    test('fires onReset from the reset button in system edit mode', () => {
        const onReset = vi.fn();
        renderDialog({role: systemRole, onReset});

        fireEvent.click(screen.getByRole('button', {name: 'Reset to Default'}));

        expect(onReset).toHaveBeenCalledTimes(1);
    });

    test('disables Save Changes until the form is dirty, then enables after a permission change', () => {
        const onSubmit = vi.fn();
        renderDialog({role: customRole, onDelete: vi.fn(), onSubmit});

        const saveButton = screen.getByRole('button', {name: 'Save Changes'});
        expect(saveButton).toBeDisabled();

        // A disabled submit button must not fire the form.
        fireEvent.click(saveButton);
        expect(onSubmit).not.toHaveBeenCalled();

        fireEvent.click(within(screen.getByTestId('perm-toggle-venues.manage')).getByRole('checkbox'));

        expect(screen.getByRole('button', {name: 'Save Changes'})).toBeEnabled();
    });

    test('uses compact, scrollable dialog content (maxHeight + overflowY auto)', () => {
        renderDialog();

        const content = document.querySelector('.MuiDialogContent-root');
        expect(content).not.toBeNull();
        expect(content).toHaveStyle({overflowY: 'auto'});
        // jsdom's viewport is 1024px wide, so the md media-query branch of the
        // responsive maxHeight applies (65vh, pixel-resolved by the browser);
        // the xs branch (calc(100dvh - 200px)) is covered by the style
        // contract in RoleFormDialog.tsx.
        const computedMaxHeight = window.getComputedStyle(content as HTMLElement).maxHeight;
        expect(computedMaxHeight).toMatch(/px$/);
        expect(parseFloat(computedMaxHeight)).toBeCloseTo(window.innerHeight * 0.65, 1);
    });

    test('lays out the permission groups in a responsive grid container', () => {
        renderDialog();

        const gridContainer = document.querySelector('.MuiGrid-container');
        expect(gridContainer).not.toBeNull();
        // With the fixture only Dashboard + Venue groups are populated.
        expect(gridContainer!.children.length).toBe(2);
        expect(gridContainer!.textContent).toContain('Dashboard');
        expect(gridContainer!.textContent).toContain('Venue');
    });

    test('uses a single-row description field', () => {
        renderDialog();

        expect(screen.getByRole('textbox', {name: /description/i})).toHaveAttribute('rows', '1');
    });

    test('uses responsive title/action padding with a separated action bar', () => {
        renderDialog();

        // sm breakpoint values apply on jsdom's 1024px viewport.
        expect(document.querySelector('.MuiDialogTitle-root')).toHaveStyle({
            paddingTop: '20px',
            paddingBottom: '12px',
        });
        expect(document.querySelector('.MuiDialogActions-root')).toHaveStyle({
            justifyContent: 'space-between',
            paddingLeft: '24px',
            paddingRight: '24px',
            borderTopWidth: '1px',
        });
    });
});