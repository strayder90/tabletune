import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import PermissionsStatCards from '@/modules/permissions/components/PermissionsStatCards';
import type {RoleStats} from '@/modules/permissions/types';

const stats: RoleStats = {
    totalRoles: 6,
    defaultRoles: 4,
    customRoles: 2,
    totalPermissions: 15,
    usersPerRole: {},
};

function renderCards(props: Partial<React.ComponentProps<typeof PermissionsStatCards>> = {}) {
    return render(
        <ThemeProvider>
            <PermissionsStatCards stats={stats} {...props} />
        </ThemeProvider>
    );
}

describe('PermissionsStatCards', () => {
    test('renders all four stat tiles with labels', () => {
        renderCards();

        expect(screen.getByText('Total Roles')).toBeInTheDocument();
        expect(screen.getByText('Default Roles')).toBeInTheDocument();
        expect(screen.getByText('Custom Roles')).toBeInTheDocument();
        expect(screen.getByText('Permissions')).toBeInTheDocument();
    });

    test('shows the stat values', () => {
        renderCards();

        expect(screen.getByTestId('stat-totalRoles')).toHaveTextContent('6');
        expect(screen.getByTestId('stat-defaultRoles')).toHaveTextContent('4');
        expect(screen.getByTestId('stat-customRoles')).toHaveTextContent('2');
        expect(screen.getByTestId('stat-totalPermissions')).toHaveTextContent('15');
    });

    test('shows a placeholder dash while loading', () => {
        renderCards({isLoading: true});

        expect(screen.getByTestId('stat-totalRoles')).toHaveTextContent('—');
        expect(screen.getByTestId('stat-totalPermissions')).toHaveTextContent('—');
    });

    test('renders the stat descriptions', () => {
        renderCards();

        expect(screen.getByText('All roles in your venue')).toBeInTheDocument();
        expect(screen.getByText('Manager · Hostess · Staff')).toBeInTheDocument();
        expect(screen.getByText('Created by your team')).toBeInTheDocument();
        expect(screen.getByText('Across all roles')).toBeInTheDocument();
    });
});