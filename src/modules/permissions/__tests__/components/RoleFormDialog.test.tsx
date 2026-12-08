import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import RoleFormDialog from '@/modules/permissions/components/RoleFormDialog';
import type {Role} from '@/types/firestore';

const managerRole: Role = {
    id: 'org-1:manager',
    name: 'Manager',
    description: 'Manages daily operations for one venue',
    kind: 'manager',
    permissions: {reservations: 7, staff: 1},
    capabilities: {'dashboard.view': true, 'roles.manage': true},
    organizationId: 'org-1',
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

/** Role with zero permissions — the schema requires at least one action. */
const emptyRole: Role = {...managerRole, permissions: {}, capabilities: {}};

function renderDialog(
    props: Partial<React.ComponentProps<typeof RoleFormDialog>> = {}
) {
    const defaults: React.ComponentProps<typeof RoleFormDialog> = {
        open: true,
        role: managerRole,
        isSubmitting: false,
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

function roleNameInput() {
    return screen.getByRole('textbox', {name: /role name/i});
}

function descriptionInput() {
    return screen.getByRole('textbox', {name: /description/i});
}

function saveButton() {
    return screen.getByRole('button', {name: /save/i});
}

/** MUI Checkbox puts the testid on the root span — resolve the real <input>.
 *  `hidden: true` reaches inputs inside collapsed (visibility:hidden) groups. */
function checkboxInput(testId: string): HTMLInputElement {
    return within(screen.getByTestId(testId)).getByRole('checkbox', {hidden: true}) as HTMLInputElement;
}

describe('RoleFormDialog', () => {
    test('renders the edit dialog with title, subtitle and role fields', () => {
        renderDialog();

        expect(screen.getByText('Edit Role')).toBeInTheDocument();
        expect(screen.getByText('Update the role details and permissions.')).toBeInTheDocument();
        expect(roleNameInput()).toHaveValue('Manager');
        expect(descriptionInput()).toHaveValue('Manages daily operations for one venue');
    });

    test('renders nothing when closed', () => {
        renderDialog({open: false});

        expect(screen.queryByTestId('role-form-dialog')).not.toBeInTheDocument();
        expect(screen.queryByText('Edit Role')).not.toBeInTheDocument();
    });

    test('renders the permission counter chip from the role actions', () => {
        // reservations=7 (3) + staff=1 (1) + dashboard.view + roles.manage = 6.
        renderDialog();

        expect(screen.getByTestId('permissions-counter')).toHaveTextContent('6 actions');
    });

    test('renders all eight permission group cards', () => {
        renderDialog();

        expect(screen.getByTestId('group-card-dashboard')).toBeInTheDocument();
        expect(screen.getByTestId('group-card-venue')).toBeInTheDocument();
        expect(screen.getByTestId('group-card-floors')).toBeInTheDocument();
        expect(screen.getByTestId('group-card-tables')).toBeInTheDocument();
        expect(screen.getByTestId('group-card-operations')).toBeInTheDocument();
        expect(screen.getByTestId('group-card-reservations')).toBeInTheDocument();
        expect(screen.getByTestId('group-card-staff')).toBeInTheDocument();
        expect(screen.getByTestId('group-card-administration')).toBeInTheDocument();
    });

    test('pre-fills the CRUD masks and capability flags from the role', () => {
        renderDialog();

        // reservations=7 → READ|CREATE|UPDATE checked, DELETE unchecked.
        expect(checkboxInput('crud-action-reservations-read')).toBeChecked();
        expect(checkboxInput('crud-action-reservations-create')).toBeChecked();
        expect(checkboxInput('crud-action-reservations-update')).toBeChecked();
        expect(checkboxInput('crud-action-reservations-delete')).not.toBeChecked();
        // staff=1 → only READ.
        expect(checkboxInput('crud-action-staff-read')).toBeChecked();
        expect(checkboxInput('crud-action-staff-create')).not.toBeChecked();
        // capabilities.
        expect(checkboxInput('cap-check-dashboard.view')).toBeChecked();
        expect(checkboxInput('cap-check-roles.manage')).toBeChecked();
        // Unchecked capability flags inside the open dashboard group.
        expect(checkboxInput('cap-check-activityLogs.view')).not.toBeChecked();
    });

    test('renders the unset floorPreview.view capability unchecked', () => {
        // The manager fixture's capability map omits the key → unchecked.
        renderDialog();

        expect(checkboxInput('cap-check-floorPreview.view')).not.toBeChecked();
    });

    test('checks floorPreview.view when the role carries it', () => {
        renderDialog({
            role: {
                ...managerRole,
                capabilities: {...managerRole.capabilities, 'floorPreview.view': true},
            },
        });

        expect(checkboxInput('cap-check-floorPreview.view')).toBeChecked();
    });

    test('auto-expands groups that have any selection in edit mode', () => {
        renderDialog();

        // reservations (mask 7) and staff (mask 1) both have selections.
        expect(screen.getByTestId('group-collapse-reservations')).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByTestId('group-collapse-staff')).toHaveAttribute('aria-expanded', 'true');
        // operations has zero selections → starts collapsed.
        expect(screen.getByTestId('group-collapse-operations')).toHaveAttribute('aria-expanded', 'false');
    });

    test('closes via the X icon button', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        fireEvent.click(screen.getByRole('button', {name: 'Close dialog'}));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('closes via the Cancel button', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('keeps Save disabled while the form is pristine', () => {
        renderDialog();

        expect(saveButton()).toBeDisabled();
    });

    test('enables Save once a field is edited', () => {
        renderDialog();

        fireEvent.change(roleNameInput(), {target: {value: 'Manager v2'}});

        expect(saveButton()).toBeEnabled();
    });

    test('submits the edited values through onSubmit', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        fireEvent.change(roleNameInput(), {target: {value: 'Manager v2'}});
        // Flip DELETE on reservations → mask 15.
        fireEvent.click(checkboxInput('crud-action-reservations-delete'));
        fireEvent.click(saveButton());

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledTimes(1);
        });

        const values = onSubmit.mock.calls[0][0] as {name: string; permissions: Record<string, number>; capabilities: Record<string, boolean>};

        expect(values.name).toBe('Manager v2');
        expect(values.permissions.reservations).toBe(15);
        expect(values.permissions.staff).toBe(1);
        expect(values.capabilities['dashboard.view']).toBe(true);
    });

    test('blocks submit on an empty role name with a field error', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        fireEvent.change(roleNameInput(), {target: {value: '   '}});
        fireEvent.click(saveButton());

        expect(await screen.findByText('Role name is required')).toBeInTheDocument();
        expect(onSubmit).not.toHaveBeenCalled();
    });

    test('shows the permissions-level error when no action is selected', async () => {
        const onSubmit = vi.fn();
        renderDialog({role: emptyRole, onSubmit});

        // Make the form dirty with a non-empty name so Save unlocks.
        fireEvent.change(roleNameInput(), {target: {value: 'Minimal Role'}});
        expect(saveButton()).toBeEnabled();

        fireEvent.click(saveButton());

        expect(await screen.findByText('Select at least one permission')).toBeInTheDocument();
        expect(onSubmit).not.toHaveBeenCalled();
    });

    test('renders the submit error banner', () => {
        renderDialog({submitError: 'A role with this name already exists.'});

        expect(screen.getByText('A role with this name already exists.')).toBeInTheDocument();
    });

    test('shows a linear progress bar while submitting and disables all actions', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /saving/i})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /saving/i})).toBeDisabled();
        expect(screen.getByRole('button', {name: 'Cancel'})).toBeDisabled();
        expect(roleNameInput()).toBeDisabled();
    });

    test('is edit-only — exposes no create, delete or reset affordances', () => {
        renderDialog();

        expect(screen.queryByRole('button', {name: /create/i})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /delete/i})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /reset/i})).not.toBeInTheDocument();
        expect(screen.queryByText('Create New Role')).not.toBeInTheDocument();
    });

    test('exposes a labelled scroll region for the permission groups', () => {
        renderDialog();

        const region = screen.getByTestId('permissions-scroll');
        expect(region).toHaveAttribute('role', 'region');
        expect(region).toHaveAttribute('aria-label', 'Permission groups');
    });

    test('group master checkbox toggles the whole group via the form state', () => {
        renderDialog();

        // Operations has zero selections → starts collapsed; expand it first.
        fireEvent.click(screen.getByTestId('group-collapse-operations'));

        const operationsMaster = within(screen.getByTestId('group-master-operations')).getByRole('checkbox');
        expect(operationsMaster).not.toBeChecked();

        fireEvent.click(operationsMaster);

        expect(checkboxInput('crud-action-events-read')).toBeChecked();
        expect(checkboxInput('crud-action-events-delete')).toBeChecked();
        expect(saveButton()).toBeEnabled();
    });

    test('renders the floors and tables CRUD rows inside their own groups', () => {
        renderDialog();

        const floorsCard = screen.getByTestId('group-card-floors');
        expect(within(floorsCard).getByTestId('crud-row-floors')).toBeInTheDocument();
        expect(within(floorsCard).getByTestId('crud-action-floors-read')).toBeInTheDocument();
        expect(within(floorsCard).getByTestId('crud-action-floors-create')).toBeInTheDocument();
        expect(within(floorsCard).getByTestId('crud-action-floors-update')).toBeInTheDocument();
        expect(within(floorsCard).getByTestId('crud-action-floors-delete')).toBeInTheDocument();
        expect(within(floorsCard).getByTestId('crud-all-floors')).toBeInTheDocument();
        expect(within(floorsCard).getByTestId('crud-mask-floors')).toBeInTheDocument();
        expect(within(screen.getByTestId('group-card-tables')).getByTestId('crud-row-tables')).toBeInTheDocument();
    });

    test('keeps floors and tables out of the venue group while preserving venues', () => {
        renderDialog();

        const venueCard = screen.getByTestId('group-card-venue');

        expect(within(venueCard).queryByTestId('crud-row-floors')).not.toBeInTheDocument();
        expect(within(venueCard).queryByTestId('crud-row-tables')).not.toBeInTheDocument();
        expect(within(venueCard).getByTestId('crud-row-venues')).toBeInTheDocument();
        expect(within(venueCard).getByTestId('cap-toggle-venues.switch')).toBeInTheDocument();
    });

    test('restores the floors/tables masks from the role and auto-expands floors', () => {
        renderDialog({
            role: {
                ...managerRole,
                permissions: {floors: 7, tables: 15, venues: 1, reservations: 7, staff: 1},
            },
        });

        // floors=7 → READ|CREATE|UPDATE checked, DELETE unchecked.
        expect(checkboxInput('crud-action-floors-read')).toBeChecked();
        expect(checkboxInput('crud-action-floors-create')).toBeChecked();
        expect(checkboxInput('crud-action-floors-update')).toBeChecked();
        expect(checkboxInput('crud-action-floors-delete')).not.toBeChecked();
        // tables=15 → all four actions checked.
        for (const action of ['read', 'create', 'update', 'delete']) {
            expect(checkboxInput(`crud-action-tables-${action}`)).toBeChecked();
        }
        // floors has selections → auto-expanded in edit mode.
        expect(screen.getByTestId('group-collapse-floors')).toHaveAttribute('aria-expanded', 'true');
    });

    test('updates the floors bitmask and save payload without touching other groups', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        fireEvent.click(screen.getByTestId('group-collapse-floors'));
        fireEvent.click(checkboxInput('crud-action-floors-create'));
        fireEvent.change(roleNameInput(), {target: {value: 'Manager v2'}});
        fireEvent.click(saveButton());

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledTimes(1);
        });

        const values = onSubmit.mock.calls[0][0] as {
            name: string;
            permissions: Record<string, number>;
        };

        expect(values.name).toBe('Manager v2');
        // floors starts empty; CREATE is bit 2.
        expect(values.permissions.floors).toBe(2);
        // Existing groups are untouched.
        expect(values.permissions.reservations).toBe(7);
        expect(values.permissions.staff).toBe(1);
    });

    test('group master selects all floors actions', () => {
        renderDialog();

        fireEvent.click(screen.getByTestId('group-collapse-floors'));
        fireEvent.click(within(screen.getByTestId('group-master-floors')).getByRole('checkbox'));

        expect(checkboxInput('crud-action-floors-read')).toBeChecked();
        expect(checkboxInput('crud-action-floors-create')).toBeChecked();
        expect(checkboxInput('crud-action-floors-update')).toBeChecked();
        expect(checkboxInput('crud-action-floors-delete')).toBeChecked();
        expect(saveButton()).toBeEnabled();
    });
});