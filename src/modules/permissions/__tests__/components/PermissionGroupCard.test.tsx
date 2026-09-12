import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import PermissionGroupCard from '@/modules/permissions/components/PermissionGroupCard';
import type {Permission} from '@/types/firestore';

const permissions: Permission[] = [
    {id: 'staff.view', name: 'View Staff', description: 'See the staff list', groupId: 'staff', groupLabel: 'Staff', createdAt: '', updatedAt: ''},
    {id: 'staff.update', name: 'Update Staff', description: 'Edit staff profiles', groupId: 'staff', groupLabel: 'Staff', createdAt: '', updatedAt: ''},
];

function renderCard(props: Partial<React.ComponentProps<typeof PermissionGroupCard>> = {}) {
    const defaults = {
        groupId: 'staff' as const,
        label: 'Staff',
        permissions,
        checkedIds: [] as string[],
        defaultOpen: true,
        onTogglePermission: vi.fn(),
        onToggleGroup: vi.fn(),
    };

    return render(
        <ThemeProvider>
            <PermissionGroupCard {...defaults} {...props} />
        </ThemeProvider>
    );
}

function masterCheckbox() {
    return within(screen.getByTestId('group-toggle-staff')).getByRole('checkbox', {
        name: 'Select all Staff permissions',
    });
}

function permissionCheckbox(id: string) {
    return within(screen.getByTestId(`perm-toggle-${id}`)).getByRole('checkbox');
}

function collapseToggle() {
    return screen.getByTestId('group-collapse-staff');
}

describe('PermissionGroupCard', () => {
    test('renders the group label and permission rows', () => {
        renderCard();

        expect(screen.getByText('Staff')).toBeInTheDocument();
        expect(screen.getByText('View Staff')).toBeInTheDocument();
        expect(screen.getByText('See the staff list')).toBeInTheDocument();
        expect(screen.getByText('Update Staff')).toBeInTheDocument();
    });

    test('shows the selected count when nothing is checked', () => {
        renderCard({checkedIds: []});

        expect(screen.getByText('0 / 2')).toBeInTheDocument();
    });

    test('shows the selected count when some are checked', () => {
        renderCard({checkedIds: ['staff.view']});

        expect(screen.getByText('1 / 2')).toBeInTheDocument();
    });

    test('marks the master checkbox indeterminate when partially selected', () => {
        renderCard({checkedIds: ['staff.view']});

        expect(masterCheckbox()).toHaveAttribute('data-indeterminate', 'true');
        expect(masterCheckbox()).toHaveAttribute('aria-checked', 'mixed');
    });

    test('marks the master checkbox checked when all are selected', () => {
        renderCard({checkedIds: ['staff.view', 'staff.update']});

        expect(masterCheckbox()).toBeChecked();
        expect(masterCheckbox()).not.toHaveAttribute('data-indeterminate', 'true');
    });

    test('checks individual permission rows', () => {
        renderCard({checkedIds: ['staff.update']});

        expect(permissionCheckbox('staff.update')).toBeChecked();
        expect(permissionCheckbox('staff.view')).not.toBeChecked();
    });

    test('fires onToggleGroup from the master checkbox', () => {
        const onToggleGroup = vi.fn();
        renderCard({onToggleGroup});

        fireEvent.click(masterCheckbox());

        expect(onToggleGroup).toHaveBeenCalledTimes(1);
    });

    test('fires onTogglePermission with the permission id', () => {
        const onTogglePermission = vi.fn();
        renderCard({onTogglePermission});

        fireEvent.click(permissionCheckbox('staff.view'));

        expect(onTogglePermission).toHaveBeenCalledWith('staff.view');
    });

    test('disables all checkboxes while submitting', () => {
        renderCard({isSubmitting: true, checkedIds: ['staff.view']});

        expect(masterCheckbox()).toBeDisabled();
        expect(permissionCheckbox('staff.view')).toBeDisabled();
        expect(permissionCheckbox('staff.update')).toBeDisabled();
    });

    test('starts collapsed when defaultOpen is false and permission rows are hidden', () => {
        renderCard({defaultOpen: false});

        expect(screen.getByTestId('group-collapse-staff')).toHaveAttribute('aria-expanded', 'false');
        expect(screen.getByTestId('group-collapse-staff')).toHaveAttribute(
            'aria-controls',
            'group-staff-content'
        );
        expect(screen.queryByRole('checkbox', {name: /Toggle View Staff/i})).not.toBeInTheDocument();
    });

    test('starts expanded when defaultOpen is true', () => {
        renderCard({defaultOpen: true});

        expect(screen.getByTestId('group-collapse-staff')).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByRole('checkbox', {name: /Toggle View Staff/i})).toBeInTheDocument();
    });

    test('toggles the collapse from the header button with keyboard semantics', async () => {
        renderCard({defaultOpen: false});

        const toggle = collapseToggle();
        expect(toggle).toHaveAttribute('aria-expanded', 'false');

        fireEvent.click(toggle);
        expect(toggle).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByRole('checkbox', {name: /Toggle View Staff/i})).toBeInTheDocument();

        fireEvent.click(toggle);
        expect(toggle).toHaveAttribute('aria-expanded', 'false');

        // The Collapse transition needs extra frames before the region is hidden.
        await waitFor(() => {
            expect(screen.queryByRole('checkbox', {name: /Toggle View Staff/i})).not.toBeInTheDocument();
        });
    });

    test('exposes a group-scoped region id for aria-controls', () => {
        renderCard({groupId: 'staff'});

        expect(screen.getByTestId('group-collapse-staff')).toHaveAttribute('aria-controls', 'group-staff-content');
        expect(screen.getByTestId('group-collapse-region-staff')).toHaveAttribute('id', 'group-staff-content');
    });

    test('labels the header button with the group label and selected count', () => {
        renderCard({checkedIds: ['staff.view']});

        expect(screen.getByTestId('group-collapse-staff')).toHaveAttribute(
            'aria-label',
            'Staff permissions, 1 selected'
        );
    });

    test('renders the group icon container with an svg', () => {
        renderCard({groupId: 'staff'});

        const iconContainer = screen.getByTestId('group-icon-staff');
        expect(iconContainer.querySelector('svg')).toBeInTheDocument();
    });

    test('clicking a permission checkbox does not change collapse state', () => {
        const onTogglePermission = vi.fn();
        renderCard({defaultOpen: true, onTogglePermission});

        fireEvent.click(permissionCheckbox('staff.view'));

        expect(onTogglePermission).toHaveBeenCalledWith('staff.view');
        expect(collapseToggle()).toHaveAttribute('aria-expanded', 'true');
    });

    test('chevron icon renders inside the collapse header button', () => {
        renderCard({defaultOpen: false});

        expect(collapseToggle().querySelector('svg')).toBeInTheDocument();
    });

    test('uses compact header-button and permission-row padding (mobile-tuned form)', () => {
        renderCard();

        // Header button: py 1.25 (10px).
        expect(screen.getByTestId('group-collapse-staff')).toHaveStyle({
            paddingTop: '10px',
            paddingBottom: '10px',
        });
        // Permission row wrapper: py 0.75 (6px).
        const row = screen.getByTestId('perm-toggle-staff.view').parentElement;
        expect(row).toHaveStyle({
            paddingTop: '6px',
            paddingBottom: '6px',
        });
    });
});