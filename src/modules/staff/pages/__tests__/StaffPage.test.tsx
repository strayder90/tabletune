import React from 'react';
import {describe, expect, test, vi, afterEach, beforeEach} from 'vitest';
import {act, render, screen, fireEvent, waitFor, within} from '@testing-library/react';

import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {ThemeProvider} from '@utils/mui';
import {PermissionAction} from '@/utils/permission';
import StaffPage from '@modules/staff/pages/StaffPage';
import type {ActiveVenue} from '@/hooks/useActiveVenue';
import type {CreateAppUserInput, UserRole} from '@/types/firestore';

const mockNavigate = vi.fn();
const mockCreateMutate = vi.fn();
const mockUpdateMutate = vi.fn();
const mockDeleteMutate = vi.fn();
const mockUseParams = vi.fn();
const mockUseLocation = vi.fn();

const mockUseActiveVenue = vi.hoisted(() => vi.fn());
const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockUseUsersByOrganization = vi.hoisted(() => vi.fn());
const mockUseCreateUserAccount = vi.hoisted(() => vi.fn());
const mockUseUpdateUser = vi.hoisted(() => vi.fn());
const mockUseDeleteUser = vi.hoisted(() => vi.fn());
const mockUseRoles = vi.hoisted(() => vi.fn());
const mockFindDefaultRoleByKind = vi.hoisted(() => vi.fn());
const mockRefetchVenues = vi.hoisted(() => vi.fn());

// Most suites assert navigation calls through `mockNavigate`. The dialog-state
// preservation suite needs the REAL router hooks; this flag switches the mock
// seams per test without touching the module mock registry.
const mockRouter = vi.hoisted(() => ({useRealRouting: false}));

// `useActiveVenue` is the page's ONLY venue/org seam — it owns the owner vs.
// assigned-venue branch, so mocking it here keeps the page tests focused on
// what StaffPage does with the resolved org/venue list. The branch itself is
// covered in src/hooks/__tests__/useActiveVenue.test.ts.
vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => mockUseActiveVenue(),
}));

// The page shell renders the permission-filtered mobile bottom nav, and every
// staff write answers to the `staff` bits. Deny-list shaped: everything is
// granted unless a test revokes a specific (resource, action) pair, so the
// pre-existing behaviour tests keep their baseline.
const mockGate = vi.hoisted(() => ({
    revoked: new Set<string>(),
    isBypass: false,
    userRole: 'manager',
}));

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: () => ({
        isReady: true,
        isBypass: mockGate.isBypass,
        userRole: mockGate.userRole,
        can: (resource: string, action: number) => !mockGate.revoked.has(`${resource}:${action}`),
        hasCapability: () => true,
    }),
}));

vi.mock('@/hooks/organizations.hooks', () => ({
    useTeamLoginDomain: () => ({loginDomain: 'luminus.org', loginDomainError: false}),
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

vi.mock('@modules/dashboard/hooks/useDrawer', () => ({
    useDrawer: () => ({
        isDrawerOpen: false,
        openDrawer: vi.fn(),
        closeDrawer: vi.fn(),
        toggleDrawer: vi.fn(),
    }),
}));

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
    // Aliased so the conditional hook calls stay invisible to lint's
    // rules-of-hooks check while remaining real React hooks at runtime.
    const navigateHook = actual.useNavigate;
    const paramsHook = actual.useParams;
    const locationHook = actual.useLocation;

    return {
        ...actual,
        useNavigate: () => (mockRouter.useRealRouting ? navigateHook() : mockNavigate),
        useParams: () => (mockRouter.useRealRouting ? paramsHook() : mockUseParams()),
        useLocation: () => (mockRouter.useRealRouting ? locationHook() : mockUseLocation()),
    };
});

const mockUsers = [
    {
        id: 'user-1',
        firstName: 'Maria',
        lastName: 'Schmidt',
        email: 'maria@luminus.org',
        phoneNumber: null,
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
        phoneNumber: '+1 (555) 123-4567',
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

/**
 * Dialog open/close is route-driven in production (src/modules/routes.tsx).
 * With `mockRouter.useRealRouting` enabled, navigate/location/params come from
 * the actual router, so the dialog tests exercise a real URL change instead of
 * only checking `mockNavigate` calls. The same four sibling routes are used.
 */
function renderWithRealRouter(initialEntry = '/admin/staff') {
    mockRouter.useRealRouting = true;

    return render(
        <MemoryRouter initialEntries={[initialEntry]}>
            <ThemeProvider>
                <Routes>
                    <Route path='/admin/staff' element={<StaffPage />} />
                    <Route path='/admin/staff/add' element={<StaffPage />} />
                    <Route path='/admin/staff/:staffId/edit' element={<StaffPage />} />
                    <Route path='/admin/staff/:staffId/details' element={<StaffPage />} />
                </Routes>
            </ThemeProvider>
        </MemoryRouter>
    );
}

/** Runs a case with `useMediaQuery(theme.breakpoints.down('sm'))` reporting a match. */
async function withMobileFiltersViewport(run: () => void | Promise<void>): Promise<void> {
    const original = window.matchMedia;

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

    try {
        await run();
    } finally {
        Object.defineProperty(window, 'matchMedia', {writable: true, value: original});
    }
}

/**
 * MUI's useMediaQuery captures the MediaQueryList on first render, so a real
 * breakpoint crossing must keep the same list, mutate `matches`, and notify
 * its subscribers. This mock does exactly that for mobile → sm+ → mobile.
 */
async function withToggleableViewport(
    run: (setMobile: (mobile: boolean) => void) => Promise<void>
): Promise<void> {
    const original = window.matchMedia;
    let mobile = true;
    const listsByQuery = new Map<string, MediaQueryList>();
    const listenersByQuery = new Map<string, Set<() => void>>();

    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: (query: string): MediaQueryList => {
            const cached = listsByQuery.get(query);
            if (cached) return cached;

            const listeners = new Set<() => void>();
            listenersByQuery.set(query, listeners);
            const list = {
                get matches(): boolean {
                    return query.includes('max-width') ? mobile : query === '(min-width:0px)';
                },
                media: query,
                onchange: null,
                addListener: (listener: () => void): void => { listeners.add(listener); },
                removeListener: (listener: () => void): void => { listeners.delete(listener); },
                addEventListener: (_type: string, listener: () => void): void => { listeners.add(listener); },
                removeEventListener: (_type: string, listener: () => void): void => { listeners.delete(listener); },
                dispatchEvent: (): boolean => true,
            } as unknown as MediaQueryList;
            listsByQuery.set(query, list);

            return list;
        },
    });

    const setMobile = (next: boolean): void => {
        mobile = next;
        for (const listeners of listenersByQuery.values()) {
            for (const listener of [...listeners]) listener();
        }
    };

    try {
        await run(setMobile);
    } finally {
        Object.defineProperty(window, 'matchMedia', {writable: true, value: original});
    }
}

/** Signed-in uid used by the default (owner) fixtures. */
const OWNER_UID = 'test-user';

/**
 * Venue creation stamps `organizationId: user.uid`
 * (`@modules/venues/hooks/useVenueCrudDialogs`), so an OWNER's resolved org
 * IS their own uid. The default fixture models exactly that, which keeps the
 * pre-existing owner-path assertions byte-identical to before the change.
 */
const OWNER_ORG_ID = OWNER_UID;
const venueScope = (id: string, name: string) => ({id, name, organizationId: OWNER_ORG_ID, ownerId: OWNER_UID});

/**
 * Builds an `ActiveVenue` shaped value. Only the fields a test cares about
 * need to be overridden; everything else mirrors the owner-with-3-venues
 * baseline the page tests were written against.
 */
function activeVenue(overrides: Partial<ActiveVenue> = {}): ActiveVenue {
    return {
        id: 'venue-1',
        name: 'Luminus Vienna',
        organizationId: OWNER_ORG_ID,
        isLoading: false,
        venuesError: false,
        // Settled successfully — distinct from `venuesError`. The page's new
        // venue-error rows flip `venuesError` while leaving this true.
        venuesResolved: true,
        refetchVenues: mockRefetchVenues,
        venues: [
            venueScope('venue-1', 'Luminus Vienna'),
            venueScope('venue-2', 'Luminus Downtown'),
            venueScope('venue-3', 'Luminus Rooftop'),
        ],
        ...overrides,
    };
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

/** Opens the Venues accordion of the user form and ticks one venue. */
function pickVenue(dialog: HTMLElement, name: string): void {
    fireEvent.click(within(dialog).getByRole('button', {name: /^venues/i}));
    fireEvent.click(within(dialog).getByRole('checkbox', {name}));
}

describe('StaffPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockRouter.useRealRouting = false;
        setupListView();

        mockUseAppSelector.mockReturnValue({uid: OWNER_UID});

        // Owner branch by default: the owned venues resolve the org, which for
        // an owner is their own uid.
        mockUseActiveVenue.mockReturnValue(activeVenue());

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

        // Nothing revoked unless a test revokes a bit.
        mockGate.revoked = new Set<string>();
        mockGate.userRole = 'manager';
    });

    // ── List view (default route) ──

    test('renders title with user count', () => {
        renderComponent();

        expect(screen.getByText('Users')).toBeInTheDocument();
        // Header count is total users in the org; the venue filter scopes the
        // list below (defaulted to the current venue).
        expect(screen.getByText(/6 users/)).toBeInTheDocument();
    });

    test('renders singular user count when one user', () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: [mockUsers[0]],
            isLoading: false,
            isError: false,
        });

        renderComponent();

        expect(screen.getByText(/Manage users · 1 user/)).toBeInTheDocument();
        expect(screen.queryByText(/Manage users · 1 users/)).not.toBeInTheDocument();
    });

    test('renders staff members for the default (current) venue on initial load', () => {
        renderComponent();

        // Current active venue is venue-1 (Luminus Vienna) by default, so only
        // members assigned to venue-1 are shown initially.
        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.getByText('Mike Torres')).toBeInTheDocument();
        expect(screen.getByText('Anna Wagner')).toBeInTheDocument();
        expect(screen.queryByText('John Weber')).not.toBeInTheDocument();
        expect(screen.queryByText('Sarah Chen')).not.toBeInTheDocument();
        expect(screen.queryByText('Lena Hoffmann')).not.toBeInTheDocument();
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
        expect(mockNavigate).toHaveBeenCalledWith('/admin/settings');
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
        expect(screen.queryByRole('button', {name: /add user/i, hidden: true})).not.toBeInTheDocument();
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
        expect(screen.queryByText(/Manage users ·/)).not.toBeInTheDocument();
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

    describe('the owner in the list', () => {
        const showOwner = () => mockUseUsersByOrganization.mockReturnValue({
            data: [{...mockUsers[0], id: 'owner', firstName: 'Olivia', role: 'venue_owner'}], isLoading: false, isError: false,
        });

        afterEach(() => {
            mockGate.isBypass = false;
        });

        test('cannot be edited by a staff manager, also not through the address', () => {
            showOwner();
            const list = renderComponent();
            expect(screen.getAllByText(/Olivia/).length).toBeGreaterThan(0);
            expect(screen.queryByRole('button', {name: /^edit/i})).not.toBeInTheDocument();
            list.unmount();

            setupEditMode('owner');
            renderComponent();
            expect(screen.queryByText('Edit User')).not.toBeInTheDocument();
            expect(mockNavigate).toHaveBeenCalledWith('/admin/staff', {replace: true});
        });

        test('can be edited by an owner', () => {
            mockGate.isBypass = true;
            showOwner();
            setupEditMode('owner');
            renderComponent();
            expect(screen.getByText('Edit User')).toBeInTheDocument();
        });
    });

    test('a staff manager cannot change their own role, only that of others', () => {
        mockUseAppSelector.mockReturnValue({uid: 'user-1'});
        setupEditMode('user-1');
        const own = renderComponent();
        const roleField = () => within(screen.getByRole('dialog')).getByRole('combobox', {name: /^role/i});
        expect(roleField()).toHaveAttribute('aria-disabled', 'true');
        own.unmount();

        setupEditMode('user-2');
        renderComponent();
        expect(roleField()).not.toHaveAttribute('aria-disabled');
    });

    test('maps null or missing user phone to an empty edit input, never the text "null"', () => {
        setupEditMode('user-1');
        const nullView = renderComponent();
        expect(screen.getByRole('textbox', {name: 'Phone Number'})).toHaveValue('');
        expect(screen.getByRole('dialog')).not.toHaveTextContent('null');
        nullView.unmount();

        // user-2 has no phoneNumber field at all (legacy document)
        setupEditMode('user-2');
        renderComponent();
        expect(screen.getByRole('textbox', {name: 'Phone Number'})).toHaveValue('');
    });

    test('maps an existing user phone into the edit input', () => {
        setupEditMode('user-3');
        renderComponent();

        expect(screen.getByRole('textbox', {name: 'Phone Number'})).toHaveValue('+1 (555) 123-4567');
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
        expect(within(screen.getByRole('dialog')).getByText('maria@luminus.org')).toBeInTheDocument();
    });

    test('closes details modal and navigates back on close', () => {
        setupDetailsMode('user-1');
        renderComponent();

        // Find and click the close button in the details modal
        const closeButton = screen.getByRole('button', {name: 'Close'});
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
        const roleFields = screen.getAllByLabelText(/^role/i);
        const roleField = roleFields[roleFields.length - 1];
        fireEvent.mouseDown(roleField);
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        // Select venue via card click (scoped to dialog — table rows render venue names too)
        const staffDialog = screen.getByRole('dialog', {name: /create new user/i});
        pickVenue(staffDialog, 'Luminus Vienna');

        // Submit
        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/admin/staff');
        });

        expect(mockCreateMutate).toHaveBeenCalledOnce();
        // venueIds pass-through — the selected venue card must reach CreateAppUserInput
        expect(mockCreateMutate).toHaveBeenCalledWith(
            {data: expect.objectContaining({venueIds: ['venue-1'], phoneNumber: null}), password: 'password123'},
            expect.any(Object)
        );
    }, 10000);

    test('forwards a normalized phone number in the create DTO', async () => {
        mockCreateMutate.mockImplementation((_input: unknown, {onSuccess}: {onSuccess: () => void}) => {
            onSuccess();
        });

        setupAddMode();
        renderComponent();

        fireEvent.change(screen.getByRole('textbox', {name: 'Phone Number'}), {
            target: {value: '  +1 (555) 123-4567  '},
        });
        await submitCreateForm();

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/admin/staff');
        });

        const payload = mockCreateMutate.mock.calls[0][0] as {data: CreateAppUserInput; password: string};
        expect(payload.data.phoneNumber).toBe('+1 (555) 123-4567');
    }, 10000);

    test('writes the org-scoped roleId when creating staff with a default role', async () => {
        const orgRole = {id: 'test-user:manager', name: 'Manager', kind: 'manager' as const, permissions: {}};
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

        const roleFields = screen.getAllByLabelText(/^role/i);
        const roleField = roleFields[roleFields.length - 1];
        fireEvent.mouseDown(roleField);
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        const staffDialog = screen.getByRole('dialog', {name: /create new user/i});
        pickVenue(staffDialog, 'Luminus Vienna');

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

    describe('custom roles', () => {
        beforeEach(() => {
            mockUseRoles.mockReturnValue({data: [{id: 'custom-1', name: 'Event Planner', permissions: {events: 3}}]});
            mockUseUsersByOrganization.mockReturnValue({
                data: [{...mockUsers[0], id: 'planner', role: 'staff', roleId: 'custom-1'}], isLoading: false, isError: false,
            });
        });

        test('a custom role shows by its name and survives an unrelated edit', async () => {
            const list = renderComponent();
            expect(screen.getAllByText('Event Planner').length).toBeGreaterThan(0);
            list.unmount();

            setupEditMode('planner');
            renderComponent();
            fireEvent.change(screen.getByRole('textbox', {name: /first name/i}), {target: {value: 'Renamed'}});
            fireEvent.click(screen.getByRole('button', {name: /save/i}));

            await waitFor(() => expect(mockUpdateMutate).toHaveBeenCalledTimes(1));
            const {userId, data} = mockUpdateMutate.mock.calls[0][0];
            expect(userId).toBe('planner');
            expect(data).toMatchObject({firstName: 'Renamed'});
            expect(data).not.toHaveProperty('role');
            expect(data).not.toHaveProperty('roleId');
        });

        test('a role this page does not know is not shown or saved as plain Staff', async () => {
            const staffRole = {id: 'org:staff', name: 'Staff', kind: 'staff', permissions: {}};
            mockUseRoles.mockReturnValue({data: [staffRole]});
            mockFindDefaultRoleByKind.mockReturnValue(staffRole);
            setupEditMode('planner');
            renderComponent();

            expect(within(screen.getByRole('dialog')).getByText('Unknown role')).toBeInTheDocument();
            fireEvent.change(screen.getByRole('textbox', {name: /first name/i}), {target: {value: 'Renamed'}});
            fireEvent.click(screen.getByRole('button', {name: /save/i}));

            await waitFor(() => expect(mockUpdateMutate).toHaveBeenCalledTimes(1));
            expect(mockUpdateMutate.mock.calls[0][0].data).not.toHaveProperty('roleId');
        });

        test('offers only the roles this person may give', () => {
            mockUseRoles.mockReturnValue({data: [
                {id: 'custom-1', name: 'Event Planner', permissions: {events: 3}},
                {id: 'custom-2', name: 'Area Lead', permissions: {venues: 15}},
            ]});
            mockGate.revoked = new Set(['venues:8']);
            mockGate.userRole = 'staff';
            setupAddMode();
            renderComponent();
            fireEvent.mouseDown(screen.getByRole('combobox', {name: /role/i}));

            const options = within(screen.getByRole('listbox')).getAllByRole('option').map((option) => option.textContent);
            expect(options).toEqual(['Hostess', 'Staff', 'Event Planner']);
        });

        test('waits for the roles, so nobody with a custom role is shown as plain Staff', () => {
            mockUseRoles.mockReturnValue({data: undefined, isLoading: true});
            setupEditMode('planner');
            renderComponent();

            expect(screen.getByRole('progressbar')).toBeInTheDocument();
            expect(screen.queryByText('Edit User')).not.toBeInTheDocument();
        });
    });

    test('writes the org-scoped roleId when editing a staff member', async () => {
        const orgRole = {id: 'test-user:hostess', name: 'Hostess', kind: 'hostess' as const, permissions: {}};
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

        const roleFields = screen.getAllByLabelText(/^role/i);
        const roleField = roleFields[roleFields.length - 1];
        fireEvent.mouseDown(roleField);
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        const staffDialog = screen.getByRole('dialog', {name: /create new user/i});
        pickVenue(staffDialog, 'Luminus Vienna');
        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/admin/staff');
        });

        const payload = mockCreateMutate.mock.calls[0][0] as {data: CreateAppUserInput; password: string};
        expect(payload.data.roleId).toBeUndefined();
    }, 10000);

    test('keeps the link to somebody while the venue is still unknown and nobody could be read', () => {
        mockUseUsersByOrganization.mockReturnValue({data: undefined, isLoading: false, isError: false});
        setupEditMode('user-1');
        renderComponent();

        expect(mockNavigate).not.toHaveBeenCalled();
    });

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
            {userId: 'user-1', data: expect.objectContaining({venueIds: ['venue-1'], phoneNumber: null})},
            expect.any(Object)
        );
    }, 10000);

    test('forwards the existing phone in the update DTO when another field changes', async () => {
        mockUpdateMutate.mockImplementation((_input: unknown, {onSuccess}: {onSuccess: () => void}) => {
            onSuccess();
        });

        setupEditMode('user-3');
        renderComponent();

        fireEvent.change(screen.getByRole('textbox', {name: /first name/i}), {target: {value: 'Sarah Updated'}});
        fireEvent.click(screen.getByRole('button', {name: /save/i}));

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/admin/staff');
        });

        expect(mockUpdateMutate).toHaveBeenCalledWith(
            {userId: 'user-3', data: expect.objectContaining({phoneNumber: '+1 (555) 123-4567'})},
            expect.any(Object)
        );
    }, 10000);

    test('writes null in the update DTO when an existing phone is cleared', async () => {
        mockUpdateMutate.mockImplementation((_input: unknown, {onSuccess}: {onSuccess: () => void}) => {
            onSuccess();
        });

        setupEditMode('user-3');
        renderComponent();

        fireEvent.change(screen.getByRole('textbox', {name: 'Phone Number'}), {target: {value: ''}});
        fireEvent.click(screen.getByRole('button', {name: /save/i}));

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/admin/staff');
        });

        expect(mockUpdateMutate).toHaveBeenCalledWith(
            {userId: 'user-3', data: expect.objectContaining({phoneNumber: null})},
            expect.any(Object)
        );
    }, 10000);

    // ── Search and filter ──

    test('filters staff by search query', () => {
        renderComponent();

        // Clear default venue scope so this test exercises search across all users.
        fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
        fireEvent.click(within(screen.getByRole('listbox')).getByText('All Venues'));

        // All 6 users visible before filter
        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.getByText('John Weber')).toBeInTheDocument();
        expect(screen.getByText('Sarah Chen')).toBeInTheDocument();
        expect(screen.getByText('Mike Torres')).toBeInTheDocument();
        expect(screen.getByText('Lena Hoffmann')).toBeInTheDocument();
        expect(screen.getByText('Anna Wagner')).toBeInTheDocument();

        // Typing filters immediately — no Enter required
        const searchInputs = screen.getAllByPlaceholderText('Search users...');
        fireEvent.change(searchInputs[0], {target: {value: 'Maria'}});

        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.queryByText('John Weber')).not.toBeInTheDocument();
        expect(screen.queryByText('Sarah Chen')).not.toBeInTheDocument();
        expect(screen.queryByText('Mike Torres')).not.toBeInTheDocument();
        expect(screen.queryByText('Lena Hoffmann')).not.toBeInTheDocument();
        expect(screen.queryByText('Anna Wagner')).not.toBeInTheDocument();
    });

    test('given a desktop viewport, when search text is typed without Enter, then the list filters immediately', () => {
        renderComponent();

        fireEvent.change(screen.getByPlaceholderText('Search users...'), {target: {value: 'Maria'}});

        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.queryByText('John Weber')).not.toBeInTheDocument();
        expect(screen.queryByText('Sarah Chen')).not.toBeInTheDocument();
    });

    test('filters by email via search', () => {
        renderComponent();

        // Clear the default venue scope so search runs across all venues.
        fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
        fireEvent.click(within(screen.getByRole('listbox')).getByText('All Venues'));

        const searchInputs = screen.getAllByPlaceholderText('Search users...');
        fireEvent.change(searchInputs[0], {target: {value: 'sarah@luminus.org'}});

        expect(screen.getByText('Sarah Chen')).toBeInTheDocument();
        expect(screen.queryByText('Maria Schmidt')).not.toBeInTheDocument();
    });

    test('shows empty table when search matches nothing', () => {
        renderComponent();

        const searchInputs = screen.getAllByPlaceholderText('Search users...');
        fireEvent.change(searchInputs[0], {target: {value: 'zzzzz'}});

        // No results message
        expect(screen.getByText('No users found.')).toBeInTheDocument();

        // Only header row if table were rendered — but now shows message instead
        expect(screen.queryByText('Maria Schmidt')).not.toBeInTheDocument();
    });

    test('defaults the venue filter to the current active venue and scopes the list', () => {
        // activeVenue() resolves to venue-1 (Luminus Vienna) — the "current venue".
        renderComponent();

        // The venue select shows the current venue as the selected value.
        const venueSelect = screen.getAllByRole('combobox')[0];
        expect(venueSelect).toHaveTextContent('Luminus Vienna');

        // Role defaults to All Roles (visible selected value) on initial load.
        const roleSelect = screen.getAllByRole('combobox')[1];
        expect(roleSelect).toHaveTextContent('All Roles');

        // Only staff assigned to the current venue are listed (data scoped, not just the label).
        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.getByText('Mike Torres')).toBeInTheDocument();
        expect(screen.getByText('Anna Wagner')).toBeInTheDocument();
        expect(screen.queryByText('John Weber')).not.toBeInTheDocument();
        expect(screen.queryByText('Sarah Chen')).not.toBeInTheDocument();
        expect(screen.queryByText('Lena Hoffmann')).not.toBeInTheDocument();
    });

    test('keeps the prior "All venues" default when there is no current venue', () => {
        mockUseActiveVenue.mockReturnValue(activeVenue({
            id: undefined,
            name: undefined,
            organizationId: OWNER_ORG_ID,
            venues: [
                venueScope('venue-1', 'Luminus Vienna'),
                venueScope('venue-2', 'Luminus Downtown'),
            ],
            venuesResolved: true,
        }));

        renderComponent();

        // No current venue -> falls back to "All venues" (empty filter value).
        const venueSelect = screen.getAllByRole('combobox')[0];
        expect(venueSelect).toHaveTextContent('All Venues');

        // Full org staff list remains visible (no scoping applied).
        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.getByText('John Weber')).toBeInTheDocument();
        expect(screen.getByText('Sarah Chen')).toBeInTheDocument();
        expect(screen.getByText('Mike Torres')).toBeInTheDocument();
        expect(screen.getByText('Lena Hoffmann')).toBeInTheDocument();
        expect(screen.getByText('Anna Wagner')).toBeInTheDocument();
    });

    test('keeps "All venues" fallback when the active venue id is not in the selectable venue list', () => {
        // Stale/invalid active id that is not present among selectable venues.
        mockUseActiveVenue.mockReturnValue(activeVenue({
            id: 'venue-missing',
            name: 'Missing Venue',
            venuesResolved: true,
            venues: [
                venueScope('venue-1', 'Luminus Vienna'),
                venueScope('venue-2', 'Luminus Downtown'),
            ],
        }));

        renderComponent();

        const venueSelect = screen.getAllByRole('combobox')[0];
        expect(venueSelect).toHaveTextContent('All Venues');
        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.getByText('John Weber')).toBeInTheDocument();
    });

    test('allows the user to change the venue filter after the default is applied', () => {
        renderComponent();

        // Starts scoped to current venue (venue-1).
        expect(screen.getAllByRole('combobox')[0]).toHaveTextContent('Luminus Vienna');
        expect(screen.queryByText('John Weber')).not.toBeInTheDocument();

        // User switches to another venue.
        fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
        fireEvent.click(within(screen.getByRole('listbox')).getByText('Luminus Downtown'));

        expect(screen.getByText('John Weber')).toBeInTheDocument();
        expect(screen.getByText('Lena Hoffmann')).toBeInTheDocument();
        expect(screen.getByText('Anna Wagner')).toBeInTheDocument();
        expect(screen.queryByText('Maria Schmidt')).not.toBeInTheDocument();
        expect(screen.queryByText('Mike Torres')).not.toBeInTheDocument();

        // User can also clear back to All venues.
        fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
        fireEvent.click(within(screen.getByRole('listbox')).getByText('All Venues'));

        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.getByText('John Weber')).toBeInTheDocument();
        expect(screen.getByText('Sarah Chen')).toBeInTheDocument();
    });

    test('does not override an explicit user venue selection when the active venue resolves later', () => {
        // Start unresolved (no current venue known yet) -> fallback "All venues".
        mockUseActiveVenue.mockReturnValue(activeVenue({
            id: undefined,
            name: undefined,
            venues: [
                venueScope('venue-1', 'Luminus Vienna'),
                venueScope('venue-2', 'Luminus Downtown'),
                venueScope('venue-3', 'Luminus Rooftop'),
            ],
            venuesResolved: false,
        }));

        const {rerender} = renderComponent();

        expect(screen.getAllByRole('combobox')[0]).toHaveTextContent('All Venues');
        expect(screen.getByText('John Weber')).toBeInTheDocument();

        // User makes an explicit selection before the active venue resolves.
        fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
        fireEvent.click(within(screen.getByRole('listbox')).getByText('Luminus Downtown'));
        expect(screen.getAllByRole('combobox')[0]).toHaveTextContent('Luminus Downtown');
        expect(screen.queryByText('Maria Schmidt')).not.toBeInTheDocument();

        // Active venue resolves later to venue-1; explicit selection must win.
        mockUseActiveVenue.mockReturnValue(activeVenue({
            id: 'venue-1',
            name: 'Luminus Vienna',
            venuesResolved: true,
        }));

        rerender(
            <MemoryRouter>
                <ThemeProvider>
                    <StaffPage />
                </ThemeProvider>
            </MemoryRouter>
        );

        expect(screen.getAllByRole('combobox')[0]).toHaveTextContent('Luminus Downtown');
        expect(screen.getByText('John Weber')).toBeInTheDocument();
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

        const roleFields = screen.getAllByLabelText(/^role/i);
        const roleField = roleFields[roleFields.length - 1];
        fireEvent.mouseDown(roleField);
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        // Select venue via card click (scoped to dialog — table rows render venue names too)
        const staffDialog = screen.getByRole('dialog', {name: /create new user/i});
        pickVenue(staffDialog, 'Luminus Vienna');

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

        const roleFields = screen.getAllByLabelText(/^role/i);
        const roleField = roleFields[roleFields.length - 1];
        fireEvent.mouseDown(roleField);
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        // Select venue via card click (scoped to dialog — table rows render venue names too)
        const staffDialog = screen.getByRole('dialog', {name: /create new user/i});
        pickVenue(staffDialog, 'Luminus Vienna');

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

        const roleFields = screen.getAllByLabelText(/^role/i);
        const roleField = roleFields[roleFields.length - 1];
        fireEvent.mouseDown(roleField);
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        // Select venue via card click (scoped to dialog — table rows render venue names too)
        const staffDialog = screen.getByRole('dialog', {name: /create new user/i});
        pickVenue(staffDialog, 'Luminus Vienna');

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
        expect(mockNavigate).toHaveBeenCalledWith('/admin/settings');
    });

    // ── Edge cases for uncovered paths ──

    test('given no users payload while settled, when the page renders, then the empty state is shown', () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: false,
        });

        renderComponent();

        expect(screen.getByText('No users yet')).toBeInTheDocument();
        expect(screen.queryByText('Maria Schmidt')).not.toBeInTheDocument();
    });

    test('given a user without venueIds, when the page renders, then the venue cell uses the dash fallback', () => {
        mockUseUsersByOrganization.mockReturnValue({
            data: [{...mockUsers[0], venueIds: undefined}],
            isLoading: false,
            isError: false,
        });
        // No current venue -> "All venues" fallback, so the row is not scoped out.
        mockUseActiveVenue.mockReturnValue(activeVenue({
            id: undefined,
            name: undefined,
            venuesResolved: true,
        }));

        renderComponent();

        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.getByText('—')).toBeInTheDocument();
    });

    test('renders venue filter options when venues are loaded', () => {
        renderComponent();

        // Venues should be passed to StaffFilters as options
        // Type a search to verify the full path
        const searchInputs = screen.getAllByPlaceholderText('Search users...');
        fireEvent.change(searchInputs[0], {target: {value: 'test'}});

        // No match
        expect(screen.getByText('No users found.')).toBeInTheDocument();
    });

    test('venues loading shows spinner while users are still loading', () => {
        mockUseActiveVenue.mockReturnValue(activeVenue({isLoading: true}));

        renderComponent();

        // Both venues and users loading → overall loading state
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('renders without venues when venues are not yet loaded', () => {
        // Users loaded, venue list empty but an active id exists (edge). The id
        // is not selectable, so the page falls back to "All venues" safely.
        mockUseActiveVenue.mockReturnValue(activeVenue({venues: []}));

        renderComponent();

        // Users should still render in the table (fallback = all venues)
        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.getByText('John Weber')).toBeInTheDocument();
    });

    test('falls back to stable label when stored venueId has no matching venue doc', () => {
        // Only venue-1 and venue-2 exist; user-3 references venue-3 (stale/deleted)
        mockUseActiveVenue.mockReturnValue(activeVenue({
            venues: [
                venueScope('venue-1', 'Luminus Vienna'),
                venueScope('venue-2', 'Luminus Downtown'),
            ],
        }));

        renderComponent();

        // Show all venues so the stale venue-3 member is visible.
        fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
        fireEvent.click(within(screen.getByRole('listbox')).getByText('All Venues'));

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

        const roleFields = screen.getAllByLabelText(/^role/i);
        const roleField = roleFields[roleFields.length - 1];
        fireEvent.mouseDown(roleField);
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        // Select venue via card click (scoped to dialog — table rows render venue names too)
        const staffDialog = screen.getByRole('dialog', {name: /create new user/i});
        pickVenue(staffDialog, 'Luminus Vienna');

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

        // Users has no tab of its own, so nothing may look selected.
        expect(document.querySelector('.MuiBottomNavigationAction-root.Mui-selected')).toBeNull();
        fireEvent.click(screen.getByLabelText('Events'));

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

        fireEvent.click(screen.getByLabelText('Reservations'));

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

        fireEvent.click(screen.getByLabelText('Overview'));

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

        fireEvent.click(screen.getByLabelText('Menu'));

        // Menu toggle calls toggleDrawer (no navigation)
        expect(mockNavigate).not.toHaveBeenCalled();

        Object.defineProperty(window, 'matchMedia', {writable: true, value: origMatchMedia});
    });

    /** Fills the create dialog into a submittable state, then submits it. */
    async function submitCreateForm(venueName = 'Luminus Vienna') {
        fireEvent.change(screen.getByRole('textbox', {name: /first name/i}), {target: {value: 'Test'}});
        fireEvent.change(screen.getByRole('textbox', {name: /last name/i}), {target: {value: 'User'}});
        fireEvent.change(screen.getByLabelText(/^email/i) as HTMLInputElement, {target: {value: 'testuser'}});
        fireEvent.change(screen.getByLabelText(/^password/i) as HTMLInputElement, {target: {value: 'password123'}});

        const roleFields = screen.getAllByLabelText(/^role/i);
        const roleField = roleFields[roleFields.length - 1];
        fireEvent.mouseDown(roleField);
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        const staffDialog = screen.getByRole('dialog', {name: /create new user/i});
        pickVenue(staffDialog, venueName);

        fireEvent.click(screen.getByRole('button', {name: /create/i}));
    }

    // ── AC-5: role-aware organization + venue resolution ──
    //
    // `useActiveVenue` is the single seam. For an OWNER it resolves the org from
    // the owned venue document (`organizationId === owner uid`, because venue
    // creation stamps `organizationId: user.uid`); for an org-assigned team
    // member it resolves from the ASSIGNED venue. StaffPage must consume that
    // resolved org everywhere and must never substitute the signed-in user's
    // own uid — that bug orphaned team members from their organization.

    describe('role-aware organization resolution', () => {
        const MANAGER_UID = 'manager-uid';
        const MANAGER_ORG_ID = 'org-1';

        /** Owner branch — the signed-in uid owns the venues. */
        function setupOwnerBranch() {
            mockUseAppSelector.mockReturnValue({uid: OWNER_UID});
            mockUseActiveVenue.mockReturnValue(activeVenue({organizationId: OWNER_ORG_ID}));
        }

        /**
         * Manager branch — assigned venue-1/venue-2 in `org-1`, while the
         * manager's own uid is a DIFFERENT value. Any accidental fallback to
         * `user.uid` therefore shows up as a mismatched query argument.
         */
        function setupManagerBranch() {
            mockUseAppSelector.mockReturnValue({uid: MANAGER_UID});
            mockUseActiveVenue.mockReturnValue(activeVenue({
                organizationId: MANAGER_ORG_ID,
                venues: [
                    venueScope('venue-1', 'Luminus Vienna'),
                    venueScope('venue-2', 'Luminus Downtown'),
                ],
            }));
        }

        test('given an owner, when the page renders, then users and roles are queried with the owner-resolved organization', () => {
            setupOwnerBranch();

            renderComponent();

            // Invariant: for an owner the resolved org IS their own uid, so the
            // query arguments are unchanged by the role-aware switch.
            expect(OWNER_ORG_ID).toBe(OWNER_UID);
            expect(mockUseUsersByOrganization).toHaveBeenCalledWith(OWNER_ORG_ID);
            expect(mockUseRoles).toHaveBeenCalledWith(OWNER_ORG_ID);
            expect(mockUseUsersByOrganization).not.toHaveBeenCalledWith(undefined);
        });

        test('given an owner, when the table renders, then venue names resolve from the owned venues', () => {
            setupOwnerBranch();

            renderComponent();

            // Default venue filter is current venue (venue-1). Clear to All Venues
            // to assert all owned venue names resolve across the full list.
            fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
            fireEvent.click(within(screen.getByRole('listbox')).getByText('All Venues'));

            expect(screen.getAllByText('Luminus Vienna').length).toBeGreaterThan(0);
            expect(screen.getAllByText('Luminus Downtown').length).toBeGreaterThan(0);
            expect(screen.getAllByText('Luminus Rooftop').length).toBeGreaterThan(0);
        });

        test('given a manager with assigned venues, when the page renders, then the org comes from the venue, not from the manager uid', () => {
            setupManagerBranch();

            renderComponent();

            expect(mockUseUsersByOrganization).toHaveBeenCalledWith(MANAGER_ORG_ID);
            expect(mockUseUsersByOrganization).not.toHaveBeenCalledWith(MANAGER_UID);
            expect(mockUseRoles).toHaveBeenCalledWith(MANAGER_ORG_ID);
            expect(mockUseRoles).not.toHaveBeenCalledWith(MANAGER_UID);
        });

        test('given a manager, when the table renders, then only the assigned venues resolve to names', () => {
            // venue-3 is NOT in the manager's assigned list, so user-3 falls back
            // to the stable non-ID label instead of a name from outside the org.
            setupManagerBranch();

            renderComponent();

            // Default is current venue (venue-1). Clear to All Venues to see rows
            // across assigned venues while proving venue-3 never resolves.
            fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
            fireEvent.click(within(screen.getByRole('listbox')).getByText('All Venues'));

            expect(screen.getByText('Unknown venue')).toBeInTheDocument();
            expect(screen.queryByText('Luminus Rooftop')).not.toBeInTheDocument();
            expect(screen.getAllByText('Luminus Vienna').length).toBeGreaterThan(0);
            expect(screen.getAllByText('Luminus Downtown').length).toBeGreaterThan(0);
        });

        test('given a manager, when a user is created, then the payload writes the resolved organization instead of the manager uid', async () => {
            setupManagerBranch();
            mockCreateMutate.mockImplementation((_input: unknown, {onSuccess}: {onSuccess: () => void}) => {
                onSuccess();
            });

            setupAddMode();
            renderComponent();

            await submitCreateForm();

            await waitFor(() => {
                expect(mockNavigate).toHaveBeenCalledWith('/admin/staff');
            });

            expect(mockCreateMutate).toHaveBeenCalledOnce();
            const payload = mockCreateMutate.mock.calls[0][0] as {data: CreateAppUserInput; password: string};
            // Regression guard: organizationId must be the org, never user.uid.
            expect(payload.data.organizationId).toBe(MANAGER_ORG_ID);
            expect(payload.data.organizationId).not.toBe(MANAGER_UID);
            // The acting user is still recorded in createdBy.
            expect(payload.data.createdBy).toBe(MANAGER_UID);
        }, 10000);

        test('given an owner, when a user is created, then the payload writes the owner-resolved organization', async () => {
            setupOwnerBranch();
            mockCreateMutate.mockImplementation((_input: unknown, {onSuccess}: {onSuccess: () => void}) => {
                onSuccess();
            });

            setupAddMode();
            renderComponent();

            await submitCreateForm();

            await waitFor(() => {
                expect(mockNavigate).toHaveBeenCalledWith('/admin/staff');
            });

            const payload = mockCreateMutate.mock.calls[0][0] as {data: CreateAppUserInput; password: string};
            expect(payload.data.organizationId).toBe(OWNER_ORG_ID);
        }, 10000);

        test('given no resolved organization, when a create is submitted, then the create mutation is refused (fail closed)', async () => {
            // Venues exist but carry no organizationId (legacy/partial doc) →
            // the org cannot be resolved, so writing user.uid would orphan the
            // new account. The submit must be a no-op instead.
            mockUseActiveVenue.mockReturnValue(activeVenue({organizationId: undefined}));

            setupAddMode();
            renderComponent();

            await submitCreateForm();

            expect(mockCreateMutate).not.toHaveBeenCalled();
            expect(mockNavigate).not.toHaveBeenCalledWith('/admin/staff');
        }, 10000);

        test('given the active venue read failed, when the page renders, then the retryable page-level venue error replaces the empty staff list', () => {
            // `venuesError` used to be consumed ONLY by the create dialog, so a
            // failed venue read reached the list view as "No users yet" under a
            // "Failed to load users." helper — with no retry.
            mockUseActiveVenue.mockReturnValue(activeVenue({venues: [], venuesError: true}));

            setupAddMode();
            renderComponent();

            expect(screen.getByText('Unable to Load Venues')).toBeInTheDocument();
            expect(screen.queryByText('No users yet')).not.toBeInTheDocument();
        });

        test('given the active venue read succeeded with no venues, when the create dialog opens, then the empty-venue hint is surfaced', () => {
            mockUseActiveVenue.mockReturnValue(activeVenue({venues: []}));

            setupAddMode();
            renderComponent();

            expect(screen.getByText(/no venues yet/i)).toBeInTheDocument();
            expect(screen.queryByText(/couldn.t load venues/i)).not.toBeInTheDocument();
        });
    });

    // ── Failed active-venue read (list view) ──

    describe('venue read failure', () => {
        test('given the venue read FAILED, when the page renders, then the retryable error state shows instead of "No users yet"', () => {
            mockUseActiveVenue.mockReturnValue(activeVenue({venues: [], venuesError: true}));

            renderComponent();

            expect(screen.getByText('Unable to Load Venues')).toBeInTheDocument();
            expect(screen.getByRole('button', {name: /retry/i})).toBeInTheDocument();
            expect(screen.queryByText('No users yet')).not.toBeInTheDocument();
            expect(screen.queryByText('Failed to load users.')).not.toBeInTheDocument();
        });

        test('given the venue read FAILED, when Go Back is clicked, then the page navigates back', () => {
            mockUseActiveVenue.mockReturnValue(activeVenue({venues: [], venuesError: true}));

            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go Back'}));
            expect(mockNavigate).toHaveBeenCalledWith(-1);
        });

        test('given the venue read FAILED, when Retry is clicked, then the venue read is re-run', () => {
            mockUseActiveVenue.mockReturnValue(activeVenue({venues: [], venuesError: true}));

            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: /retry/i}));

            expect(mockRefetchVenues).toHaveBeenCalled();
        });

        test('given the venue read FAILED, when the page renders, then the Add User CTA is NOT offered', () => {
            mockUseActiveVenue.mockReturnValue(activeVenue({venues: [], venuesError: true}));

            renderComponent();

            expect(screen.queryByRole('button', {name: /add user/i, hidden: true})).not.toBeInTheDocument();
            expect(screen.getByText('Unable to Load Venues')).toBeInTheDocument();
        });

        test('given a resolved-but-EMPTY venue list, when the page renders, then the normal staff list still shows', () => {
            // The counterpart to the rows above: zero venues with NO failure is a
            // legitimate settled answer — not an error.
            mockUseActiveVenue.mockReturnValue(activeVenue({venues: [], venuesError: false}));

            renderComponent();

            expect(screen.queryByText('Unable to Load Venues')).not.toBeInTheDocument();
            expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
            expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        });

        test('given a resolved venue list with no users, when the page renders, then the empty state still shows', () => {
            mockUseActiveVenue.mockReturnValue(activeVenue({venues: [], venuesError: false}));
            mockUseUsersByOrganization.mockReturnValue({data: [], isLoading: false, isError: false});

            renderComponent();

            expect(screen.getByText('No users yet')).toBeInTheDocument();
            expect(screen.queryByText('Unable to Load Venues')).not.toBeInTheDocument();
        });
    });

    // ── Phase 2 RBAC: staff bits gate every write on this page ──

    describe('staff permission gating', () => {
        function deny(...actions: (typeof PermissionAction)[keyof typeof PermissionAction][]) {
            for (const action of actions) {
                mockGate.revoked.add(`staff:${action}`);
            }
        }

        const STAFF_WRITES = [
            PermissionAction.CREATE,
            PermissionAction.UPDATE,
            PermissionAction.DELETE,
        ] as const;

        // Given the staff READ bit only
        // When the list renders
        // Then every mutating affordance is absent, and the read view still works
        test('hides Add User, row edit and row delete without the staff write bits', () => {
            deny(...STAFF_WRITES);

            renderComponent();

            expect(screen.queryByRole('button', {name: /add user/i, hidden: true})).not.toBeInTheDocument();
            expect(screen.queryByLabelText(/edit/i)).not.toBeInTheDocument();
            expect(screen.queryByLabelText(/delete/i)).not.toBeInTheDocument();

            // The READ affordance is untouched
            expect(screen.getByText('Users')).toBeInTheDocument();
            expect(screen.getByText(/6 users/)).toBeInTheDocument();
        });

        test('hides the staff column edit action without the staff write bits', () => {
            deny(...STAFF_WRITES);

            renderComponent();

            // StaffTable hides the per-row edit IconButton entirely
            expect(screen.queryAllByLabelText(/edit/i)).toHaveLength(0);
        });

        test('given no staff CREATE bit, when a read-only viewer deep-links /add, then the bounce to the list is requested', async () => {
            deny(...STAFF_WRITES);
            setupAddMode();

            renderComponent();

            await waitFor(() => {
                expect(mockNavigate).toHaveBeenCalledWith('/admin/staff', {replace: true});
            });
        });

        test('given no staff CREATE bit, when deep-linked to /add, then the add form is not rendered', () => {
            deny(...STAFF_WRITES);
            setupAddMode();

            renderComponent();

            expect(screen.queryByText('Add User')).not.toBeInTheDocument();
        });

        test('given no staff UPDATE bit, when a read-only viewer deep-links an edit URL, then the bounce to the list is requested', async () => {
            deny(...STAFF_WRITES);
            setupEditMode('user-1');

            renderComponent();

            await waitFor(() => {
                expect(mockNavigate).toHaveBeenCalledWith('/admin/staff', {replace: true});
            });
        });

        test('given no staff UPDATE bit, when deep-linked to an edit URL, then the edit form is not rendered', () => {
            deny(...STAFF_WRITES);
            setupEditMode('user-1');

            renderComponent();

            expect(screen.queryByText('Edit User')).not.toBeInTheDocument();
        });

        test('given no staff DELETE bit, when edit mode is deep-linked, then the delete action is hidden', () => {
            deny(PermissionAction.DELETE);
            setupEditMode('user-1');

            renderComponent();

            // The form is still open — UPDATE is granted
            expect(screen.getByText('Edit User')).toBeInTheDocument();
            expect(screen.queryByRole('button', {name: /^delete$/i})).not.toBeInTheDocument();
        });

        test('given only the staff UPDATE bit, when the list renders, then edit survives but Add User stays hidden', () => {
            deny(PermissionAction.CREATE, PermissionAction.DELETE);

            renderComponent();

            expect(screen.queryByRole('button', {name: /add user/i, hidden: true})).not.toBeInTheDocument();
            expect(screen.getAllByLabelText(/edit/i).length).toBeGreaterThan(0);
        });

        test('given only the staff CREATE bit, when the list renders, then Add User survives but row edit stays hidden', () => {
            deny(PermissionAction.UPDATE, PermissionAction.DELETE);

            renderComponent();

            expect(screen.getByRole('button', {name: /add user/i})).toBeInTheDocument();
            expect(screen.queryAllByLabelText(/edit/i)).toHaveLength(0);
        });

        test('given no staff UPDATE bit, when a details URL is opened, then the details view still renders', () => {
            deny(...STAFF_WRITES);
            setupDetailsMode('user-1');

            renderComponent();

            // READ is intact — the viewer may inspect a user, just not change it
            expect(screen.queryByText('Edit User')).not.toBeInTheDocument();
            expect(within(screen.getByRole('dialog')).getByText('maria@luminus.org')).toBeInTheDocument();
        });

        test('given no staff write bits, when a details URL is opened, then no bounce to the list is requested', async () => {
            deny(...STAFF_WRITES);
            setupDetailsMode('user-1');

            renderComponent();

            await waitFor(() => {
                expect(mockNavigate).not.toHaveBeenCalled();
            });
        });

        test('given all staff write bits, when the list renders, then every affordance is present', () => {
            renderComponent();

            expect(screen.getByRole('button', {name: /add user/i})).toBeInTheDocument();
            expect(screen.getAllByLabelText(/edit/i).length).toBeGreaterThan(0);
        });

        // The responsive card list is a separate render path from the table, so
        // the write affordances must be withheld on both.
        function withMobileViewport(run: () => void) {
            const original = window.matchMedia;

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

            try {
                run();
            } finally {
                Object.defineProperty(window, 'matchMedia', {writable: true, value: original});
            }
        }

        test('given no staff UPDATE bit on mobile, when a card is tapped, then it opens details, not edit', () => {
            deny(PermissionAction.UPDATE, PermissionAction.DELETE);

            withMobileViewport(() => {
                renderComponent();

                // The card list replaces the table, so no per-row edit button exists
                expect(screen.queryByLabelText(/edit/i)).not.toBeInTheDocument();

                fireEvent.click(screen.getByText('Maria Schmidt'));

                expect(mockNavigate).toHaveBeenCalledWith('/admin/staff/user-1/details');
                expect(mockNavigate).not.toHaveBeenCalledWith('/admin/staff/user-1/edit');
            });
        });

        test('given the staff UPDATE bit on mobile, when a card is tapped, then it opens edit', () => {
            deny(PermissionAction.CREATE, PermissionAction.DELETE);

            withMobileViewport(() => {
                renderComponent();

                fireEvent.click(screen.getByText('Maria Schmidt'));

                expect(mockNavigate).toHaveBeenCalledWith('/admin/staff/user-1/edit');
            });
        });
    });

    // ── Mobile filter bottom sheet (<sm) ──

    describe('mobile filter bottom sheet', () => {
        async function openSheet(): Promise<HTMLElement> {
            fireEvent.click(screen.getByTestId('staff-filters-open'));

            return screen.findByTestId('staff-filters-sheet');
        }

        test('given a mobile viewport, when the list renders, then only the Filters trigger and one Add User action remain', async () => {
            await withMobileFiltersViewport(() => {
                renderComponent();

                // GIVEN the mobile header tools
                // WHEN the list renders
                // THEN the only filter bar belongs to the (closed) sheet, not the header
                const filterBars = screen.queryAllByTestId('staff-filters');
                expect(filterBars).toHaveLength(1);
                expect(filterBars[0].closest('[data-testid="staff-filters-sheet"]')).not.toBeNull();
                expect(screen.getAllByPlaceholderText('Search users...')).toHaveLength(1);

                const trigger = screen.getByTestId('staff-filters-open');
                const label = within(trigger).getByText('Filters');
                const labelBox = label.parentElement as HTMLElement;

                expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
                expect(trigger).toHaveAttribute('aria-expanded', 'false');
                expect(trigger).toHaveStyle({height: '44px', borderRadius: '16px', justifyContent: 'space-between'});
                expect(labelBox).toHaveStyle({textAlign: 'left', minWidth: 0});
                expect(within(trigger).queryByText('•')).not.toBeInTheDocument();
                expect(within(trigger).queryByText('Search, role and venue')).not.toBeInTheDocument();
                expect(trigger.querySelectorAll('svg')).toHaveLength(2);
                expect(screen.getAllByRole('button', {name: /add user/i, hidden: true})).toHaveLength(1);
                expect(screen.getAllByLabelText('Menu')).toHaveLength(1);
            });
        });

        test('given no CREATE bit on mobile, when the sheet opens, then Add User is absent from both surfaces', async () => {
            mockGate.revoked.add(`staff:${PermissionAction.CREATE}`);

            await withMobileFiltersViewport(async () => {
                renderComponent();

                expect(screen.getByTestId('staff-filters-open')).toBeInTheDocument();
                expect(screen.queryByRole('button', {name: /add user/i, hidden: true})).not.toBeInTheDocument();

                const sheet = await openSheet();
                expect(within(sheet).queryByRole('button', {name: /add user/i})).not.toBeInTheDocument();
            });
        });

        test('given the sheet instance, then Venue and Role share one inline row with no Add User', async () => {
            await withMobileFiltersViewport(async () => {
                renderComponent();
                // The Drawer keeps its content mounted while closed; there must still be only one row.
                expect(screen.getAllByTestId('staff-filter-row')).toHaveLength(1);

                await openSheet();
                const row = screen.getByTestId('staff-filter-row');
                expect(row).toHaveStyle({flexDirection: 'row'});
                const sheetSelects = within(row).getAllByRole('combobox');
                expect(sheetSelects).toHaveLength(2);
                expect(sheetSelects.map((select) => select.tagName)).toEqual(['SELECT', 'SELECT']);
                expect(within(row).getByTestId('staff-venue-filter')).toBe(sheetSelects[0]);
                expect(within(row).getByTestId('staff-role-filter')).toBe(sheetSelects[1]);
                expect(within(row).queryByRole('button', {name: /add user/i, hidden: true})).not.toBeInTheDocument();
                expect(screen.queryByText('Refine by')).not.toBeInTheDocument();
            });
        });

        test('given a mobile viewport, when Filters is tapped, then the sheet holds all filters and no Add User action', async () => {
            await withMobileFiltersViewport(async () => {
                renderComponent();

                const sheet = await openSheet();

                // GIVEN the opened sheet
                // THEN its own copy of the shared filters is the only mounted one
                expect(screen.getByTestId('staff-filters-open')).toHaveAttribute('aria-expanded', 'true');
                expect(screen.getAllByTestId('staff-filters')).toHaveLength(1);
                expect(screen.getAllByTestId('search-input')).toHaveLength(1);
                expect(within(sheet).getByRole('heading', {name: 'Staff Filters'})).toBeInTheDocument();
                expect(within(sheet).queryByText('Role and venue apply instantly. Press Enter to search.')).not.toBeInTheDocument();
                expect(within(sheet).getByPlaceholderText('Search users...')).toBeInTheDocument();
                const sheetSelects = within(sheet).getAllByRole('combobox');
                expect(sheetSelects).toHaveLength(2);
                expect(within(sheet).getByTestId('staff-venue-filter')).toHaveAttribute('id', 'staff-venue-filter');
                expect(within(sheet).getByTestId('staff-role-filter')).toHaveAttribute('id', 'staff-role-filter');
                expect(within(sheet).queryByRole('listbox')).not.toBeInTheDocument();
                expect(within(sheet).queryByRole('button', {name: /add user/i})).not.toBeInTheDocument();
            });
        });

        test('given a typed search that filters immediately, when the list updates, then the trigger stays label-only', async () => {
            await withMobileFiltersViewport(async () => {
                renderComponent();
                const trigger = screen.getByTestId('staff-filters-open');
                const sheet = await openSheet();
                const search = within(sheet).getByPlaceholderText('Search users...');

                fireEvent.change(search, {target: {value: 'Maria'}});
                expect(screen.queryByText('John Weber')).not.toBeInTheDocument();
                expect(within(trigger).getByText('Filters')).toBeInTheDocument();
                expect(within(trigger).queryByText('Filters •')).not.toBeInTheDocument();
            });
        });

        test('given no applied search, when a role is selected in the sheet, then the trigger stays label-only', async () => {
            await withMobileFiltersViewport(async () => {
                renderComponent();
                const trigger = screen.getByTestId('staff-filters-open');
                const sheet = await openSheet();

                fireEvent.change(within(sheet).getByTestId('staff-role-filter'), {target: {value: 'manager'}});

                expect(within(trigger).getByText('Filters')).toBeInTheDocument();
                expect(within(trigger).queryByText('•')).not.toBeInTheDocument();
            });
        });

        test('given a search entered in the sheet, when typed, then the page list filters immediately', async () => {
            await withMobileFiltersViewport(async () => {
                renderComponent();
                const sheet = await openSheet();
                const search = within(sheet).getByPlaceholderText('Search users...');

                fireEvent.change(search, {target: {value: 'Maria'}});

                expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
                expect(screen.queryByText('John Weber')).not.toBeInTheDocument();
            });
        });

        test('given the mobile sheet, when search text is typed without Enter, then the list filters immediately and the trigger stays label-only', async () => {
            await withMobileFiltersViewport(async () => {
                renderComponent();
                const trigger = screen.getByTestId('staff-filters-open');
                const sheet = await openSheet();

                fireEvent.change(within(sheet).getByPlaceholderText('Search users...'), {target: {value: 'Maria'}});

                expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
                expect(screen.queryByText('John Weber')).not.toBeInTheDocument();
                expect(within(trigger).getByText('Filters')).toBeInTheDocument();
                expect(within(trigger).queryByText('•')).not.toBeInTheDocument();
            });
        });

        test('given role and venue controls in the sheet, when changed, then page filter state updates immediately', async () => {
            await withMobileFiltersViewport(async () => {
                renderComponent();
                const sheet = await openSheet();
                const roleSelect = within(sheet).getByTestId('staff-role-filter');
                const venueSelect = within(sheet).getByTestId('staff-venue-filter');

                // Default venue is current (venue-1). Role filter still applies.
                fireEvent.change(roleSelect, {target: {value: 'manager'}});
                expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
                expect(screen.queryByText('Mike Torres')).not.toBeInTheDocument();

                // Clearing role keeps the venue default in effect.
                fireEvent.change(roleSelect, {target: {value: ''}});
                expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
                expect(screen.getByText('Mike Torres')).toBeInTheDocument();
                expect(screen.queryByText('John Weber')).not.toBeInTheDocument();

                // User can switch venue explicitly.
                fireEvent.change(venueSelect, {target: {value: 'venue-2'}});
                expect(screen.getByText('John Weber')).toBeInTheDocument();
                expect(screen.queryByText('Maria Schmidt')).not.toBeInTheDocument();
            });
        });

        test('given an open sheet, when the close control or backdrop is used, then the sheet closes', async () => {
            await withMobileFiltersViewport(async () => {
                renderComponent();
                const sheet = await openSheet();

                fireEvent.click(within(sheet).getByRole('button', {name: 'Close filters'}));
                // MUI keeps the paper mounted through the close transition; the
                // modal root reports the hidden state (same assertion as Analytics).
                await waitFor(() => expect(sheet.closest('[role="presentation"]')).toHaveAttribute('aria-hidden', 'true'));
                expect(screen.getByTestId('staff-filters-open')).toHaveAttribute('aria-expanded', 'false');

                await openSheet();
                const backdrop = document.querySelector('.MuiBackdrop-root');
                expect(backdrop).not.toBeNull();
                fireEvent.click(backdrop as Element);
                await waitFor(() => expect(sheet.closest('[role="presentation"]')).toHaveAttribute('aria-hidden', 'true'));
                expect(screen.getByTestId('staff-filters-open')).toHaveAttribute('aria-expanded', 'false');
            });
        });

        test('given an open sheet, then its dialog exposes the visible title as its accessible name', async () => {
            await withMobileFiltersViewport(async () => {
                renderComponent();
                const sheet = await openSheet();

                const dialog = screen.getByRole('dialog');
                expect(dialog).toBe(sheet);
                expect(dialog).toHaveAccessibleName('Staff Filters');
            });
        });

        test('given an open sheet, when Escape is pressed, then the sheet closes and aria-expanded resets', async () => {
            await withMobileFiltersViewport(async () => {
                renderComponent();
                const sheet = await openSheet();
                expect(screen.getByTestId('staff-filters-open')).toHaveAttribute('aria-expanded', 'true');

                fireEvent.keyDown(sheet, {key: 'Escape'});

                await waitFor(() => expect(sheet.closest('[role="presentation"]')).toHaveAttribute('aria-hidden', 'true'));
                expect(screen.getByTestId('staff-filters-open')).toHaveAttribute('aria-expanded', 'false');
            });
        });

        test('given an open sheet, when Escape is pressed, then focus returns to the Filters trigger', async () => {
            await withMobileFiltersViewport(async () => {
                renderComponent();
                const trigger = screen.getByTestId('staff-filters-open');
                act(() => trigger.focus());
                expect(trigger).toHaveFocus();

                const sheet = await openSheet();
                fireEvent.keyDown(sheet, {key: 'Escape'});

                await waitFor(() => expect(trigger).toHaveFocus());
            });
        });

        test('given an open sheet, when the viewport crosses sm and returns, then the sheet stays closed', async () => {
            await withToggleableViewport(async (setMobile) => {
                renderComponent();
                await openSheet();
                expect(screen.getByTestId('staff-filters-open')).toHaveAttribute('aria-expanded', 'true');

                act(() => setMobile(false));
                await waitFor(() => expect(screen.queryByTestId('staff-filters-open')).not.toBeInTheDocument());
                expect(screen.queryByTestId('staff-filters-sheet')).not.toBeInTheDocument();

                act(() => setMobile(true));
                await waitFor(() => expect(screen.getByTestId('staff-filters-open')).toHaveAttribute('aria-expanded', 'false'));
                // The remounted drawer is closed — no exposed dialog, no focus trap.
                expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

                expect(await openSheet()).toBeInTheDocument();
            });
        });

        test('given an sm+ viewport, when the list renders, then the original filter bar is the only filter UI', () => {
            renderComponent();

            expect(screen.getByTestId('staff-filters')).toBeInTheDocument();
            expect(screen.queryByTestId('staff-filters-open')).not.toBeInTheDocument();
            expect(screen.queryByTestId('staff-filters-sheet')).not.toBeInTheDocument();
            expect(screen.queryByTestId('staff-venue-filter')).not.toBeInTheDocument();
            expect(screen.queryByTestId('staff-role-filter')).not.toBeInTheDocument();

            // Desktop is frozen: MUI comboboxes with listbox menus, both Add User actions, no native selects.
            expect(screen.getAllByRole('combobox')).toHaveLength(2);
            expect(document.querySelectorAll('select')).toHaveLength(0);
            expect(screen.getAllByText('Add User')).toHaveLength(2);
            fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
            expect(screen.getByRole('listbox')).toBeInTheDocument();
        });

        test('given no CREATE bit at sm+, when the list renders, then the desktop Add User action stays hidden', () => {
            mockGate.revoked.add(`staff:${PermissionAction.CREATE}`);

            renderComponent();

            expect(screen.queryByRole('button', {name: /add user/i, hidden: true})).not.toBeInTheDocument();
            expect(screen.getByTestId('staff-filters')).toBeInTheDocument();
        });
    });

    // ── Pagination (10 users per page) ──

    describe('pagination', () => {
        beforeEach(() => {
            // Pagination cases assert total-row counts across the full list.
            // Default venue scope is "current venue" (venue-1), which would
            // hide the even-numbered venue-2 fixtures; use no-current-venue so
            // the fallback is "All venues" and the counts remain deterministic.
            mockUseActiveVenue.mockReturnValue(activeVenue({
                id: undefined,
                name: undefined,
                venues: [
                    venueScope('venue-1', 'Luminus Vienna'),
                    venueScope('venue-2', 'Luminus Downtown'),
                    venueScope('venue-3', 'Luminus Rooftop'),
                ],
                venuesResolved: true,
            }));
        });

        function makeUsers(count: number) {
            return Array.from({length: count}, (_, index) => ({
                ...mockUsers[index % mockUsers.length],
                id: `page-user-${index + 1}`,
                firstName: `Page${index + 1}`,
                lastName: 'User',
                email: `page${index + 1}@luminus.org`,
                venueIds: index % 2 === 0 ? ['venue-1'] : ['venue-2'],
            }));
        }

        function setStaff(users: ReturnType<typeof makeUsers>): void {
            mockUseUsersByOrganization.mockReturnValue({
                data: users,
                isLoading: false,
                isError: false,
            });
        }

        function setUsers(count: number): void {
            setStaff(makeUsers(count));
        }

        test('hides pagination at 10 or fewer users', () => {
            setUsers(10);
            renderComponent();

            expect(screen.queryByRole('navigation', {name: 'Staff pagination'})).not.toBeInTheDocument();
            expect(screen.getByText('Page1 User')).toBeInTheDocument();
            expect(screen.getByText('Page10 User')).toBeInTheDocument();
            expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(11);
            expect(screen.getByText('Manage users · 10 users')).toBeInTheDocument();
        });

        test('shows pagination at 11 users and pages to the second page', () => {
            setUsers(11);
            renderComponent();

            const pagination = screen.getByRole('navigation', {name: 'Staff pagination'});
            expect(within(pagination).getByRole('button', {name: 'page 1'})).toHaveAttribute('aria-current', 'page');
            expect(screen.getByText('Page1 User')).toBeInTheDocument();
            expect(screen.getByText('Page10 User')).toBeInTheDocument();
            expect(screen.queryByText('Page11 User')).not.toBeInTheDocument();
            expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(11);
            expect(screen.getByText('Manage users · 11 users')).toBeInTheDocument();

            fireEvent.click(within(pagination).getByRole('button', {name: 'Go to page 2'}));

            expect(screen.queryByText('Page1 User')).not.toBeInTheDocument();
            expect(screen.getByText('Page11 User')).toBeInTheDocument();
            expect(within(pagination).getByRole('button', {name: 'page 2'})).toHaveAttribute('aria-current', 'page');
        });

        test('renders exactly ten desktop rows on page 2 of twenty users', () => {
            setUsers(20);
            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

            expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(11);
            expect(screen.queryByText('Page10 User')).not.toBeInTheDocument();
            expect(screen.getByText('Page11 User')).toBeInTheDocument();
            expect(screen.getByText('Page20 User')).toBeInTheDocument();
        });

        test('clamps a stale page into range during render when the user list shrinks', () => {
            setUsers(25);
            const {rerender} = renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));
            expect(screen.getByText('Page21 User')).toBeInTheDocument();

            setUsers(11);
            rerender(
                <MemoryRouter>
                    <ThemeProvider>
                        <StaffPage />
                    </ThemeProvider>
                </MemoryRouter>
            );

            expect(screen.getByText('Page11 User')).toBeInTheDocument();
            expect(screen.queryByText('Page21 User')).not.toBeInTheDocument();
            const pagination = screen.getByRole('navigation', {name: 'Staff pagination'});
            expect(within(pagination).getByRole('button', {name: 'page 2'})).toHaveAttribute('aria-current', 'page');
        });

        test('resets to page 1 when the desktop search is typed and cleared', () => {
            setUsers(11);
            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

            const search = screen.getByPlaceholderText('Search users...');
            fireEvent.change(search, {target: {value: 'Page11'}});

            expect(screen.getByText('Page11 User')).toBeInTheDocument();
            expect(screen.queryByText('Page1 User')).not.toBeInTheDocument();
            expect(screen.queryByRole('navigation', {name: 'Staff pagination'})).not.toBeInTheDocument();

            fireEvent.click(within(screen.getByTestId('staff-filters')).getByRole('button', {name: 'Clear search', hidden: true}));

            expect(search).toHaveValue('');
            expect(screen.getByText('Page1 User')).toBeInTheDocument();
            expect(screen.queryByText('Page11 User')).not.toBeInTheDocument();
            expect(screen.getByRole('navigation', {name: 'Staff pagination'})).toBeInTheDocument();
        });

        test('resets to page 1 when the mobile sheet search is typed and cleared', async () => {
            setUsers(11);

            await withMobileFiltersViewport(async () => {
                renderComponent();
                fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));
                fireEvent.click(screen.getByTestId('staff-filters-open'));
                const sheet = await screen.findByTestId('staff-filters-sheet');
                const search = within(sheet).getByPlaceholderText('Search users...');

                fireEvent.change(search, {target: {value: 'Page11'}});

                expect(screen.getByText('Page11 User')).toBeInTheDocument();
                expect(screen.queryByText('Page1 User')).not.toBeInTheDocument();
                expect(screen.queryByRole('navigation', {name: 'Staff pagination'})).not.toBeInTheDocument();

                fireEvent.click(within(sheet).getByRole('button', {name: 'Clear search', hidden: true}));

                expect(search).toHaveValue('');
                expect(screen.getByText('Page1 User')).toBeInTheDocument();
                expect(screen.queryByText('Page11 User')).not.toBeInTheDocument();
                // The open sheet hides background landmarks from the accessibility
                // tree; the navigation is present behind it once the clear restores all users.
                expect(screen.getByRole('navigation', {name: 'Staff pagination', hidden: true})).toBeInTheDocument();
            });
        });

        test('resets to page 1 when the role filter changes', () => {
            setUsers(12);
            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));
            fireEvent.mouseDown(screen.getAllByRole('combobox')[1]);
            fireEvent.click(within(screen.getByRole('listbox')).getByText('Manager'));

            expect(screen.getByText('Page1 User')).toBeInTheDocument();
            expect(screen.getByText('Page6 User')).toBeInTheDocument();
            expect(screen.queryByText('Page11 User')).not.toBeInTheDocument();
            expect(screen.queryByRole('navigation', {name: 'Staff pagination'})).not.toBeInTheDocument();
        });

        test('resets to page 1 when the venue filter changes', () => {
            setUsers(12);
            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));
            fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
            fireEvent.click(within(screen.getByRole('listbox')).getByText('Luminus Vienna'));

            expect(screen.getByText('Page1 User')).toBeInTheDocument();
            expect(screen.queryByText('Page2 User')).not.toBeInTheDocument();
            // The alternating venue fixture puts Page11 on venue-1, but Page12
            // is venue-2 and must drop out of the six filtered users.
            expect(screen.queryByText('Page12 User')).not.toBeInTheDocument();
            expect(screen.queryByRole('navigation', {name: 'Staff pagination'})).not.toBeInTheDocument();
        });

        test('resets to page 1 when the role filter still yields multiple pages', () => {
            // 30 users → page 3 holds Page21…Page30. The Manager filter keeps 15
            // users (2 pages), so the render-time clamp alone would land on page 2
            // (Page11…Page15) instead of page 1. This asserts the reset itself.
            setStaff(
                makeUsers(30).map((member, index) => ({
                    ...member,
                    role: (index < 15 ? 'manager' : 'staff') as UserRole,
                }))
            );
            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));
            expect(screen.getByText('Page21 User')).toBeInTheDocument();

            fireEvent.mouseDown(screen.getAllByRole('combobox')[1]);
            fireEvent.click(within(screen.getByRole('listbox')).getByText('Manager'));

            const pagination = screen.getByRole('navigation', {name: 'Staff pagination'});
            expect(within(pagination).getByRole('button', {name: 'page 1'})).toHaveAttribute('aria-current', 'page');
            expect(screen.getByText('Page1 User')).toBeInTheDocument();
            expect(screen.getByText('Page10 User')).toBeInTheDocument();
            // Only the reset shows the first 10 matches; clamp-to-page-2 would
            // show Page11…Page15 and hide Page1.
            expect(screen.queryByText('Page11 User')).not.toBeInTheDocument();
            expect(screen.queryByText('Page15 User')).not.toBeInTheDocument();
            // The header still reports the full, unfiltered collection.
            expect(screen.getByText('Manage users · 30 users')).toBeInTheDocument();
        });

        test('resets to page 1 when the venue filter still yields multiple pages', () => {
            // 30 users with alternating venues → page 3; venue-1 keeps 15 users
            // (2 pages). Without setPage(1), the clamp would show the second page
            // of those matches (Page21…Page29), not page 1.
            setUsers(30);
            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));
            expect(screen.getByText('Page21 User')).toBeInTheDocument();

            fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
            fireEvent.click(within(screen.getByRole('listbox')).getByText('Luminus Vienna'));

            const pagination = screen.getByRole('navigation', {name: 'Staff pagination'});
            expect(within(pagination).getByRole('button', {name: 'page 1'})).toHaveAttribute('aria-current', 'page');
            // venue-1 holds the odd-indexed users, so page 1 ends at Page19.
            expect(screen.getByText('Page1 User')).toBeInTheDocument();
            expect(screen.getByText('Page19 User')).toBeInTheDocument();
            expect(screen.queryByText('Page21 User')).not.toBeInTheDocument();
            expect(screen.getByText('Manage users · 30 users')).toBeInTheDocument();
        });

        test('shows ten mobile cards per page and no table', async () => {
            setUsers(11);

            await withMobileFiltersViewport(() => {
                renderComponent();

                expect(screen.queryByRole('table')).not.toBeInTheDocument();
                expect(screen.getAllByText(/^Page\d+ User$/)).toHaveLength(10);
                expect(screen.getAllByRole('button', {name: /view details/i})).toHaveLength(10);

                fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

                expect(screen.getAllByText(/^Page\d+ User$/)).toHaveLength(1);
                expect(screen.getByText('Page11 User')).toBeInTheDocument();
            });
        });

        test('keeps the desktop StaffTable with ten rows per page', () => {
            setUsers(11);
            renderComponent();

            expect(screen.getByRole('table')).toBeInTheDocument();
            expect(screen.queryByRole('button', {name: /view details/i})).not.toBeInTheDocument();
            expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(11);

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

            expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2);
        });

        test('keeps page 2 when dialogs open and close through the real router', async () => {
            function expectPage2Current(): void {
                const pagination = screen.getByRole('navigation', {name: 'Staff pagination'});
                expect(within(pagination).getByRole('button', {name: 'page 2'})).toHaveAttribute('aria-current', 'page');
                expect(screen.getByText('Page11 User')).toBeInTheDocument();
                expect(screen.queryByText('Page1 User')).not.toBeInTheDocument();
            }

            setUsers(11);

            try {
                renderWithRealRouter();
                fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));
                expectPage2Current();

                // Real navigation: /admin/staff → /admin/staff/add → /admin/staff
                fireEvent.click(screen.getByRole('button', {name: /add user/i}));
                const addDialog = await screen.findByRole('dialog', {name: /create new user/i});
                fireEvent.click(within(addDialog).getByText('Cancel'));
                await waitFor(() => expect(screen.queryByRole('dialog', {name: /create new user/i})).not.toBeInTheDocument());
                expectPage2Current();

                // Real navigation: /admin/staff → /admin/staff/page-user-11/edit → /admin/staff
                fireEvent.click(screen.getByLabelText(/edit/i));
                const editDialog = await screen.findByRole('dialog', {name: /edit user/i});
                fireEvent.click(within(editDialog).getByText('Cancel'));
                await waitFor(() => expect(screen.queryByRole('dialog', {name: /edit user/i})).not.toBeInTheDocument());
                expectPage2Current();
            } finally {
                mockRouter.useRealRouting = false;
            }
        }, 15000);
    });
});
