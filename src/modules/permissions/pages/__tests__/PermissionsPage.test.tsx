import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import {Provider} from 'react-redux';
import {MemoryRouter, Route, Routes} from 'react-router-dom';

import {store} from '@redux/store';
import {ThemeProvider} from '@utils/mui';
import PermissionsPage from '@/modules/permissions/pages/PermissionsPage';
import type {AppUser, Permission, Role} from '@/types/firestore';

const {mockCreateMutate, mockUpdateMutate, mockDeleteMutate, pending} = vi.hoisted(() => ({
    mockCreateMutate: vi.fn(),
    mockUpdateMutate: vi.fn(),
    mockDeleteMutate: vi.fn(),
    pending: {create: false, update: false, delete: false},
}));

const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockUseRoles = vi.hoisted(() => vi.fn());
const mockUsePermissions = vi.hoisted(() => vi.fn());
const mockUseUsersByOrganization = vi.hoisted(() => vi.fn());
const mockUseRoleSeed = vi.hoisted(() => vi.fn());

vi.mock('@redux/hooks', () => ({
    useAppSelector: (selector: unknown) => mockUseAppSelector(selector),
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectUser: (state: unknown) => state,
}));

vi.mock('@/hooks/roles.hooks', () => ({
    useRoles: (...args: unknown[]) => mockUseRoles(...args),
    useCreateRole: () => ({mutate: mockCreateMutate, isPending: pending.create}),
    useUpdateRole: () => ({mutate: mockUpdateMutate, isPending: pending.update}),
    useDeleteRole: () => ({mutate: mockDeleteMutate, isPending: pending.delete}),
}));

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissions: (...args: unknown[]) => mockUsePermissions(...args),
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUsersByOrganization: (...args: unknown[]) => mockUseUsersByOrganization(...args),
}));

vi.mock('@modules/dashboard/hooks/useDashboardView', () => ({
    useDashboardView: () => ({
        mobileSection: 'overview' as const,
        setMobileSection: vi.fn(),
    }),
}));

vi.mock('@modules/dashboard/hooks/useDrawer', () => ({
    useDrawer: () => ({
        isDrawerOpen: false,
        openDrawer: vi.fn(),
        closeDrawer: vi.fn(),
        toggleDrawer: vi.fn(),
    }),
}));

vi.mock('@/modules/permissions/hooks/useRoleSeed', () => ({
    useRoleSeed: () => mockUseRoleSeed(),
}));

const managerRole: Role = {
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

const doorHostRole: Role = {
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

const permissions: Permission[] = [
    {id: 'dashboard.view', name: 'View Dashboard', description: 'See the dashboard', groupId: 'dashboard', groupLabel: 'Dashboard', createdAt: '', updatedAt: ''},
    {id: 'staff.view', name: 'View Staff', description: 'See staff', groupId: 'staff', groupLabel: 'Staff', createdAt: '', updatedAt: ''},
];

function makeUser(id: string, role: string, roleId?: string): AppUser {
    return {
        id,
        firstName: 'User',
        lastName: id,
        email: `${id}@test.com`,
        organizationId: 'org-1',
        role: role as AppUser['role'],
        roleId,
        isActive: true,
        venueIds: [],
        createdAt: '',
        updatedAt: '',
        createdBy: null,
        updatedBy: null,
    };
}

function renderPage(initialEntries: string[] = ['/admin/roles']) {
    return render(
        <MemoryRouter initialEntries={initialEntries}>
            <Provider store={store}>
                <ThemeProvider>
                    <Routes>
                        <Route path='admin/roles/add' element={<PermissionsPage />} />
                        <Route path='admin/roles/:roleId/edit' element={<PermissionsPage />} />
                        <Route path='admin/roles' element={<PermissionsPage />} />
                        <Route path='dashboard' element={<div>dashboard-target</div>} />
                        <Route path='operations/events' element={<div>events-target</div>} />
                        <Route path='operations/reservations' element={<div>reservations-target</div>} />
                        <Route path='*' element={<div>unknown-target</div>} />
                    </Routes>
                </ThemeProvider>
            </Provider>
        </MemoryRouter>
    );
}

describe('PermissionsPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        pending.create = false;
        pending.update = false;
        pending.delete = false;
        mockUseAppSelector.mockReturnValue({uid: 'user-1'});
        mockUseRoleSeed.mockReturnValue({isSeeding: false, seedError: null});
        mockUseRoles.mockReturnValue({
            data: [managerRole, doorHostRole],
            isLoading: false,
            isError: false,
        });
        mockUsePermissions.mockReturnValue({
            data: permissions,
            isLoading: false,
            isError: false,
        });
        mockUseUsersByOrganization.mockReturnValue({
            data: [makeUser('user-1', 'hostess')],
            isLoading: false,
            isError: false,
        });
    });

    test('renders the title, stat cards and role cards', () => {
        renderPage();

        expect(screen.getByText('Roles & Permissions')).toBeInTheDocument();
        expect(screen.getByTestId('stat-totalRoles')).toHaveTextContent('2');
        expect(screen.getByTestId('stat-defaultRoles')).toHaveTextContent('1');
        expect(screen.getByTestId('stat-customRoles')).toHaveTextContent('1');
        expect(screen.getByTestId('role-name-org-1:manager')).toHaveTextContent('Manager');
        expect(screen.getByTestId('role-name-door_host')).toHaveTextContent('Door Host');
    });

    test('renders the assigned user count on role cards', () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: [makeUser('user-1', 'hostess'), makeUser('user-2', 'staff', 'door_host')],
            isLoading: false,
            isError: false,
        });

        renderPage();

        expect(screen.getByTestId('role-users-door_host')).toHaveTextContent('1 user');
    });

    test('shows only the header + spinner while roles load (no chrome)', () => {
        mockUseRoles.mockReturnValue({data: undefined, isLoading: true, isError: false});

        renderPage();

        // Header is present
        expect(screen.getByText('Roles & Permissions')).toBeInTheDocument();
        // Spinner is present
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        // Chrome must NOT render below the header's divider
        expect(screen.queryByRole('tab')).not.toBeInTheDocument();
        expect(screen.queryByPlaceholderText('Search roles...')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /add role/i})).not.toBeInTheDocument();
    });

    test('shows only the header + spinner while permissions load', () => {
        mockUsePermissions.mockReturnValue({data: undefined, isLoading: true, isError: false});

        renderPage();

        expect(screen.getByText('Roles & Permissions')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    });

    test('shows an error message when roles fail to load', () => {
        mockUseRoles.mockReturnValue({data: undefined, isLoading: false, isError: true});

        renderPage();

        expect(screen.getByText('Failed to load roles and permissions. Please try again later.')).toBeInTheDocument();
    });

    test('shows an empty state when no roles exist', () => {
        mockUseRoles.mockReturnValue({data: [], isLoading: false, isError: false});

        renderPage();

        expect(screen.getByText('No roles yet')).toBeInTheDocument();
    });

    test('shows the seed error banner when seeding fails', () => {
        mockUseRoleSeed.mockReturnValue({isSeeding: false, seedError: 'seed boom'});

        renderPage();

        expect(screen.getByText(/Failed to seed default roles and permissions/)).toBeInTheDocument();
    });

    test('opens the create dialog from the Add Role button', async () => {
        renderPage();

        fireEvent.click(screen.getByRole('button', {name: /add role/i}));

        expect(await screen.findByText('Create New Role')).toBeInTheDocument();
    });

    test('opens the edit dialog from a role card (default role: name editable, delete available)', async () => {
        renderPage();

        fireEvent.click(screen.getByTestId('role-card-org-1:manager'));

        expect(await screen.findByText('Edit Role')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Reset'})).not.toBeInTheDocument();
        expect(screen.getByRole('textbox', {name: /role name/i})).toBeEnabled();
        expect(screen.getByRole('button', {name: 'Delete'})).toBeInTheDocument();
    });

    test('submits a new role through the dialog and navigates back to the base view', async () => {
        mockCreateMutate.mockImplementation((_input: unknown, {onSuccess}: {onSuccess: () => void}) => {
            onSuccess();
        });

        renderPage();

        fireEvent.click(screen.getByRole('button', {name: /add role/i}));
        await screen.findByText('Create New Role');
        fireEvent.change(screen.getByRole('textbox', {name: /role name/i}), {target: {value: 'New Host'}});
        // Groups start collapsed in create mode — expand Staff first.
        fireEvent.click(screen.getByTestId('group-collapse-staff'));
        fireEvent.click(within(screen.getByTestId('perm-toggle-staff.view')).getByRole('checkbox'));
        fireEvent.click(screen.getByRole('button', {name: 'Create'}));

        await waitFor(() => {
            expect(mockCreateMutate).toHaveBeenCalledTimes(1);
        });
        await waitFor(() => {
            expect(screen.queryByText('Create New Role')).not.toBeInTheDocument();
        });
        // Back on the base view after the success navigation.
        expect(screen.getByRole('button', {name: /add role/i})).toBeInTheDocument();
    }, 10000);

    test('deletes a custom role through the edit dialog', async () => {
        mockDeleteMutate.mockImplementation((_id: string, {onSuccess}: {onSuccess: () => void}) => {
            onSuccess();
        });

        renderPage(['/admin/roles/door_host/edit']);

        fireEvent.click(await screen.findByRole('button', {name: 'Delete'}));

        expect(screen.getByText('Delete Role?')).toBeInTheDocument();

        fireEvent.click(within(screen.getByTestId('delete-role-dialog')).getByRole('button', {name: 'Delete'}));

        await waitFor(() => {
            expect(mockDeleteMutate).toHaveBeenCalledWith('door_host', expect.anything());
        });
    }, 10000);

    test('blocks the delete confirm when the role is assigned to users', async () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: [makeUser('user-1', 'hostess'), makeUser('user-2', 'staff', 'door_host')],
            isLoading: false,
            isError: false,
        });

        renderPage(['/admin/roles/door_host/edit']);

        fireEvent.click(await screen.findByRole('button', {name: 'Delete'}));

        const confirmButton = within(screen.getByTestId('delete-role-dialog')).getByRole('button', {name: 'Delete'});
        expect(confirmButton).toBeDisabled();
        expect(screen.getByText(/assigned to 1 user/)).toBeInTheDocument();
    });

    test('shows the mutation error dialog on delete failure', async () => {
        mockDeleteMutate.mockImplementation((_id: string, {onError}: {onError: (error: Error) => void}) => {
            onError(new Error('delete boom'));
        });

        renderPage(['/admin/roles/door_host/edit']);

        fireEvent.click(await screen.findByRole('button', {name: 'Delete'}));
        fireEvent.click(within(screen.getByTestId('delete-role-dialog')).getByRole('button', {name: 'Delete'}));

        await waitFor(() => {
            expect(screen.getByText('Error')).toBeInTheDocument();
        });
        expect(screen.getByText('delete boom')).toBeInTheDocument();
    }, 10000);

    test('blocks delete confirm while the users query is loading', async () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
        });

        renderPage(['/admin/roles/door_host/edit']);

        fireEvent.click(await screen.findByRole('button', {name: 'Delete'}));

        expect(screen.getByText('Confirming assigned users…')).toBeInTheDocument();
        expect(within(screen.getByTestId('delete-role-dialog')).getByRole('button', {name: 'Delete'})).toBeDisabled();
    });

    test('blocks delete confirm when the users query failed', async () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
        });

        renderPage(['/admin/roles/door_host/edit']);

        fireEvent.click(await screen.findByRole('button', {name: 'Delete'}));

        expect(screen.getByText(/Couldn't verify assigned users\./)).toBeInTheDocument();
        expect(within(screen.getByTestId('delete-role-dialog')).getByRole('button', {name: 'Delete'})).toBeDisabled();
    });

    test('renders roles and the permissions tab even when the users query fails', () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
        });

        renderPage();

        // No page-level error gate; roles render with zero assignment counts.
        expect(screen.queryByText('Failed to load roles and permissions. Please try again later.')).not.toBeInTheDocument();
        expect(screen.getByTestId('role-name-org-1:manager')).toBeInTheDocument();
        expect(screen.getByTestId('role-users-org-1:manager')).toHaveTextContent('0 users');

        fireEvent.click(screen.getByRole('tab', {name: /permissions/i}));

        expect(screen.getByTestId('perm-row-dashboard.view')).toBeInTheDocument();
    });

    test('renders roles immediately while the users query is still loading', () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
        });

        renderPage();

        expect(screen.getByTestId('role-name-org-1:manager')).toBeInTheDocument();
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    test('switches to the permissions catalog tab', () => {
        renderPage();

        fireEvent.click(screen.getByRole('tab', {name: /permissions/i}));

        expect(screen.getByTestId('perm-row-dashboard.view')).toBeInTheDocument();
        expect(screen.queryByText('Door Host')).not.toBeInTheDocument();
    });

    test('filters role cards by search query', () => {
        renderPage();

        fireEvent.change(screen.getByPlaceholderText('Search roles...'), {target: {value: 'door'}});

        expect(screen.getByText('Door Host')).toBeInTheDocument();
        expect(screen.queryByText('Manager')).not.toBeInTheDocument();
    });

    test('shows an empty search message when no roles match', () => {
        renderPage();

        fireEvent.change(screen.getByPlaceholderText('Search roles...'), {target: {value: 'zzz'}});

        expect(screen.getByText('No roles match your search.')).toBeInTheDocument();
    });

    test('navigates back with the back arrow (browser history)', async () => {
        renderPage(['/admin/roles', '/admin/roles/add']);

        expect(await screen.findByText('Create New Role')).toBeInTheDocument();

        const backButton = screen.getByTestId('ArrowBackRoundedIcon').closest('button');
        fireEvent.click(backButton!);

        await waitFor(() => {
            expect(screen.queryByText('Create New Role')).not.toBeInTheDocument();
        });
        expect(screen.getByRole('button', {name: /add role/i})).toBeInTheDocument();
    });

    test('renders mobile bottom navigation on small screens and routes through it', async () => {
        const originalMatchMedia = window.matchMedia;
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
            matches: query.includes('max-width'),
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })) as unknown as typeof window.matchMedia;

        try {
            renderPage();

            if (!document.body.innerHTML.includes('MuiBottomNavigation')) {
                throw new Error('PROBE: BottomNav absent. HTML head: ' + document.body.innerHTML.slice(0, 400));
            }

            // Project pattern: BottomNavigationAction buttons are not exposed with
            // an accessible role/name — resolve the label text and climb to the button.
            fireEvent.click(screen.getByText('Menu').closest('button')!);
            fireEvent.click(screen.getByText('Overview').closest('button')!);
            expect(await screen.findByText('dashboard-target')).toBeInTheDocument();

            renderPage();
            fireEvent.click(screen.getByText('Events').closest('button')!);
            expect(await screen.findByText('events-target')).toBeInTheDocument();

            renderPage();
            fireEvent.click(screen.getByText('Reservations').closest('button')!);
            expect(await screen.findByText('reservations-target')).toBeInTheDocument();
        } finally {
            window.matchMedia = originalMatchMedia;
        }
    });

    test('deletes a default org role through its edit dialog (no reset flow exists)', async () => {
        mockDeleteMutate.mockImplementation((_id: string, {onSuccess}: {onSuccess: () => void}) => {
            onSuccess();
        });

        renderPage(['/admin/roles/org-1:manager/edit']);

        fireEvent.click(await screen.findByRole('button', {name: 'Delete'}));

        expect(screen.getByText('Delete Role?')).toBeInTheDocument();

        fireEvent.click(within(screen.getByTestId('delete-role-dialog')).getByRole('button', {name: 'Delete'}));

        await waitFor(() => {
            expect(mockDeleteMutate).toHaveBeenCalledWith('org-1:manager', expect.anything());
        });
        // Delete success navigates back to /admin/roles → edit form closes.
        await waitFor(() => {
            expect(screen.queryByText('Edit Role')).not.toBeInTheDocument();
        });
    }, 10000);

    test('opens the create dialog directly on /admin/roles/add', async () => {
        renderPage(['/admin/roles/add']);

        expect(await screen.findByText('Create New Role')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Create'})).toBeInTheDocument();
    });

    test('opens a pre-filled edit dialog on /admin/roles/:roleId/edit', async () => {
        renderPage(['/admin/roles/org-1:manager/edit']);

        expect(await screen.findByText('Edit Role')).toBeInTheDocument();
        expect(screen.getByRole('textbox', {name: /role name/i})).toHaveValue('Manager');
    });

    test('closes the dialog when navigating back to the base route', async () => {
        renderPage(['/admin/roles/org-1:manager/edit']);

        fireEvent.click(await screen.findByRole('button', {name: 'Cancel'}));

        await waitFor(() => {
            expect(screen.queryByText('Edit Role')).not.toBeInTheDocument();
        });
        expect(screen.getByRole('button', {name: /add role/i})).toBeInTheDocument();
    });

    test('redirects to the base route when the roleId is unknown', async () => {
        renderPage(['/admin/roles/unknown-id/edit']);

        await waitFor(() => {
            expect(screen.queryByText('Edit Role')).not.toBeInTheDocument();
        });
        expect(screen.getByRole('button', {name: /add role/i})).toBeInTheDocument();
    });

    test('does not open the dialog while roles are still loading', async () => {
        mockUseRoles.mockReturnValue({data: undefined, isLoading: true, isError: false});

        renderPage(['/admin/roles/org-1:manager/edit']);

        // Loading gate renders only the header + spinner; no dialog anywhere.
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByTestId('role-form-dialog')).not.toBeInTheDocument();
    });
});