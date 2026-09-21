import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import RoleCard from '@/modules/permissions/components/RoleCard';
import type {Role} from '@/types/firestore';

const defaultRole: Role = {
    id: 'org-1:manager',
    name: 'Manager',
    description: 'Manages daily operations for one venue',
    type: 'custom',
    kind: 'manager',
    permissions: ['a', 'b', 'c'],
    organizationId: 'org-1',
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
    test('renders default role name, DEFAULT badge and description', () => {
        renderCard(defaultRole);

        expect(screen.getByTestId('role-name-org-1:manager')).toHaveTextContent('Manager');
        expect(screen.getByTestId('role-type-org-1:manager')).toHaveTextContent('DEFAULT');
        expect(screen.getByText('Manages daily operations for one venue')).toBeInTheDocument();
    });

    test('renders custom role badge', () => {
        renderCard(customRole);

        expect(screen.getByTestId('role-type-door_host')).toHaveTextContent('CUSTOM');
    });

    test('shows the default kind label as the subtitle', () => {
        // Role named differently from its kind ensures the subtitle text is
        // unambiguous (name renders in an h6, kind label in a caption span).
        renderCard({...defaultRole, id: 'org-1:hostess', name: 'Floor Host', kind: 'hostess'});

        expect(screen.getByText('Hostess')).toBeInTheDocument();
        expect(screen.getByText('Hostess').tagName).toBe('SPAN');
    });

    test('shows the permission count against the catalog total', () => {
        renderCard(defaultRole);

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

    test('falls back to a CUSTOM badge and "Custom Role" label for roles without a kind', () => {
        const unknown: Role = {...defaultRole, id: 'bouncer', name: 'Bouncer', kind: undefined};
        renderCard(unknown);

        expect(screen.getByTestId('role-type-bouncer')).toHaveTextContent('CUSTOM');
        expect(screen.getByText('Custom Role')).toBeInTheDocument();
    });

    test('renders the manager accent icon from the role kind', () => {
        renderCard({...defaultRole, kind: 'manager'});

        expect(screen.getByTestId('AdminPanelSettingsIcon')).toBeInTheDocument();
    });

    test('renders the hostess accent icon from the role kind', () => {
        renderCard({...defaultRole, kind: 'hostess'});

        expect(screen.getByTestId('PersonIcon')).toBeInTheDocument();
    });

    test('renders the staff accent icon from the role kind', () => {
        renderCard({...defaultRole, kind: 'staff'});

        expect(screen.getByTestId('TableRestaurantIcon')).toBeInTheDocument();
    });

    test('renders the star icon for custom roles', () => {
        renderCard(customRole);

        expect(screen.getByTestId('StarOutlinedIcon')).toBeInTheDocument();
    });
});