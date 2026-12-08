import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import PermissionCatalogTab from '@/modules/permissions/components/PermissionCatalogTab';
import {DEFAULT_PERMISSIONS_CATALOG} from '@/modules/permissions/constants/roleCatalog';

// The shipped catalog is trusted data, but the chip-strip renderer keeps
// defensive tolerance for document drift: a CRUD def that shipped without an
// `actions` array, and an action value outside the chip label map. Exercise
// both branches by extending the mocked catalog with crafted edge entries.
vi.mock('@/modules/permissions/constants/roleCatalog', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/modules/permissions/constants/roleCatalog')>();

    return {
        ...actual,
        DEFAULT_PERMISSIONS_CATALOG: [
            ...actual.DEFAULT_PERMISSIONS_CATALOG,
            {
                id: 'legacy.crud',
                name: 'Legacy CRUD without actions',
                description: 'Defensive edge: a CRUD entry with no actions array.',
                groupId: 'staff',
                type: 'crud',
            },
            {
                id: 'unknown.action',
                name: 'Unknown action CRUD',
                description: 'Defensive edge: an action value outside the chip label map.',
                groupId: 'staff',
                type: 'crud',
                actions: [16],
            },
        ] as unknown as typeof actual.DEFAULT_PERMISSIONS_CATALOG,
    };
});

function renderTab(props: Partial<React.ComponentProps<typeof PermissionCatalogTab>> = {}) {
    return render(
        <ThemeProvider>
            <PermissionCatalogTab {...props} />
        </ThemeProvider>
    );
}

describe('PermissionCatalogTab', () => {
    test('renders every shipped catalog entry grouped by label', () => {
        renderTab();

        expect(screen.getByText('Dashboard')).toBeInTheDocument();
        expect(screen.getByText('Venue')).toBeInTheDocument();
        expect(screen.getAllByText('Floor Maps').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Tables').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Operations').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Reservations').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Staff').length).toBeGreaterThan(0);
        expect(screen.getByText('Administration')).toBeInTheDocument();

        for (const permission of DEFAULT_PERMISSIONS_CATALOG) {
            expect(screen.getByTestId(`perm-row-${permission.id}`)).toBeInTheDocument();
        }
    });

    test('shows the count of permissions per group', () => {
        renderTab();

        expect(screen.getByTestId('perm-group-count-dashboard')).toHaveTextContent('4 permissions');
        expect(screen.getByTestId('perm-group-count-venue')).toHaveTextContent('2 permissions');
        expect(screen.getByTestId('perm-group-count-floors')).toHaveTextContent('1 permissions');
        expect(screen.getByTestId('perm-group-count-tables')).toHaveTextContent('1 permissions');
        expect(screen.getByTestId('perm-group-count-operations')).toHaveTextContent('1 permissions');
        expect(screen.getByTestId('perm-group-count-administration')).toHaveTextContent('1 permissions');
    });

    test('renders the permission id and description inside each row', () => {
        renderTab();

        expect(within(screen.getByTestId('perm-row-reservations')).getByText('Reservations')).toBeInTheDocument();
        expect(within(screen.getByTestId('perm-row-reservations')).getByText('Add, edit and remove reservations.')).toBeInTheDocument();
    });

    test('renders the R/C/U/D operation chips for CRUD rows', () => {
        renderTab();

        expect(screen.getByTestId('perm-chip-reservations-r')).toBeInTheDocument();
        expect(screen.getByTestId('perm-chip-reservations-c')).toBeInTheDocument();
        expect(screen.getByTestId('perm-chip-reservations-u')).toBeInTheDocument();
        expect(screen.getByTestId('perm-chip-reservations-d')).toBeInTheDocument();
    });

    test('renders a Flag chip for capability rows', () => {
        renderTab();

        expect(screen.getByTestId('perm-flag-dashboard.view')).toBeInTheDocument();
        expect(screen.getByTestId('perm-flag-roles.manage')).toBeInTheDocument();
        expect(screen.queryByTestId('perm-chip-dashboard.view-r')).not.toBeInTheDocument();
    });

    test('filters permissions by search query across groups', () => {
        renderTab();

        fireEvent.change(screen.getByPlaceholderText('Search permissions...'), {target: {value: 'staff'}});

        expect(screen.getByTestId('perm-row-staff')).toBeInTheDocument();
        // "Manage Roles" description mentions roles — not staff.
        expect(screen.queryByTestId('perm-row-reservations')).not.toBeInTheDocument();
    });

    test('shows an empty message when no permissions match the search', () => {
        renderTab();

        fireEvent.change(screen.getByPlaceholderText('Search permissions...'), {target: {value: 'zzz'}});

        expect(screen.getByText('No permissions match your search.')).toBeInTheDocument();
    });

    test('shows a spinner while loading', () => {
        renderTab({isLoading: true});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByTestId('perm-row-staff')).not.toBeInTheDocument();
    });

    test('tolerates defensive catalog edges (missing actions / unknown action values)', () => {
        renderTab();

        // Both crafted CRUD entries render rows under the staff group …
        expect(screen.getByTestId('perm-row-legacy.crud')).toBeInTheDocument();
        expect(screen.getByTestId('perm-row-unknown.action')).toBeInTheDocument();
        // … and neither emits a chip: no actions → no strip; unknown action → skipped.
        expect(screen.queryByTestId('perm-chip-legacy.crud-r')).not.toBeInTheDocument();
        expect(screen.queryByTestId('perm-chip-unknown.action-r')).not.toBeInTheDocument();
    });

    test('given an empty catalog search, when rendered, then no clear button exists', () => {
        renderTab();

        expect(within(screen.getByTestId('permissions-search')).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given a catalog query, when its clear button is clicked, then the field is empty and all groups return', () => {
        renderTab();
        const field = screen.getByTestId('permissions-search');
        const input = within(field).getByPlaceholderText('Search permissions...');

        fireEvent.change(input, {target: {value: 'staff'}});
        expect(screen.queryByTestId('perm-row-reservations')).not.toBeInTheDocument();

        fireEvent.click(within(field).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(input).toHaveValue('');
        expect(screen.getByTestId('perm-row-reservations')).toBeInTheDocument();
        expect(within(field).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given whitespace-only catalog text, when cleared, then the field becomes empty and rows stay visible', () => {
        renderTab();
        const field = screen.getByTestId('permissions-search');
        const input = within(field).getByPlaceholderText('Search permissions...');

        fireEvent.change(input, {target: {value: '   '}});
        expect(screen.queryByText('No permissions match your search.')).not.toBeInTheDocument();
        expect(within(field).getByRole('button', {name: 'Clear search', hidden: true})).toBeInTheDocument();

        fireEvent.click(within(field).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(input).toHaveValue('');
        expect(within(field).queryByRole('button', {name: 'Clear search'})).toBeNull();
        expect(screen.getByTestId('perm-row-staff')).toBeInTheDocument();
    });
});