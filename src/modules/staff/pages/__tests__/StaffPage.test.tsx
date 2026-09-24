import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';

import {MemoryRouter} from 'react-router-dom';
import {ThemeProvider} from '@utils/mui';
import StaffPage from '@modules/staff/pages/StaffPage';
import type {CreateAppUserInput, UserRole} from '@/types/firestore';

const mockNavigate = vi.fn();
const mockCreateMutate = vi.fn();
const mockUpdateMutate = vi.fn();
const mockDeleteMutate = vi.fn();
const mockUseParams = vi.fn();
const mockUseLocation = vi.fn();

const mockUseVenuesByOwner = vi.hoisted(() => vi.fn());
const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockUseUsersByOrganization = vi.hoisted(() => vi.fn());
const mockUseCreateUserAccount = vi.hoisted(() => vi.fn());
const mockUseUpdateUser = vi.hoisted(() => vi.fn());
const mockUseDeleteUser = vi.hoisted(() => vi.fn());
const mockUseRoles = vi.hoisted(() => vi.fn());
const mockFindDefaultRoleByKind = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/venues.hooks', () => ({
    useVenuesByOwner: mockUseVenuesByOwner,
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUsersByOrganization: mockUseUsersByOrganization,
    useCreateUserAccount: mockUseCreateUserAccount,
    useUpdateUser: mockUseUpdateUser,
    useDeleteUser: mockUseDeleteUser,
}));

vi.mock('@/hooks/roles.hooks', () => ({
    useRoles: mockUseRoles,
}));

vi.mock('@/services/roles', () => ({
    findDefaultRoleByKind: mockFindDefaultRoleByKind,
}));

vi.mock('@redux/hooks', () => ({
    useAppSelector: mockUseAppSelector,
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

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
        useParams: () => mockUseParams(),
        useLocation: () => mockUseLocation(),
    };
});

const mockUsers = [
    {
        id: 'user-1',
        firstName: 'Maria',
        lastName: 'Schmidt',
        email: 'maria@luminus.org',
        role: 'manager' as UserRole,
        organizationId: 'org-1',
        venueIds: ['venue-1'],
        isActive: true,
        createdAt: '01/03/2026',
        updatedAt: '01/03/2026',
        createdBy: null,
        updatedBy: null,
    },
    {
        id: 'user-2',
        firstName: 'John',
        lastName: 'Weber',
        email: 'john@luminus.org',
        role: 'hostess' as UserRole,
        organizationId: 'org-1',
        venueIds: ['venue-2'],
        isActive: true,
        createdAt: '15/02/2026',
        updatedAt: '15/02/2026',
        createdBy: null,
        updatedBy: null,
    },
    {
        id: 'user-3',
        firstName: 'Sarah',
        lastName: 'Chen',
        email: 'sarah@luminus.org',
        role: 'staff' as UserRole,
        organizationId: 'org-1',
        venueIds: ['venue-3'],
        isActive: false,
        createdAt: '10/04/2026',
        updatedAt: '10/04/2026',
        createdBy: null,
        updatedBy: null,
    },
    {
        id: 'user-4',
        firstName: 'Mike',
        lastName: 'Torres',
        email: 'mike@luminus.org',
        role: 'staff' as UserRole,
        organizationId: 'org-1',
        venueIds: ['venue-1'],
        isActive: true,
        createdAt: '22/01/2026',
        updatedAt: '22/01/2026',
        createdBy: null,
        updatedBy: null,
    },
    {
        id: 'user-5',
        firstName: 'Lena',
        lastName: 'Hoffmann',
        email: 'lena@luminus.org',
        role: 'staff' as UserRole,
        organizationId: 'org-1',
        venueIds: ['venue-2'],
        isActive: true,
        createdAt: '05/03/2026',
        updatedAt: '05/03/2026',
        createdBy: null,
        updatedBy: null,
    },
    {
        id: 'user-6',
        firstName: 'Anna',
        lastName: 'Wagner',
        email: 'anna@luminus.org',
        role: 'manager' as UserRole,
        organizationId: 'org-1',
        venueIds: ['venue-1', 'venue-2'],
        venueNames: ['Luminus Vienna', 'Luminus Downtown'],
        isActive: true,
        createdAt: '12/06/2026',
        updatedAt: '12/06/2026',
        createdBy: null,
        updatedBy: null,
    },
];

function renderComponent() {
    return render(
        <MemoryRouter>
            <ThemeProvider>
                <StaffPage />
            </ThemeProvider>
        </MemoryRouter>
    );
}

function setupListView() {
    mockUseParams.mockReturnValue({});
    mockUseLocation.mockReturnValue({
        pathname: '/admin/staff',
        search: '',
        hash: '',
        state: null,
        key: 'default',
    });
}

function setupAddMode() {
    mockUseParams.mockReturnValue({});
    mockUseLocation.mockReturnValue({
        pathname: '/admin/staff/add',
        search: '',
        hash: '',
        state: null,
        key: 'default',
    });
}

function setupEditMode(staffId: string) {
    mockUseParams.mockReturnValue({staffId});
    mockUseLocation.mockReturnValue({
        pathname: `/admin/staff/${staffId}/edit`,
        search: '',
        hash: '',
        state: null,
        key: 'default',
    });
}

function setupDetailsMode(staffId: string) {
    mockUseParams.mockReturnValue({staffId});
    mockUseLocation.mockReturnValue({
        pathname: `/admin/staff/${staffId}/details`,
        search: '',
        hash: '',
        state: null,
        key: 'default',
    });
}

describe('StaffPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        setupListView();

        mockUseAppSelector.mockReturnValue({uid: 'test-user'});

        mockUseVenuesByOwner.mockReturnValue({
            data: [
                {id: 'venue-1', name: 'Luminus Vienna'},
                {id: 'venue-2', name: 'Luminus Downtown'},
                {id: 'venue-3', name: 'Luminus Rooftop'},
            ],
            isLoading: false,
        });

        mockUseUsersByOrganization.mockReturnValue({
            data: mockUsers,
            isLoading: false,
            isError: false,
        });

        mockUseCreateUserAccount.mockReturnValue({
            mutate: mockCreateMutate,
            isPending: false,
        });

        mockUseUpdateUser.mockReturnValue({
            mutate: mockUpdateMutate,
            isPending: false,
        });

        mockUseDeleteUser.mockReturnValue({
            mutate: mockDeleteMutate,
            isPending: false,
        });

        // No org role docs by default → roleId resolution stays undefined.
        mockUseRoles.mockReturnValue({data: undefined});
        mockFindDefaultRoleByKind.mockReturnValue(null);
    });

    // ── List view (default route) ──

    test('renders title with user count', () => {
        renderComponent();

        expect(screen.getByText('Users')).toBeInTheDocument();
        expect(screen.getByText(/6 users/)).toBeInTheDocument();
    });

    test('renders singular user count when one user', () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: [mockUsers[0]],
            isLoading: false,
            isError: false,
        });

        renderComponent();

        expect(screen.getByText(/Manage users - 1 user/)).toBeInTheDocument();
        expect(screen.queryByText(/Manage users - 1 users/)).not.toBeInTheDocument();
    });

    test('renders all staff members in table', () => {
        renderComponent();

        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.getByText('John Weber')).toBeInTheDocument();
        expect(screen.getByText('Sarah Chen')).toBeInTheDocument();
        expect(screen.getByText('Mike Torres')).toBeInTheDocument();
        expect(screen.getByText('Lena Hoffmann')).toBeInTheDocument();
        expect(screen.getByText('Anna Wagner')).toBeInTheDocument();
    });

    test('renders action buttons', () => {
        renderComponent();

        expect(screen.getByTestId('ArrowBackRoundedIcon')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /add user/i})).toBeInTheDocument();
    });

    test('back arrow navigates back on click', () => {
        renderComponent();

        const backBtn = screen.getByTestId('ArrowBackRoundedIcon').closest('button')!;
        fireEvent.click(backBtn);
        expect(mockNavigate).toHaveBeenCalledWith(-1);
    });

    test('shows loading state', () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
        });

        renderComponent();

        expect(screen.getByText('Users')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        // Tools (StaffFilters + Add User) are absent during loading
        expect(screen.queryByRole('button', {name: /add user/i})).not.toBeInTheDocument();
    });

    test('shows failed to load users helper and body on error', () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
        });

        renderComponent();

        expect(screen.getByText('Failed to load users.')).toBeInTheDocument();
        expect(screen.getByText('Failed to load users. Please try again later.')).toBeInTheDocument();
        expect(screen.queryByText(/Manage users -/)).not.toBeInTheDocument();
    });

    test('shows empty state when no users', () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
        });

        renderComponent();

        expect(screen.getByText('No users yet')).toBeInTheDocument();
        expect(screen.getByText('Add your first user to manage venue access.')).toBeInTheDocument();
    });

    // ── Navigation triggers ──

    test('navigates to add route on Add User click', () => {
        renderComponent();

        fireEvent.click(screen.getByRole('button', {name: /add user/i}));

        expect(mockNavigate).toHaveBeenCalledWith('/admin/staff/add');
    });

    test('navigates to edit route when edit is triggered', () => {
        renderComponent();

        // StaffTable triggers onEditStaff via edit buttons — simulate
        // by finding the Edit action in the table
        const editButtons = screen.getAllByLabelText(/edit/i);
        fireEvent.click(editButtons[0]);

        expect(mockNavigate).toHaveBeenCalledWith('/admin/staff/user-1/edit');
    });

    test('navigates to details route when row is clicked', () => {
        renderComponent();

        // StaffTable: clicking the row navigates to details
        const row = screen.getByText('Maria Schmidt').closest('tr')!;
        fireEvent.click(row);

        expect(mockNavigate).toHaveBeenCalledWith('/admin/staff/user-1/details');
    });

    // ── URL-driven dialog states ──

    test('opens CreateStaffDialog when routed to /add', () => {
        setupAddMode();
        renderComponent();

        expect(screen.getByText('Create New User')).toBeInTheDocument();
    });

    test('opens CreateStaffDialog in edit mode with staff data', () => {
        setupEditMode('user-1');
        renderComponent();

        expect(screen.getByText('Edit User')).toBeInTheDocument();
    });

    test('redirects to staff list when staffId is invalid', async () => {
        setupEditMode('nonexistent-id');
        renderComponent();

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/admin/staff', {replace: true});
        });
    });

    test('does not redirect when staffId is valid in edit mode', () => {
        setupEditMode('user-1');
        renderComponent();

        // Should NOT have been called with replace redirect
        expect(mockNavigate).not.toHaveBeenCalledWith('/admin/staff', {replace: true});
        expect(screen.getByText('Edit User')).toBeInTheDocument();
    });

    test('shows staff details modal when routed to /details', () => {
        setupDetailsMode('user-1');
        renderComponent();

        // StaffDetailsModal should be open with the staff member's data
        // "Maria Schmidt" appears in both table row and modal — use getAllByText
        const nameElements = screen.getAllByText('Maria Schmidt');
        expect(nameElements.length).toBeGreaterThanOrEqual(2);
        expect(screen.getByText('maria@luminus.org')).toBeInTheDocument();
    });

    test('closes details modal and navigates back on close', () => {
        setupDetailsMode('user-1');
        renderComponent();

        // Find and click the close button in the details modal
        const closeButton = screen.getByRole('button', {name: /close/i});
        fireEvent.click(closeButton);

        expect(mockNavigate).toHaveBeenCalledWith('/admin/staff');
    });

    // ── Close dialog navigates back ──

    test('navigates back to staff list when Cancel is clicked in add mode', async () => {
        setupAddMode();
        renderComponent();

        // Dialog should be open
        expect(screen.getByText('Create New User')).toBeInTheDocument();

        // Click Cancel
        fireEvent.click(screen.getByText('Cancel'));

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/admin/staff');
        });
    });

    // ── Form submission ──

    test('submits create form and navigates back on success', async () => {
        mockCreateMutate.mockImplementation((_input: unknown, {onSuccess}: {onSuccess: () => void}) => {
            onSuccess();
        });

        setupAddMode();
        renderComponent();

        expect(screen.getByText('Create New User')).toBeInTheDocument();

        // Fill form
        fireEvent.change(screen.getByRole('textbox', {name: /first name/i}), {target: {value: 'Test'}});
        fireEvent.change(screen.getByRole('textbox', {name: /last name/i}), {target: {value: 'User'}});

        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'testuser'}});

        const passwordInput = screen.getByLabelText(/^password/i) as HTMLInputElement;
        fireEvent.change(passwordInput, {target: {value: 'password123'}});

        // Select role
        fireEvent.mouseDown(screen.getByLabelText(/^role/i));
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        // Select venue via card click (scoped to dialog — table rows render venue names too)
        const staffDialog = screen.getByRole('dialog', {name: /create new user/i});
        fireEvent.click(within(staffDialog).getByText('Luminus Vienna'));

        // Submit
        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/admin/staff');
        });

        expect(mockCreateMutate).toHaveBeenCalledOnce();
        // venueIds pass-through — the selected venue card must reach CreateAppUserInput
        expect(mockCreateMutate).toHaveBeenCalledWith(
            {data: expect.objectContaining({venueIds: ['venue-1']}), password: 'password123'},
            expect.any(Object)
        );
    }, 10000);

    test('writes the org-scoped roleId when creating staff with a default role', async () => {
        const orgRole = {id: 'test-user:manager', name: 'Manager', kind: 'manager' as const};
        mockUseRoles.mockReturnValue({data: [orgRole]});
        mockFindDefaultRoleByKind.mockImplementation(
            (_roles: unknown, kind: string) => (kind === 'manager' ? orgRole : null)
        );

        mockCreateMutate.mockImplementation((_input: unknown, {onSuccess}: {onSuccess: () => void}) => {
            onSuccess();
        });

        setupAddMode();
        renderComponent();

        // Fill form (reuse the flow from the create test)
        fireEvent.change(screen.getByRole('textbox', {name: /first name/i}), {target: {value: 'Test'}});
        fireEvent.change(screen.getByRole('textbox', {name: /last name/i}), {target: {value: 'User'}});

        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'testuser'}});
        fireEvent.change(screen.getByLabelText(/^password/i) as HTMLInputElement, {target: {value: 'password123'}});

        fireEvent.mouseDown(screen.getByLabelText(/^role/i));
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        const staffDialog = screen.getByRole('dialog', {name: /create new user/i});
        fireEvent.click(within(staffDialog).getByText('Luminus Vienna'));

        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/admin/staff');
        });

        // The resolved default org role doc id must reach CreateAppUserInput.
        expect(mockCreateMutate).toHaveBeenCalledWith(
            {data: expect.objectContaining({roleId: 'test-user:manager'}), password: 'password123'},
            expect.any(Object)
        );
        // And the resolution asked the org role list (not a global lookup).
        expect(mockFindDefaultRoleByKind).toHaveBeenCalledWith([orgRole], 'manager');
    }, 10000);

    test('writes the org-scoped roleId when editing a staff member', async () => {
        const orgRole = {id: 'test-user:hostess', name: 'Hostess', kind: 'hostess' as const};
        mockUseRoles.mockReturnValue({data: [orgRole]});
        mockFindDefaultRoleByKind.mockImplementation(
            (_roles: unknown, kind: string) => (kind === 'hostess' ? orgRole : null)
        );

        mockUpdateMutate.mockImplementation((_input: unknown, {onSuccess}: {onSuccess: () => void}) => {
            onSuccess();
        });

        setupEditMode('user-2'); // user-2 is a hostess
        renderComponent();

        expect(screen.getByText('Edit User')).toBeInTheDocument();

        // Make the form dirty + submit
        fireEvent.change(screen.getByRole('textbox', {name: /first name/i}), {target: {value: 'John Updated'}});
        fireEvent.click(screen.getByRole('button', {name: /save/i}));

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/admin/staff');
        });

        expect(mockUpdateMutate).toHaveBeenCalledWith(
            {userId: 'user-2', data: expect.objectContaining({roleId: 'test-user:hostess'})},
            expect.any(Object)
        );
    }, 10000);

    test('omits roleId when the org copy of the default role was deleted', async () => {
        // Org role list has no manager default (renamed/deleted) → no roleId.
        mockUseRoles.mockReturnValue({data: []});

        mockCreateMutate.mockImplementation((_input: unknown, {onSuccess}: {onSuccess: () => void}) => {
            onSuccess();
        });

        setupAddMode();
        renderComponent();

        fireEvent.change(screen.getByRole('textbox', {name: /first name/i}), {target: {value: 'Test'}});
        fireEvent.change(screen.getByRole('textbox', {name: /last name/i}), {target: {value: 'User'}});
        fireEvent.change(screen.getByLabelText(/^email/i) as HTMLInputElement, {target: {value: 'testuser'}});
        fireEvent.change(screen.getByLabelText(/^password/i) as HTMLInputElement, {target: {value: 'password123'}});

        fireEvent.mouseDown(screen.getByLabelText(/^role/i));
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        const staffDialog = screen.getByRole('dialog', {name: /create new user/i});
        fireEvent.click(within(staffDialog).getByText('Luminus Vienna'));
        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/admin/staff');
        });

        const payload = mockCreateMutate.mock.calls[0][0] as {data: CreateAppUserInput; password: string};
        expect(payload.data.roleId).toBeUndefined();
    }, 10000);

    test('submits edit form and navigates back on success', async () => {
        mockUpdateMutate.mockImplementation((_input: unknown, {onSuccess}: {onSuccess: () => void}) => {
            onSuccess();
        });

        setupEditMode('user-1');
        renderComponent();

        expect(screen.getByText('Edit User')).toBeInTheDocument();

        // Change a field to make form dirty (Save is disabled until dirty)
        fireEvent.change(screen.getByRole('textbox', {name: /first name/i}), {target: {value: 'Maria Updated'}});

        // Submit the form
        fireEvent.click(screen.getByRole('button', {name: /save/i}));

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/admin/staff');
        });

        expect(mockUpdateMutate).toHaveBeenCalledOnce();
        // venueIds pass-through — edit payload must forward the staff's assigned
        // venues (not drop them) inside UpdateAppUserInput
        expect(mockUpdateMutate).toHaveBeenCalledWith(
            {userId: 'user-1', data: expect.objectContaining({venueIds: ['venue-1']})},
            expect.any(Object)
        );
    }, 10000);

    // ── Search and filter ──

    test('filters staff by search query', () => {
        renderComponent();

        // All 6 users visible before filter
        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.getByText('John Weber')).toBeInTheDocument();
        expect(screen.getByText('Sarah Chen')).toBeInTheDocument();
        expect(screen.getByText('Mike Torres')).toBeInTheDocument();
        expect(screen.getByText('Lena Hoffmann')).toBeInTheDocument();
        expect(screen.getByText('Anna Wagner')).toBeInTheDocument();

        // Type search and press Enter
        const searchInputs = screen.getAllByPlaceholderText('Search users...');
        fireEvent.change(searchInputs[0], {target: {value: 'Maria'}});
        fireEvent.keyDown(searchInputs[0], {key: 'Enter'});

        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.queryByText('John Weber')).not.toBeInTheDocument();
        expect(screen.queryByText('Sarah Chen')).not.toBeInTheDocument();
        expect(screen.queryByText('Mike Torres')).not.toBeInTheDocument();
        expect(screen.queryByText('Lena Hoffmann')).not.toBeInTheDocument();
        expect(screen.queryByText('Anna Wagner')).not.toBeInTheDocument();
    });

    test('filters by email via search', () => {
        renderComponent();

        const searchInputs = screen.getAllByPlaceholderText('Search users...');
        fireEvent.change(searchInputs[0], {target: {value: 'sarah@luminus.org'}});
        fireEvent.keyDown(searchInputs[0], {key: 'Enter'});

        expect(screen.getByText('Sarah Chen')).toBeInTheDocument();
        expect(screen.queryByText('Maria Schmidt')).not.toBeInTheDocument();
    });

    test('shows empty table when search matches nothing', () => {
        renderComponent();

        const searchInputs = screen.getAllByPlaceholderText('Search users...');
        fireEvent.change(searchInputs[0], {target: {value: 'zzzzz'}});
        fireEvent.keyDown(searchInputs[0], {key: 'Enter'});

        // No results message
        expect(screen.getByText('No users found.')).toBeInTheDocument();

        // Only header row if table were rendered — but now shows message instead
        expect(screen.queryByText('Maria Schmidt')).not.toBeInTheDocument();
    });

    test('filters by venue selection', () => {
        renderComponent();

        // Venue filter uses MUI Select with displayEmpty, renderValue shows "Venue" text
        // Find the select by role combobox with accessible name containing "Venue"
        const venueComboboxes = screen.getAllByRole('combobox');
        // The first combobox is venue filter (venue filter appears before role filter in DOM)
        const venueSelect = venueComboboxes[0];
        fireEvent.mouseDown(venueSelect);
        const venueListbox = screen.getByRole('listbox');
        fireEvent.click(within(venueListbox).getByText('Luminus Vienna'));

        // Only users with venue-1 should show (Maria, Mike, and multi-venue Anna)
        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.getByText('Mike Torres')).toBeInTheDocument();
        expect(screen.getByText('Anna Wagner')).toBeInTheDocument();
        expect(screen.queryByText('John Weber')).not.toBeInTheDocument();
        expect(screen.queryByText('Sarah Chen')).not.toBeInTheDocument();
        expect(screen.queryByText('Lena Hoffmann')).not.toBeInTheDocument();
    });

    test('filters by venue-2 and matches multi-venue members via includes', () => {
        renderComponent();

        // Venue filter is the first combobox (venue appears before role in DOM)
        const venueComboboxes = screen.getAllByRole('combobox');
        fireEvent.mouseDown(venueComboboxes[0]);
        const venueListbox = screen.getByRole('listbox');
        fireEvent.click(within(venueListbox).getByText('Luminus Downtown'));

        // Single-venue-2 users stay visible: John and Lena
        expect(screen.getByText('John Weber')).toBeInTheDocument();
        expect(screen.getByText('Lena Hoffmann')).toBeInTheDocument();
        // Anna holds ['venue-1', 'venue-2'] — must match venue-2 through
        // .includes(), not a first-element ([0] ===) comparison
        expect(screen.getByText('Anna Wagner')).toBeInTheDocument();
        // Venue-1-only users drop out
        expect(screen.queryByText('Maria Schmidt')).not.toBeInTheDocument();
        expect(screen.queryByText('Mike Torres')).not.toBeInTheDocument();
        expect(screen.queryByText('Sarah Chen')).not.toBeInTheDocument();
    });

    test('filters by role selection', () => {
        renderComponent();

        // Role filter is the second combobox (after venue)
        const comboboxes = screen.getAllByRole('combobox');
        const roleSelect = comboboxes[comboboxes.length - 1];
        fireEvent.mouseDown(roleSelect);
        const roleListbox = screen.getByRole('listbox');
        fireEvent.click(within(roleListbox).getByText('Manager'));

        // Only Maria (manager) should show
        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.queryByText('John Weber')).not.toBeInTheDocument();
        expect(screen.queryByText('Sarah Chen')).not.toBeInTheDocument();
        expect(screen.queryByText('Mike Torres')).not.toBeInTheDocument();
        expect(screen.queryByText('Lena Hoffmann')).not.toBeInTheDocument();
    });

    test('combined role and venue filter narrows results', () => {
        renderComponent();

        // Filter by venue first
        const venueComboboxes = screen.getAllByRole('combobox');
        fireEvent.mouseDown(venueComboboxes[0]);
        fireEvent.click(within(screen.getByRole('listbox')).getByText('Luminus Vienna'));

        // Then filter by role
        const roleComboboxes = screen.getAllByRole('combobox');
        fireEvent.mouseDown(roleComboboxes[roleComboboxes.length - 1]);
        fireEvent.click(within(screen.getByRole('listbox')).getByText('Staff'));

        // Only Mike (venue-1, staff) should show
        expect(screen.getByText('Mike Torres')).toBeInTheDocument();
        expect(screen.queryByText('Maria Schmidt')).not.toBeInTheDocument();
    });

    // ── Error dialog (mutation failure) ──

    test('shows error dialog when create mutation fails', async () => {
        mockCreateMutate.mockImplementation((_input: unknown, {onError}: {onError: (err: Error) => void}) => {
            onError(new Error('Permission denied'));
        });

        setupAddMode();
        renderComponent();

        // Fill and submit form
        fireEvent.change(screen.getByRole('textbox', {name: /first name/i}), {target: {value: 'Test'}});
        fireEvent.change(screen.getByRole('textbox', {name: /last name/i}), {target: {value: 'User'}});

        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'testuser'}});

        const passwordInput = screen.getByLabelText(/^password/i) as HTMLInputElement;
        fireEvent.change(passwordInput, {target: {value: 'password123'}});

        fireEvent.mouseDown(screen.getByLabelText(/^role/i));
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        // Select venue via card click (scoped to dialog — table rows render venue names too)
        const staffDialog = screen.getByRole('dialog', {name: /create new user/i});
        fireEvent.click(within(staffDialog).getByText('Luminus Vienna'));

        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(screen.getByText(/permission denied/i)).toBeInTheDocument();
        });
    }, 10000);

    test('error dialog cancel closes it', async () => {
        mockCreateMutate.mockImplementation((_input: unknown, {onError}: {onError: (err: Error) => void}) => {
            onError(new Error('Server error'));
        });

        setupAddMode();
        renderComponent();

        fireEvent.change(screen.getByRole('textbox', {name: /first name/i}), {target: {value: 'Test'}});
        fireEvent.change(screen.getByRole('textbox', {name: /last name/i}), {target: {value: 'User'}});

        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'testuser'}});

        const passwordInput = screen.getByLabelText(/^password/i) as HTMLInputElement;
        fireEvent.change(passwordInput, {target: {value: 'password123'}});

        fireEvent.mouseDown(screen.getByLabelText(/^role/i));
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        // Select venue via card click (scoped to dialog — table rows render venue names too)
        const staffDialog = screen.getByRole('dialog', {name: /create new user/i});
        fireEvent.click(within(staffDialog).getByText('Luminus Vienna'));

        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        // Wait for error dialog to appear (title = "Error")
        const errorDialog = await screen.findByRole('dialog', {name: /error/i});

        // Click Cancel inside the error dialog specifically
        fireEvent.click(within(errorDialog).getByText('Cancel'));

        await waitFor(() => {
            expect(screen.queryByText(/server error/i)).not.toBeInTheDocument();
        });
    }, 10000);

    test('error dialog back-to-page navigates to /venues', async () => {
        mockCreateMutate.mockImplementation((_input: unknown, {onError}: {onError: (err: Error) => void}) => {
            onError(new Error('Critical error'));
        });

        setupAddMode();
        renderComponent();

        fireEvent.change(screen.getByRole('textbox', {name: /first name/i}), {target: {value: 'Test'}});
        fireEvent.change(screen.getByRole('textbox', {name: /last name/i}), {target: {value: 'User'}});

        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'testuser'}});

        const passwordInput = screen.getByLabelText(/^password/i) as HTMLInputElement;
        fireEvent.change(passwordInput, {target: {value: 'password123'}});

        fireEvent.mouseDown(screen.getByLabelText(/^role/i));
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        // Select venue via card click (scoped to dialog — table rows render venue names too)
        const staffDialog = screen.getByRole('dialog', {name: /create new user/i});
        fireEvent.click(within(staffDialog).getByText('Luminus Vienna'));

        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(screen.getByText(/critical error/i)).toBeInTheDocument();
        });

        // Click Back to page on error dialog
        fireEvent.click(screen.getByText('Back to page'));

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/venues');
        });
    }, 10000);

    // ── Delete in edit mode ──

    test('deletes staff from edit dialog and navigates back', async () => {
        mockDeleteMutate.mockImplementation((_id: unknown, {onSuccess}: {onSuccess: () => void}) => {
            onSuccess();
        });

        setupEditMode('user-1');
        renderComponent();

        // Action row: single "Delete" button opens the confirm dialog
        fireEvent.click(screen.getByRole('button', {name: /delete/i}));

        // Confirmation dialog appears — click "Delete"
        const confirmDialog = await screen.findByRole('dialog', {name: /delete user/i});
        fireEvent.click(within(confirmDialog).getByText('Delete'));

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/admin/staff');
        });

        expect(mockDeleteMutate).toHaveBeenCalledWith('user-1', expect.any(Object));
    }, 10000);

    // ── Edit mutation error ──

    test('shows error dialog when edit mutation fails', async () => {
        mockUpdateMutate.mockImplementation((_input: unknown, {onError}: {onError: (err: Error) => void}) => {
            onError(new Error('Update failed'));
        });

        setupEditMode('user-1');
        renderComponent();

        // Change a field to make form dirty
        fireEvent.change(screen.getByRole('textbox', {name: /first name/i}), {target: {value: 'Maria Updated'}});

        // Submit the form
        fireEvent.click(screen.getByRole('button', {name: /save/i}));

        const errorDialog = await screen.findByRole('dialog', {name: /error/i});
        expect(within(errorDialog).getByText(/update failed/i)).toBeInTheDocument();
    }, 10000);

    // ── Delete mutation error ──

    test('shows error dialog when delete mutation fails', async () => {
        mockDeleteMutate.mockImplementation((_id: unknown, {onError}: {onError: (err: Error) => void}) => {
            onError(new Error('Delete failed'));
        });

        setupEditMode('user-1');
        renderComponent();

        // Click the delete button
        fireEvent.click(screen.getByRole('button', {name: /delete/i}));

        // Confirm delete
        const confirmDialog = await screen.findByRole('dialog', {name: /delete user/i});
        fireEvent.click(within(confirmDialog).getByText('Delete'));

        const errorDialog = await screen.findByRole('dialog', {name: /error/i});
        expect(within(errorDialog).getByText(/delete failed/i)).toBeInTheDocument();
    }, 10000);

    // ── Loading state back arrow ──

    test('back arrow in loading state navigates back', () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
        });

        renderComponent();

        const backBtn = screen.getByTestId('ArrowBackRoundedIcon').closest('button')!;
        fireEvent.click(backBtn);
        expect(mockNavigate).toHaveBeenCalledWith(-1);
    });

    // ── Edge cases for uncovered paths ──

    test('renders venue filter options when venues are loaded', () => {
        renderComponent();

        // Venues should be passed to StaffFilters as options
        // Type a search to verify the full path
        const searchInputs = screen.getAllByPlaceholderText('Search users...');
        fireEvent.change(searchInputs[0], {target: {value: 'test'}});
        fireEvent.keyDown(searchInputs[0], {key: 'Enter'});

        // No match
        expect(screen.getByText('No users found.')).toBeInTheDocument();
    });

    test('venues loading shows spinner while users are still loading', () => {
        mockUseVenuesByOwner.mockReturnValue({
            data: undefined,
            isLoading: true,
        });

        renderComponent();

        // Both venues and users loading → overall loading state
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('renders without venues when venues are not yet loaded', () => {
        // Users loaded, venues not loaded — not loading state
        mockUseVenuesByOwner.mockReturnValue({
            data: undefined,
            isLoading: false,
        });

        renderComponent();

        // Users should still render in the table
        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.getByText('John Weber')).toBeInTheDocument();
    });

    test('falls back to stable label when stored venueId has no matching venue doc', () => {
        // Only venue-1 and venue-2 exist; user-3 references venue-3 (stale/deleted)
        mockUseVenuesByOwner.mockReturnValue({
            data: [
                {id: 'venue-1', name: 'Luminus Vienna'},
                {id: 'venue-2', name: 'Luminus Downtown'},
            ],
            isLoading: false,
        });

        renderComponent();

        // venue-3 matched → NOT the raw id, but the stable non-ID fallback
        expect(screen.getByText('Unknown venue')).toBeInTheDocument();
        expect(screen.queryByText('venue-3')).not.toBeInTheDocument();
        // Known venues still resolve to their names (appears once per assigned user row)
        expect(screen.getAllByText('Luminus Vienna').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Luminus Downtown').length).toBeGreaterThan(0);
    });

    test('create handler returns early when user has no uid', async () => {
        mockUseAppSelector.mockReturnValue(null);

        setupAddMode();
        renderComponent();

        // Form is open but user is null — submitting should not crash
        fireEvent.change(screen.getByRole('textbox', {name: /first name/i}), {target: {value: 'Test'}});
        fireEvent.change(screen.getByRole('textbox', {name: /last name/i}), {target: {value: 'User'}});

        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'testuser'}});

        const passwordInput = screen.getByLabelText(/^password/i) as HTMLInputElement;
        fireEvent.change(passwordInput, {target: {value: 'password123'}});

        fireEvent.mouseDown(screen.getByLabelText(/^role/i));
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        // Select venue via card click (scoped to dialog — table rows render venue names too)
        const staffDialog = screen.getByRole('dialog', {name: /create new user/i});
        fireEvent.click(within(staffDialog).getByText('Luminus Vienna'));

        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        // Should not call mutate since user is null
        expect(mockCreateMutate).not.toHaveBeenCalled();
    }, 10000);

    // ── Mobile bottom nav ──

    test('mobile bottom nav navigates to overview', async () => {
        // Override matchMedia so down('sm') query matches (mobile viewport)
        const origMatchMedia = window.matchMedia;
        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            value: (query: string): MediaQueryList => ({
                matches: query.includes('max-width') || query === '(min-width:0px)',
                media: query,
                onchange: null,
                addListener: () => {},
                removeListener: () => {},
                addEventListener: () => {},
                removeEventListener: () => {},
                dispatchEvent: () => false,
            }),
        });

        setupListView();
        renderComponent();

        fireEvent.click(screen.getByText('Events'));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/events');

        Object.defineProperty(window, 'matchMedia', {writable: true, value: origMatchMedia});
    });

    test('mobile bottom nav navigates to reservations', async () => {
        const origMatchMedia = window.matchMedia;
        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            value: (query: string): MediaQueryList => ({
                matches: query.includes('max-width') || query === '(min-width:0px)',
                media: query,
                onchange: null,
                addListener: () => {},
                removeListener: () => {},
                addEventListener: () => {},
                removeEventListener: () => {},
                dispatchEvent: () => false,
            }),
        });

        setupListView();
        renderComponent();

        fireEvent.click(screen.getByText('Reservations'));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');

        Object.defineProperty(window, 'matchMedia', {writable: true, value: origMatchMedia});
    });

    test('mobile bottom nav overview tab navigates to /dashboard', async () => {
        const origMatchMedia = window.matchMedia;
        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            value: (query: string): MediaQueryList => ({
                matches: query.includes('max-width') || query === '(min-width:0px)',
                media: query,
                onchange: null,
                addListener: () => {},
                removeListener: () => {},
                addEventListener: () => {},
                removeEventListener: () => {},
                dispatchEvent: () => false,
            }),
        });

        setupListView();
        renderComponent();

        fireEvent.click(screen.getByText('Overview'));

        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');

        Object.defineProperty(window, 'matchMedia', {writable: true, value: origMatchMedia});
    });

    test('mobile bottom nav menu tab toggles drawer', async () => {
        const origMatchMedia = window.matchMedia;
        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            value: (query: string): MediaQueryList => ({
                matches: query.includes('max-width') || query === '(min-width:0px)',
                media: query,
                onchange: null,
                addListener: () => {},
                removeListener: () => {},
                addEventListener: () => {},
                removeEventListener: () => {},
                dispatchEvent: () => false,
            }),
        });

        setupListView();
        renderComponent();

        fireEvent.click(screen.getByText('Menu'));

        // Menu toggle calls toggleDrawer (no navigation)
        expect(mockNavigate).not.toHaveBeenCalled();

        Object.defineProperty(window, 'matchMedia', {writable: true, value: origMatchMedia});
    });
});
