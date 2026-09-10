import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import PermissionGroupCard from '@/modules/permissions/components/PermissionGroupCard';
import type {Permission} from '@/types/firestore';

const permissions: Permission[] = [
    {id: 'staff.view', name: 'View Staff', description: 'See the staff list', groupId: 'staff', groupLabel: 'Staff', createdAt: '', updatedAt: ''},
    {id: 'staff.update', name: 'Update Staff', description: 'Edit staff profiles', groupId: 'staff', groupLabel: 'Staff', createdAt: '', updatedAt: ''},
];

function renderCard(props: Partial<React.ComponentProps<typeof PermissionGroupCard>> = {}) {
    const defaults = {
        label: 'Staff',
        permissions,
        checkedIds: [] as string[],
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
    return within(screen.getByTestId('group-toggle-staff')).getByRole('checkbox');
}

function permissionCheckbox(id: string) {
    return within(screen.getByTestId(`perm-toggle-${id}`)).getByRole('checkbox');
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

        expect(screen.getByText('0 of 2 selected')).toBeInTheDocument();
    });

    test('shows the selected count when some are checked', () => {
        renderCard({checkedIds: ['staff.view']});

        expect(screen.getByText('1 of 2 selected')).toBeInTheDocument();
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

    test('uses compact header and permission-row padding (mobile-tuned form)', () => {
        renderCard();

        // Header: py 1 (8px) instead of the previous 1.25 (10px).
        expect(screen.getByTestId('group-toggle-staff')).toHaveStyle({
            paddingTop: '8px',
            paddingBottom: '8px',
        });
        // Permission row wrapper: py 0.5 (4px) instead of the previous 0.75 (6px).
        const row = screen.getByTestId('perm-toggle-staff.view').parentElement;
        expect(row).toHaveStyle({
            paddingTop: '4px',
            paddingBottom: '4px',
        });
    });

    test('stretches to fill its grid cell height', () => {
        renderCard();

        // SectionCard root receives height: 100% so sibling group cards in the
        // same grid row render with equal heights.
        const sectionCard = screen.getByTestId('group-toggle-staff').parentElement;
        expect(sectionCard).toHaveStyle({height: '100%'});
    });
});