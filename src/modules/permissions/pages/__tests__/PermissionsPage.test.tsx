import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import {Provider} from 'react-redux';
import {MemoryRouter, Route, Routes} from 'react-router-dom';

import {store} from '@redux/store';
import {toShownError} from '@utils/errors/appError';
import {ThemeProvider} from '@utils/mui';
import PermissionsPage from '@/modules/permissions/pages/PermissionsPage';
import {CATALOG_TOTAL_ACTIONS} from '@/modules/permissions/constants/roleCatalog';
import {FirestoreServiceError} from '@/services/errors';
import {createPermissionGate} from '@/testing/permissionGate';
import type {AppUser, Permission, Role} from '@/types/firestore';

const {mockCreateMutate, mockUpdateMutate, mockDeleteMutate} = vi.hoisted(() => ({
    mockCreateMutate: vi.fn(),
    mockDeleteMutate: vi.fn(),
    mockUpdateMutate: vi.fn(),
}));

const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockUseRoles = vi.hoisted(() => vi.fn());
const mockUsePermissions = vi.hoisted(() => vi.fn());
const mockUseUsersByOrganization = vi.hoisted(() => vi.fn());
const mockUseRoleSeed = vi.hoisted(() => vi.fn());
const mockPermissionGate = vi.hoisted(() => vi.fn());

vi.mock('@redux/hooks', () => ({
    useAppSelector: (selector: unknown) => mockUseAppSelector(selector),
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectUser: (state: unknown) => state,
}));

vi.mock('@/hooks/roles.hooks', () => ({
    useRoles: (...args: unknown[]) => mockUseRoles(...args),
    useCreateRole: () => ({mutate: mockCreateMutate, isPending: false}),
    useUpdateRole: () => ({mutate: mockUpdateMutate, isPending: false}),
    useDeleteRole: () => ({mutate: mockDeleteMutate, isPending: false}),
}));

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissions: (...args: unknown[]) => mockUsePermissions(...args),
    usePermissionGate: () => mockPermissionGate(),
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUsersByOrganization: (...args: unknown[]) => mockUseUsersByOrganization(...args),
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
    description: 'Seats guests and manages tables',
    kind: 'hostess',
    permissions: {reservations: 7, events: 1},
    capabilities: {'dashboard.view': true},
    organizationId: 'org-1',
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

const permissions: Permission[] = [];

function makeUser(id: string, role: string, roleId?: string): AppUser {
    return {
        id,
        firstName: 'User',
        lastName: id,
        email: `${id}@test.com`,
        phoneNumber: null,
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
                        <Route path='admin/settings' element={<div>settings-target</div>} />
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

function roleNameInput() {
    return screen.getByRole('textbox', {name: /role name/i});
}

function saveButton() {
    return screen.getByRole('button', {name: 'Save'});
}

describe('PermissionsPage', () => {
    // MUI useMediaQuery drives the mobile bottom-nav branch. happy-dom's
    // matchMedia is stubbed per test — desktop by default, flipped true only
    // for the mobile navigation tests (same pattern as TablesPage.test).
    const originalMatchMedia = window.matchMedia;

    function setMatchMedia(matches: boolean): void {
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
            matches,
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })) as unknown as typeof window.matchMedia;
    }

    beforeEach(() => {
        vi.clearAllMocks();
        setMatchMedia(false);
        mockUpdateMutate.mockReset();
        mockUpdateMutate.mockImplementation((_args, options?: {onSuccess?: () => void}) => {
            options?.onSuccess?.();
        });
        mockUseAppSelector.mockReturnValue({uid: 'user-1'});
        mockUseRoleSeed.mockReturnValue({isSeeding: false, seedError: null, orgId: 'org-1'});
        mockPermissionGate.mockReturnValue(createPermissionGate());
        mockUseRoles.mockReturnValue({
            data: [managerRole, hostessRole],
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
        expect(screen.getByTestId('stat-defaultRoles')).toHaveTextContent('2');
        expect(screen.getByTestId('stat-customRoles')).toHaveTextContent('0');
        expect(screen.getByTestId('role-name-org-1:manager')).toHaveTextContent('Manager');
        expect(screen.getByTestId('role-name-org-1:hostess')).toHaveTextContent('Hostess');
    });

    test('renders the assigned user count on role cards', () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: [makeUser('user-1', 'hostess', 'org-1:hostess'), makeUser('user-2', 'manager', 'org-1:manager')],
            isLoading: false,
            isError: false,
        });

        renderPage();

        expect(screen.getByTestId('role-users-org-1:hostess')).toHaveTextContent('1 user');
        expect(screen.getByTestId('role-users-org-1:manager')).toHaveTextContent('1 user');
    });

    test('renders the mask-derived action counts against the catalog total', () => {
        // Manager: reservations=7 (3) + staff=1 (1) + 2 capabilities = 6.
        renderPage();

        expect(screen.getByTestId('role-actions-org-1:manager')).toHaveTextContent(`6 of ${CATALOG_TOTAL_ACTIONS} actions`);
    });

    test('shows only the header + spinner while roles load (no chrome)', () => {
        mockUseRoles.mockReturnValue({data: undefined, isLoading: true, isError: false});

        renderPage();

        expect(screen.getByText('Roles & Permissions')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByRole('tab')).not.toBeInTheDocument();
        expect(screen.queryByPlaceholderText('Search roles...')).not.toBeInTheDocument();

        // The loading header still exposes the back navigation affordance.
        fireEvent.click(screen.getByRole('button', {name: 'Go back'}));
        expect(screen.getByText('settings-target')).toBeInTheDocument();
    });

    test('shows an error message when the roles query fails', () => {
        mockUseRoles.mockReturnValue({data: undefined, isLoading: false, isError: true});

        renderPage();

        expect(screen.getByText('Unable to load the roles')).toBeInTheDocument();
        expect(screen.queryByTestId('role-name-org-1:manager')).not.toBeInTheDocument();
    });

    test('shows an empty state when the org has no roles yet', () => {
        mockUseRoles.mockReturnValue({data: [], isLoading: false, isError: false});

        renderPage();

        expect(screen.getByText('No roles yet')).toBeInTheDocument();
        expect(screen.getByText('Default roles are seeded automatically.')).toBeInTheDocument();
    });

    test('renders the seed error banner when role seeding fails', () => {
        mockUseRoleSeed.mockReturnValue({isSeeding: false, seedError: toShownError(new FirestoreServiceError('unavailable', 'x'), 'load-roles')});

        renderPage();

        expect(screen.getByText('Unable to load the roles')).toBeInTheDocument();
    });

    test('queries roles and users with the resolved orgId, not the auth uid', () => {
        // Redux auth user uid intentionally differs from the resolved org —
        // the page must scope queries by profile.organizationId ('org-1'),
        // never by the Firebase auth uid.
        mockUseAppSelector.mockReturnValue({uid: 'auth-uid-999'});
        mockUseRoleSeed.mockReturnValue({isSeeding: false, seedError: null, orgId: 'org-1'});

        renderPage();

        expect(mockUseRoles).toHaveBeenCalledWith('org-1');
        expect(mockUseRoles).not.toHaveBeenCalledWith('auth-uid-999');
        expect(mockUseUsersByOrganization).toHaveBeenCalledWith('org-1');
        expect(mockUseUsersByOrganization).not.toHaveBeenCalledWith('auth-uid-999');
    });

    test('disables the org-scoped queries while the resolved orgId is null', () => {
        // Preseed pending / logged out → useRoleSeed resolves orgId null →
        // both org queries must be disabled (enabled: !!orgId) and never
        // fall back to the auth uid.
        mockUseAppSelector.mockReturnValue({uid: 'auth-uid-999'});
        mockUseRoleSeed.mockReturnValue({isSeeding: false, seedError: null, orgId: null});

        renderPage();

        expect(mockUseRoles).toHaveBeenCalledWith(null);
        expect(mockUseRoles).not.toHaveBeenCalledWith('auth-uid-999');
        expect(mockUseUsersByOrganization).toHaveBeenCalledWith(null);
        expect(mockUseUsersByOrganization).not.toHaveBeenCalledWith('auth-uid-999');
    });

    describe('custom roles', () => {
        const customRole: Role = {...hostessRole, id: 'custom-1', name: 'Event Planner', kind: undefined};
        const addButton = () => screen.queryByRole('button', {name: 'Add Role'});

        beforeEach(() => {
            mockUseRoles.mockReturnValue({data: [managerRole, customRole], isLoading: false, isError: false});
        });

        test('the owner adds one, and the list is back afterwards', async () => {
            mockPermissionGate.mockReturnValue(createPermissionGate({isBypass: true}));
            mockCreateMutate.mockImplementation((_data, options: {onSuccess: () => void}) => options.onSuccess());
            renderPage();

            fireEvent.click(addButton()!);
            fireEvent.change(roleNameInput(), {target: {value: 'Bar Staff'}});
            fireEvent.click(within(screen.getByTestId('crud-action-reservations-read')).getByRole('checkbox', {hidden: true}));
            fireEvent.click(screen.getByRole('button', {name: 'Create'}));

            await waitFor(() => expect(mockCreateMutate).toHaveBeenCalledTimes(1));
            expect(mockCreateMutate.mock.calls[0][0]).toMatchObject({name: 'Bar Staff', organizationId: 'org-1', permissions: {reservations: 1, schedule: 0}});
            await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        });

        test('a manager adjusts one, but cannot add or delete it, also not through the address', async () => {
            mockPermissionGate.mockReturnValue(createPermissionGate({isBypass: false}));
            const page = renderPage(['/admin/roles/custom-1/edit']);

            expect(roleNameInput()).toHaveValue('Event Planner');
            expect(screen.queryByRole('button', {name: 'Delete'})).not.toBeInTheDocument();
            page.unmount();

            renderPage(['/admin/roles/add']);
            expect(addButton()).not.toBeInTheDocument();
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        });

        test('deleting a role asks first, then leads back to the list', async () => {
            mockDeleteMutate.mockImplementation((_role: unknown, options?: {onSuccess?: () => void}) => options?.onSuccess?.());
            mockPermissionGate.mockReturnValue(createPermissionGate({isBypass: true}));
            renderPage(['/admin/roles/custom-1/edit']);
            fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
            const question = await screen.findByRole('dialog', {name: 'Delete Role?'});

            expect(mockDeleteMutate).not.toHaveBeenCalled();
            fireEvent.click(within(question).getByRole('button', {name: /delete/i}));
            expect(mockDeleteMutate).toHaveBeenCalledExactlyOnceWith({roleId: 'custom-1', orgId: 'org-1'}, expect.anything());
            await waitFor(() => expect(screen.queryByRole('textbox', {name: /role name/i})).not.toBeInTheDocument());
        });

        test('the owner can delete a custom role, but not a default one', () => {
            mockPermissionGate.mockReturnValue(createPermissionGate({isBypass: true}));
            const page = renderPage(['/admin/roles/custom-1/edit']);
            expect(screen.getByRole('button', {name: 'Delete'})).toBeInTheDocument();
            page.unmount();

            renderPage(['/admin/roles/org-1:manager/edit']);
            expect(saveButton()).toBeInTheDocument();
            expect(screen.queryByRole('button', {name: 'Delete'})).not.toBeInTheDocument();
        });
    });

    test('asks again for everything it needs when the roles could not be loaded', () => {
        const [refetchRoles, refetchPermissions] = [vi.fn(), vi.fn()];

        mockUseRoles.mockReturnValue({data: undefined, isLoading: false, isError: true, refetch: refetchRoles});
        mockUsePermissions.mockReturnValue({data: undefined, isLoading: false, isError: true, refetch: refetchPermissions});
        renderPage();
        expect(screen.queryByRole('button', {name: 'Add Role'})).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /try again|retry/i}));
        expect(refetchRoles).toHaveBeenCalledOnce();
        expect(refetchPermissions).toHaveBeenCalledOnce();
    });

    test('degrades gracefully when the users query fails (counts read 0)', () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
        });

        renderPage();

        expect(screen.getByTestId('role-name-org-1:manager')).toBeInTheDocument();
        expect(screen.getByTestId('role-users-org-1:manager')).toHaveTextContent('0 users');
    });

    test('renders roles immediately while the users query is still loading', () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
        });

        renderPage();

        expect(screen.getByTestId('role-name-org-1:manager')).toBeInTheDocument();
    });

    test('compares the roles on the permissions tab and opens the chosen one for editing', () => {
        renderPage();

        fireEvent.click(screen.getByRole('tab', {name: /permissions/i}));

        expect(screen.getByTestId('perm-row-dashboard.view')).toBeInTheDocument();
        expect(screen.queryByTestId('role-name-org-1:manager')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Edit Hostess'}));
        expect(within(screen.getByRole('dialog')).getByDisplayValue('Hostess')).toBeInTheDocument();
    });

    test('filters role cards by search query', () => {
        renderPage();

        fireEvent.change(screen.getByPlaceholderText('Search roles...'), {target: {value: 'host'}});

        expect(screen.getByTestId('role-name-org-1:hostess')).toBeInTheDocument();
        expect(screen.queryByTestId('role-name-org-1:manager')).not.toBeInTheDocument();
    });

    test('shows a no-match message when the search finds nothing', () => {
        renderPage();

        fireEvent.change(screen.getByPlaceholderText('Search roles...'), {target: {value: 'zzz'}});

        expect(screen.getByText('No roles match your search.')).toBeInTheDocument();
    });

    test('opens the edit dialog when a role card is clicked', () => {
        renderPage();

        fireEvent.click(screen.getByTestId('role-card-org-1:manager'));

        expect(screen.getByText('Edit Role')).toBeInTheDocument();
        expect(roleNameInput()).toHaveValue('Manager');
    });

    test('opens a pre-filled edit dialog directly on the /edit route', () => {
        renderPage(['/admin/roles/org-1:manager/edit']);

        expect(screen.getByText('Edit Role')).toBeInTheDocument();
        expect(roleNameInput()).toHaveValue('Manager');
        expect(screen.getByTestId('permissions-counter')).toHaveTextContent('6 actions');
    });

    test('does not open a dialog while roles are still loading on the edit route', () => {
        mockUseRoles.mockReturnValue({data: undefined, isLoading: true, isError: false});

        renderPage(['/admin/roles/org-1:manager/edit']);

        expect(screen.queryByText('Edit Role')).not.toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('bounces back to the base route when the edit role id is unknown', () => {
        renderPage(['/admin/roles/nope/edit']);

        expect(screen.getByTestId('role-name-org-1:manager')).toBeInTheDocument();
        expect(screen.queryByText('Edit Role')).not.toBeInTheDocument();
    });

    test('closes the dialog via Cancel and returns to the role list', async () => {
        renderPage(['/admin/roles/org-1:manager/edit']);

        expect(screen.getByText('Edit Role')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

        await waitFor(() => {
            expect(screen.queryByText('Edit Role')).not.toBeInTheDocument();
        });
        expect(screen.getByTestId('role-name-org-1:manager')).toBeInTheDocument();
    });

    test('saves the edited role and returns to the role list', async () => {
        renderPage(['/admin/roles/org-1:manager/edit']);

        fireEvent.change(roleNameInput(), {target: {value: 'Manager v2'}});
        fireEvent.click(saveButton());

        await waitFor(() => {
            expect(mockUpdateMutate).toHaveBeenCalledTimes(1);
        });

        const {roleId, data} = mockUpdateMutate.mock.calls[0][0] as {
            roleId: string;
            data: {name: string; permissions: Record<string, number>; capabilities: Record<string, boolean>; updatedBy?: string};
        };

        expect(roleId).toBe('org-1:manager');
        expect(data.name).toBe('Manager v2');
        expect(data.permissions.reservations).toBe(7);
        expect(data.capabilities['dashboard.view']).toBe(true);
        expect(data.updatedBy).toBe('user-1');

        // onSuccess → navigateToBase → dialog closes and the list is back.
        await waitFor(() => {
            expect(screen.queryByText('Edit Role')).not.toBeInTheDocument();
        });
        expect(screen.getByTestId('role-name-org-1:manager')).toBeInTheDocument();
    });

    test('blocks a duplicate role name with the dialog error', async () => {
        renderPage(['/admin/roles/org-1:manager/edit']);

        fireEvent.change(roleNameInput(), {target: {value: 'Hostess'}});
        fireEvent.click(saveButton());

        expect(await screen.findByText('A role with this name already exists.')).toBeInTheDocument();
        expect(mockUpdateMutate).not.toHaveBeenCalled();
        // Dialog stays open for the user to fix the conflict.
        expect(roleNameInput()).toBeInTheDocument();
    });

    test('surfaces mutation failures through the dialog submit error', async () => {
        const failure = new FirestoreServiceError('firestore/not-found', 'Gone');
        mockUpdateMutate.mockImplementation((_args, options?: {onError?: (error: unknown) => void}) => {
            options?.onError?.(failure);
        });
        renderPage(['/admin/roles/org-1:manager/edit']);

        fireEvent.change(roleNameInput(), {target: {value: 'Manager v2'}});
        fireEvent.click(saveButton());

        expect(await screen.findByText(/This entry no longer exists/)).toBeInTheDocument();
    });

    test('header back button invokes navigation from the roles page', () => {
        renderPage();

        fireEvent.click(screen.getByRole('button', {name: 'Go back'}));

        expect(screen.getByText('settings-target')).toBeInTheDocument();
    });

    afterEach(() => {
        window.matchMedia = originalMatchMedia;
    });
});
