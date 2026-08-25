import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';

import {MemoryRouter} from 'react-router-dom';
import {ThemeProvider} from '@utils/mui';
import StaffPage from '@modules/staff/pages/StaffPage';
import type {UserRole} from '@/types/firestore';

const mockNavigate = vi.fn();
const mockCreateMutate = vi.fn();
const mockUpdateMutate = vi.fn();
const mockDeleteMutate = vi.fn();

const mockUseVenuesByOwner = vi.hoisted(() => vi.fn());
const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockUseUsersByOrganization = vi.hoisted(() => vi.fn());
const mockUseCreateUserAutoId = vi.hoisted(() => vi.fn());
const mockUseUpdateUser = vi.hoisted(() => vi.fn());
const mockUseDeleteUser = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/venues.hooks', () => ({
    useVenuesByOwner: mockUseVenuesByOwner,
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUsersByOrganization: mockUseUsersByOrganization,
    useCreateUserAutoId: mockUseCreateUserAutoId,
    useUpdateUser: mockUseUpdateUser,
    useDeleteUser: mockUseDeleteUser,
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

describe('StaffPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();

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

        mockUseCreateUserAutoId.mockReturnValue({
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
    });

    test('renders title with user count', () => {
        renderComponent();

        expect(screen.getByText('Users')).toBeInTheDocument();
        expect(screen.getByText(/5 users/)).toBeInTheDocument();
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

    test('opens CreateStaffDialog on Add User click', () => {
        renderComponent();

        expect(screen.queryByText('Create New User')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /add user/i}));

        expect(screen.getByText('Create New User')).toBeInTheDocument();
    });

    test('closes dialog when Cancel is clicked', async () => {
        renderComponent();

        // Open dialog
        fireEvent.click(screen.getByRole('button', {name: /add user/i}));
        expect(screen.getByText('Create New User')).toBeInTheDocument();

        // Click Cancel
        fireEvent.click(screen.getByText('Cancel'));

        await waitFor(() => {
            expect(screen.queryByText('Create New User')).not.toBeInTheDocument();
        });
    });

    test('submits dialog and closes on valid form submission', async () => {
        mockCreateMutate.mockImplementation((_input, {onSuccess}) => {
            onSuccess();
        });

        renderComponent();

        // Open dialog
        fireEvent.click(screen.getByRole('button', {name: /add user/i}));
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
        const roleListbox = await screen.findByRole('listbox');
        fireEvent.click(within(roleListbox).getByText('Manager'));

        // Select venue
        fireEvent.mouseDown(screen.getByLabelText(/^venue/i));
        const venueListbox = await screen.findByRole('listbox');
        fireEvent.click(within(venueListbox).getByText('Luminus Vienna'));

        // Submit
        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        // Dialog should close after mutation succeeds
        await waitFor(() => {
            expect(screen.queryByText('Create New User')).not.toBeInTheDocument();
        });

        expect(mockCreateMutate).toHaveBeenCalledOnce();
    }, 10000);

    test('filters staff by search query', () => {
        renderComponent();

        // All 5 users visible before filter
        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.getByText('John Weber')).toBeInTheDocument();
        expect(screen.getByText('Sarah Chen')).toBeInTheDocument();
        expect(screen.getByText('Mike Torres')).toBeInTheDocument();
        expect(screen.getByText('Lena Hoffmann')).toBeInTheDocument();

        // Type search and press Enter
        const searchInputs = screen.getAllByPlaceholderText('Search users...');
        fireEvent.change(searchInputs[0], {target: {value: 'Maria'}});
        fireEvent.keyDown(searchInputs[0], {key: 'Enter'});

        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.queryByText('John Weber')).not.toBeInTheDocument();
        expect(screen.queryByText('Sarah Chen')).not.toBeInTheDocument();
        expect(screen.queryByText('Mike Torres')).not.toBeInTheDocument();
        expect(screen.queryByText('Lena Hoffmann')).not.toBeInTheDocument();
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
        expect(screen.getByText('No users match your search.')).toBeInTheDocument();

        // Only header row if table were rendered — but now shows message instead
        expect(screen.queryByText('Maria Schmidt')).not.toBeInTheDocument();
    });
});
