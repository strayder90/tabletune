import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import RoleCard from '@/modules/permissions/components/RoleCard';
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

const hostessRole: Role = {
    id: 'org-1:hostess',
    name: 'Hostess',
    description: 'Seats guests',
    kind: 'hostess',
    permissions: {reservations: 7},
    capabilities: {'dashboard.view': true},
    organizationId: 'org-1',
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

const staffRole: Role = {
    id: 'org-1:staff',
    name: 'Staff',
    description: 'General staff',
    kind: 'staff',
    permissions: {events: 1},
    capabilities: {'dashboard.view': true},
    organizationId: 'org-1',
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

/** Role without a kind — legacy/custom doc in the fixed-three model. */
const customRole: Role = {
    id: 'door_host',
    name: 'Door Host',
    description: 'Greets guests at the door',
    permissions: {events: 1},
    capabilities: {},
    organizationId: 'org-1',
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

function renderCard(role: Role, props: Partial<React.ComponentProps<typeof RoleCard>> = {}) {
    return render(
        <ThemeProvider>
            <RoleCard role={role} assignedCount={0} totalActions={29} onEdit={vi.fn()} {...props} />
        </ThemeProvider>
    );
}

describe('RoleCard', () => {
    test('renders default role name, DEFAULT badge and description', () => {
        renderCard(managerRole);

        expect(screen.getByTestId('role-name-org-1:manager')).toHaveTextContent('Manager');
        expect(screen.getByTestId('role-type-org-1:manager')).toHaveTextContent('Default');
        expect(screen.getByText('Manages daily operations for one venue')).toBeInTheDocument();
    });

    test('renders the DEFAULT badge for other default role kinds', () => {
        renderCard(hostessRole);

        expect(screen.getByTestId('role-type-org-1:hostess')).toHaveTextContent('Default');
    });

    test('renders custom role badge and "Custom Role" subtitle', () => {
        renderCard(customRole);

        expect(screen.getByTestId('role-type-door_host')).toHaveTextContent('Custom');
        expect(screen.getByText('Custom Role')).toBeInTheDocument();
    });

    test('falls back to a CUSTOM badge for roles without a kind', () => {
        const untyped: Role = {...customRole, kind: undefined};
        renderCard(untyped);

        expect(screen.getByTestId('role-type-door_host')).toHaveTextContent('Custom');
        expect(screen.getByText('Custom Role')).toBeInTheDocument();
    });

    test('renders the manager accent icon from the role kind', () => {
        renderCard(managerRole);

        expect(screen.getByTestId('ManageAccountsOutlinedIcon')).toBeInTheDocument();
    });

    test('renders the hostess accent icon from the role kind', () => {
        renderCard(hostessRole);

        expect(screen.getByTestId('PersonOutlinedIcon')).toBeInTheDocument();
    });

    test('renders the staff accent icon from the role kind', () => {
        renderCard(staffRole);

        expect(screen.getByTestId('TableRestaurantOutlinedIcon')).toBeInTheDocument();
    });

    test('renders the star icon for custom roles', () => {
        renderCard(customRole);

        expect(screen.getByTestId('StarOutlinedIcon')).toBeInTheDocument();
    });

    test('shows the permission action count against the catalog total', () => {
        // reservations=7 (3) + staff=1 (1) + 2 capabilities = 6 actions.
        renderCard(managerRole);

        expect(screen.getByTestId('role-actions-org-1:manager')).toHaveTextContent('6 of 29 actions');
    });

    test('shows a partial action count for a lean role', () => {
        // events=1 (1 action), no capabilities = 1 action.
        renderCard(customRole);

        expect(screen.getByTestId('role-actions-door_host')).toHaveTextContent('1 of 29 actions');
    });

    test('shows the assigned user count with plural wording', () => {
        renderCard(managerRole, {assignedCount: 3});

        expect(screen.getByTestId('role-users-org-1:manager')).toHaveTextContent('3 users');
    });

    test('shows the assigned user count with singular wording', () => {
        renderCard(staffRole, {assignedCount: 1});

        expect(screen.getByTestId('role-users-org-1:staff')).toHaveTextContent('1 user');
    });

    test('opens the edit dialog when the card is clicked', () => {
        const onEdit = vi.fn();
        renderCard(managerRole, {onEdit});

        fireEvent.click(screen.getByRole('button', {name: /^Manager/}));

        expect(onEdit).toHaveBeenCalledWith(managerRole);
    });
});