import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import RoleCard from '@/modules/permissions/components/RoleCard';
import type {Role} from '@/types/firestore';

const systemRole: Role = {
    id: 'manager',
    name: 'Manager',
    description: 'Manages daily operations for one venue',
    type: 'system',
    permissions: ['a', 'b', 'c'],
    organizationId: null,
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

const customRole: Role = {
    id: 'door_host',
    name: 'Door Host',
    description: 'Greets guests at the door',
    type: 'custom',
    permissions: ['a'],
    organizationId: 'org-1',
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

function renderCard(role: Role, props: Partial<React.ComponentProps<typeof RoleCard>> = {}) {
    return render(
        <ThemeProvider>
            <RoleCard role={role} assignedCount={0} totalPermissions={15} onEdit={vi.fn()} {...props} />
        </ThemeProvider>
    );
}

describe('RoleCard', () => {
    test('renders system role name, badge and description', () => {
        renderCard(systemRole);

        expect(screen.getByTestId('role-name-manager')).toHaveTextContent('Manager');
        expect(screen.getByTestId('role-type-manager')).toHaveTextContent('SYSTEM');
        expect(screen.getByText('Manages daily operations for one venue')).toBeInTheDocument();
    });

    test('renders custom role badge', () => {
        renderCard(customRole);

        expect(screen.getByTestId('role-type-door_host')).toHaveTextContent('CUSTOM');
    });

    test('shows the permission count against the catalog total', () => {
        renderCard(systemRole);

        expect(screen.getByText('3 of 15 permissions')).toBeInTheDocument();
    });

    test('shows the assigned user count with singular wording', () => {
        renderCard(customRole, {assignedCount: 1});

        expect(screen.getByTestId('role-users-door_host')).toHaveTextContent('1 user');
    });

    test('shows the assigned user count with plural wording', () => {
        renderCard(customRole, {assignedCount: 4});

        expect(screen.getByTestId('role-users-door_host')).toHaveTextContent('4 users');
    });

    test('opens the edit dialog when the card is clicked', () => {
        const onEdit = vi.fn();
        renderCard(customRole, {onEdit});

        fireEvent.click(screen.getByTestId('role-card-door_host'));

        expect(onEdit).toHaveBeenCalledWith(customRole);
    });

    test('falls back to the role id label for unknown system roles', () => {
        const unknown: Role = {...systemRole, id: 'bouncer'};
        renderCard(unknown);

        expect(screen.getByText('bouncer')).toBeInTheDocument();
    });

    test('renders the venue owner accent icon', () => {
        renderCard({...systemRole, id: 'venue_owner', name: 'Venue Owner'});

        expect(screen.getByTestId('WorkspacePremiumIcon')).toBeInTheDocument();
    });

    test('renders the hostess accent icon', () => {
        renderCard({...systemRole, id: 'hostess', name: 'Hostess'});

        expect(screen.getByTestId('PersonIcon')).toBeInTheDocument();
    });

    test('renders the staff accent icon', () => {
        renderCard({...systemRole, id: 'staff', name: 'Staff'});

        expect(screen.getByTestId('TableRestaurantIcon')).toBeInTheDocument();
    });
});