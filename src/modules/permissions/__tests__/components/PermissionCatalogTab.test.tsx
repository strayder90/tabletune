import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import PermissionCatalogTab from '@/modules/permissions/components/PermissionCatalogTab';
import type {Permission} from '@/types/firestore';

const permissions: Permission[] = [
    {id: 'reservations.view', name: 'View Reservations', description: 'See reservations', groupId: 'reservations', groupLabel: 'Reservations', createdAt: '', updatedAt: ''},
    {id: 'staff.create', name: 'Create Staff', description: 'Add staff', groupId: 'staff', groupLabel: 'Staff', createdAt: '', updatedAt: ''},
];

function renderTab(props: Partial<React.ComponentProps<typeof PermissionCatalogTab>> = {}) {
    return render(
        <ThemeProvider>
            <PermissionCatalogTab permissions={permissions} {...props} />
        </ThemeProvider>
    );
}

describe('PermissionCatalogTab', () => {
    test('renders permission rows grouped by label', () => {
        renderTab();

        expect(screen.getByText('Reservations')).toBeInTheDocument();
        expect(screen.getByText('Staff')).toBeInTheDocument();
        expect(screen.getByText('View Reservations')).toBeInTheDocument();
        expect(screen.getByText('Create Staff')).toBeInTheDocument();
    });

    test('renders the permission id underneath each row', () => {
        renderTab();

        expect(screen.getByTestId('perm-id-reservations.view')).toHaveTextContent('reservations.view');
        expect(screen.getByTestId('perm-id-staff.create')).toHaveTextContent('staff.create');
    });

    test('shows the count of permissions per group', () => {
        renderTab();

        expect(screen.getByTestId('perm-group-count-reservations')).toHaveTextContent('1 permissions');
        expect(screen.getByTestId('perm-group-count-staff')).toHaveTextContent('1 permissions');
    });

    test('falls back to the shipped catalog when no permissions loaded', () => {
        renderTab({permissions: []});

        expect(screen.getByTestId('perm-row-dashboard.view')).toBeInTheDocument();
        expect(screen.getByText('View Dashboard')).toBeInTheDocument();
        expect(screen.getByTestId('perm-row-venues.manage')).toBeInTheDocument();
    });

    test('falls back to the shipped catalog when permissions is undefined', () => {
        renderTab({permissions: undefined});

        expect(screen.getByTestId('perm-row-dashboard.view')).toBeInTheDocument();
    });

    test('filters permissions by search query', () => {
        renderTab();

        fireEvent.change(within(screen.getByTestId('permissions-search')).getByRole('textbox'), {
            target: {value: 'reservation'},
        });

        expect(screen.getByText('View Reservations')).toBeInTheDocument();
        expect(screen.queryByText('Create Staff')).not.toBeInTheDocument();
    });

    test('shows an empty message when search matches nothing', () => {
        renderTab();

        fireEvent.change(within(screen.getByTestId('permissions-search')).getByRole('textbox'), {
            target: {value: 'zzz'},
        });

        expect(screen.getByText('No permissions match your search.')).toBeInTheDocument();
    });

    test('shows a loading indicator while the catalog loads', () => {
        renderTab({isLoading: true});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });
});