import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import PermissionGroupCard from '@/modules/permissions/components/PermissionGroupCard';
import {CRUD_ACTION_BITS, PermissionAction} from '@/utils/permission';
import type {CapRowDef, CrudRowDef} from '@/modules/permissions/types';

const crudRows: CrudRowDef[] = [
    {key: 'staff', name: 'Staff', description: 'Manage staff'},
    {key: 'events', name: 'Events', description: 'Manage events'},
];

const capRows: CapRowDef[] = [
    {key: 'roles.manage', name: 'Manage Roles', description: 'Edit roles'},
];

const defaults: React.ComponentProps<typeof PermissionGroupCard> = {
    groupId: 'staff',
    crudRows,
    capRows,
    permissions: {},
    capabilities: {},
    defaultOpen: true,
    onToggleCrudAction: vi.fn(),
    onToggleCrudAll: vi.fn(),
    onToggleCapability: vi.fn(),
    onToggleGroup: vi.fn(),
};

function buildCard(props: Partial<React.ComponentProps<typeof PermissionGroupCard>> = {}) {
    return (
        <ThemeProvider>
            <PermissionGroupCard {...defaults} {...props} />
        </ThemeProvider>
    );
}

function renderCard(props: Partial<React.ComponentProps<typeof PermissionGroupCard>> = {}) {
    return render(buildCard(props));
}

/** MUI Checkbox puts the testid on the root span — resolve the real <input>. */
function checkboxInput(testId: string): HTMLInputElement {
    return within(screen.getByTestId(testId)).getByRole('checkbox') as HTMLInputElement;
}

function masterCheckbox(): HTMLInputElement {
    return within(screen.getByTestId('group-master-staff')).getByRole('checkbox') as HTMLInputElement;
}

function crudActionCheckbox(key: string, action: string): HTMLInputElement {
    return checkboxInput(`crud-action-${key}-${action}`);
}

function crudAllCheckbox(key: string): HTMLInputElement {
    return checkboxInput(`crud-all-${key}`);
}

function capCheckbox(key: string): HTMLInputElement {
    return checkboxInput(`cap-check-${key}`);
}

function collapseToggle() {
    return screen.getByTestId('group-collapse-staff');
}

function collapseRegion() {
    return screen.getByTestId('group-collapse-region-staff');
}

describe('PermissionGroupCard', () => {
    test('renders the group label and the CRUD/capability rows', () => {
        renderCard();

        expect(within(screen.getByTestId('group-toggle-staff')).getByText('Staff')).toBeInTheDocument();
        expect(screen.getByTestId('crud-row-staff')).toBeInTheDocument();
        expect(screen.getByTestId('crud-row-events')).toBeInTheDocument();
        expect(within(screen.getByTestId('cap-toggle-roles.manage')).getByText('Manage Roles')).toBeInTheDocument();
        expect(within(screen.getByTestId('cap-toggle-roles.manage')).getByText('Edit roles')).toBeInTheDocument();
    });

    test('shows the selected count readout', () => {
        const {rerender} = renderCard();
        expect(screen.getByTestId('group-count-staff')).toHaveTextContent('0 / 9');

        rerender(
            buildCard({
                permissions: {staff: 7, events: 1},
                capabilities: {'roles.manage': true},
            })
        );
        expect(screen.getByTestId('group-count-staff')).toHaveTextContent('5 / 9');
    });

    test('marks the master checkbox indeterminate when partially selected', () => {
        renderCard({permissions: {staff: 7}});

        expect(masterCheckbox()).toHaveAttribute('data-indeterminate', 'true');
        expect(masterCheckbox()).toHaveAttribute('aria-checked', 'mixed');
    });

    test('marks the master checkbox checked only when fully selected', () => {
        renderCard({
            permissions: {staff: PermissionAction.ALL, events: PermissionAction.ALL},
            capabilities: {'roles.manage': true},
        });

        expect(masterCheckbox()).toBeChecked();
        expect(masterCheckbox()).not.toHaveAttribute('data-indeterminate', 'true');
    });

    test('checks CRUD action checkboxes from the mask', () => {
        renderCard({permissions: {staff: 7}}); // READ|CREATE|UPDATE

        expect(crudActionCheckbox('staff', 'read')).toBeChecked();
        expect(crudActionCheckbox('staff', 'create')).toBeChecked();
        expect(crudActionCheckbox('staff', 'update')).toBeChecked();
        expect(crudActionCheckbox('staff', 'delete')).not.toBeChecked();
    });

    test('renders five labeled CRUD rows in exact order with label-left / checkbox-right structure', () => {
        renderCard({permissions: {staff: 7}});

        const group = screen.getByTestId('crud-actions-staff');
        const labels = ['Can view', 'Can create', 'Can update', 'Can delete', 'Can do all'];
        const rows = labels.map((label) => within(group).getByText(label).closest('label') as HTMLLabelElement);

        expect(rows.map((row) => row.textContent)).toEqual(labels);

        rows.forEach((row, index) => {
            expect(row.tagName.toLowerCase()).toBe('label');
            expect(row).toHaveStyle({display: 'flex', justifyContent: 'space-between'});
            const checkbox = within(row).getByRole('checkbox');
            const label = within(row).getByText(labels[index]);
            expect(row.firstElementChild).toBe(label);
            expect(row.contains(checkbox)).toBe(true);
            // label left, checkbox right (label appears before checkbox in DOM)
            expect(label.compareDocumentPosition(checkbox) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        });
    });

    test('marks the All checkbox per row from the mask', () => {
        renderCard({permissions: {staff: 15}});

        expect(crudAllCheckbox('staff')).toBeChecked();
    });

    test('marks the All checkbox indeterminate for a partial mask', () => {
        renderCard({permissions: {staff: 7}});

        expect(crudAllCheckbox('staff')).toHaveAttribute('data-indeterminate', 'true');
        expect(crudAllCheckbox('staff')).not.toBeChecked();
    });

    test('checks capability rows from the capabilities map', () => {
        renderCard({capabilities: {'roles.manage': true}});

        expect(capCheckbox('roles.manage')).toBeChecked();
    });

    test('fires onToggleCrudAction with the resource key and the action bit', () => {
        const onToggleCrudAction = vi.fn();
        renderCard({onToggleCrudAction});

        fireEvent.click(crudActionCheckbox('events', 'delete'));

        expect(onToggleCrudAction).toHaveBeenCalledWith('events', PermissionAction.DELETE);
    });

    test('maps each labeled row to the existing bit value', () => {
        const onToggleCrudAction = vi.fn();
        renderCard({onToggleCrudAction});

        const group = screen.getByTestId('crud-actions-staff');
        fireEvent.click(within(group).getByText('Can view'));
        fireEvent.click(within(group).getByText('Can create'));
        fireEvent.click(within(group).getByText('Can update'));
        fireEvent.click(within(group).getByText('Can delete'));

        expect(onToggleCrudAction.mock.calls).toEqual([
            ['staff', PermissionAction.READ],
            ['staff', PermissionAction.CREATE],
            ['staff', PermissionAction.UPDATE],
            ['staff', PermissionAction.DELETE],
        ]);
    });

    test('fires onToggleCrudAll with the resource key', () => {
        const onToggleCrudAll = vi.fn();
        renderCard({onToggleCrudAll});

        fireEvent.click(crudAllCheckbox('staff'));

        expect(onToggleCrudAll).toHaveBeenCalledWith('staff');
    });

    test('Can do all is indeterminate for partial mask and checked for full mask', () => {
        const {rerender} = renderCard({permissions: {staff: 7}});

        const partial = crudAllCheckbox('staff');
        expect(partial).toHaveAttribute('data-indeterminate', 'true');
        expect(partial).not.toBeChecked();

        rerender(buildCard({permissions: {staff: 15}}));
        const full = crudAllCheckbox('staff');
        expect(full).toBeChecked();
        expect(full).not.toHaveAttribute('data-indeterminate', 'true');
    });

    test('fires onToggleCapability with the capability key', () => {
        const onToggleCapability = vi.fn();
        renderCard({onToggleCapability});

        fireEvent.click(capCheckbox('roles.manage'));

        expect(onToggleCapability).toHaveBeenCalledWith('roles.manage');
    });

    test('fires onToggleGroup from the master checkbox', () => {
        const onToggleGroup = vi.fn();
        renderCard({onToggleGroup});

        fireEvent.click(masterCheckbox());

        expect(onToggleGroup).toHaveBeenCalledTimes(1);
    });

    test('disables all checkboxes while submitting', () => {
        renderCard({
            isSubmitting: true,
            permissions: {staff: 7},
            capabilities: {'roles.manage': true},
        });

        expect(masterCheckbox()).toBeDisabled();
        expect(crudActionCheckbox('staff', 'read')).toBeDisabled();
        expect(crudAllCheckbox('staff')).toBeDisabled();
        expect(capCheckbox('roles.manage')).toBeDisabled();
    });

    test('starts collapsed when defaultOpen is false', () => {
        renderCard({defaultOpen: false});

        expect(collapseToggle()).toHaveAttribute('aria-expanded', 'false');
        expect(collapseRegion()).toHaveClass('MuiCollapse-hidden');
    });

    test('starts expanded when defaultOpen is true', () => {
        renderCard({defaultOpen: true});

        expect(collapseToggle()).toHaveAttribute('aria-expanded', 'true');
        expect(collapseRegion()).toHaveClass('MuiCollapse-entered');
    });

    test('toggles the collapse from the header button', async () => {
        renderCard({defaultOpen: false});

        expect(collapseToggle()).toHaveAttribute('aria-expanded', 'false');

        fireEvent.click(collapseToggle());
        expect(collapseToggle()).toHaveAttribute('aria-expanded', 'true');
        await waitFor(() => {
            expect(collapseRegion()).toHaveClass('MuiCollapse-entered');
        });

        fireEvent.click(collapseToggle());
        expect(collapseToggle()).toHaveAttribute('aria-expanded', 'false');
        await waitFor(() => {
            expect(collapseRegion()).toHaveClass('MuiCollapse-hidden');
        });
    });

    test('exposes a group-scoped region id for aria-controls', () => {
        renderCard();

        expect(collapseToggle()).toHaveAttribute('aria-controls', 'group-staff-content');
        expect(collapseRegion()).toHaveAttribute('id', 'group-staff-content');
    });

    test('labels the header button with the group label and selected count', () => {
        renderCard({permissions: {staff: 7}});

        expect(collapseToggle()).toHaveAttribute(
            'aria-label',
            'Staff permissions, 3 selected'
        );
    });

    test('renders the group icon container with an svg', () => {
        renderCard();

        const iconContainer = screen.getByTestId('group-icon-staff');
        expect(iconContainer.querySelector('svg')).toBeInTheDocument();
    });

    test('clicking an action checkbox does not change the collapse state', () => {
        renderCard({defaultOpen: true});

        fireEvent.click(crudActionCheckbox('staff', 'read'));

        expect(collapseToggle()).toHaveAttribute('aria-expanded', 'true');
    });

    test('renders a venue-like group with only the visible READ action and preserves hidden-bit count semantics', () => {
        renderCard({
            groupId: 'venue',
            crudRows: [{key: 'venues', name: 'Venues', description: 'Manage venues'}],
            capRows: [{key: 'venues.switch', name: 'Switch Venues', description: 'Switch venue'}],
            visibleActions: [PermissionAction.READ],
            permissions: {venues: 4},
            capabilities: {},
        });

        expect(screen.getByTestId('crud-action-row-venues-read')).toBeInTheDocument();
        expect(screen.queryByTestId('crud-action-row-venues-create')).not.toBeInTheDocument();
        expect(screen.queryByTestId('crud-action-row-venues-update')).not.toBeInTheDocument();
        expect(screen.queryByTestId('crud-action-row-venues-delete')).not.toBeInTheDocument();
        expect(screen.queryByTestId('crud-all-venues')).not.toBeInTheDocument();
        expect(screen.getByTestId('group-count-venue')).toHaveTextContent('0 / 2');

        const master = within(screen.getByTestId('group-master-venue')).getByRole('checkbox') as HTMLInputElement;
        expect(master).not.toBeChecked();
        expect(master).not.toHaveAttribute('data-indeterminate', 'true');
    });

    test('renders restricted venue as fully selected when visible READ and capability are enabled', () => {
        renderCard({
            groupId: 'venue',
            crudRows: [{key: 'venues', name: 'Venues', description: 'Manage venues'}],
            capRows: [{key: 'venues.switch', name: 'Switch Venues', description: 'Switch venue'}],
            visibleActions: [PermissionAction.READ],
            permissions: {venues: 15},
            capabilities: {'venues.switch': true},
        });

        expect(screen.getByTestId('group-count-venue')).toHaveTextContent('2 / 2');
        const master = within(screen.getByTestId('group-master-venue')).getByRole('checkbox') as HTMLInputElement;
        expect(master).toBeChecked();
        expect(master).not.toHaveAttribute('data-indeterminate', 'true');
    });

    test('explicit CRUD_ACTION_BITS visibleActions renders all four actions and Can do all', () => {
        renderCard({visibleActions: CRUD_ACTION_BITS, permissions: {staff: 7}});

        const group = screen.getByTestId('crud-actions-staff');
        const labels = ['Can view', 'Can create', 'Can update', 'Can delete', 'Can do all'];
        const rows = labels.map((label) => within(group).getByText(label).closest('label') as HTMLLabelElement);

        expect(rows.map((row) => row.textContent)).toEqual(labels);
        expect(screen.getByTestId('crud-all-staff')).toBeInTheDocument();
    });
});