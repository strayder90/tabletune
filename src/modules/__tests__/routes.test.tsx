import React, {Suspense} from 'react';
import {MemoryRouter, useLocation, useRoutes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, render, screen} from '@testing-library/react';
import {Provider} from 'react-redux';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {login, logout} from '@redux/authentication/AuthenticationSlice';
import {store} from '@redux/store';
import {RoutesConfig} from '@modules/routes';
import {createDenyAllGate, createPermissionGate} from '@/testing/permissionGate';
import {PermissionAction} from '@/utils/permission';

const mockUsePermissionGate = vi.hoisted(() => vi.fn());
const mockUseReservation = vi.hoisted(() => vi.fn());
const mockUseEvent = vi.hoisted(() => vi.fn());

// The route tree is a data structure of REAL guards (AuthorizationGuard →
// OnboardingGuard / DashboardGuard → PermissionGuard); only the leaf pages and
// the heavy dashboard shell are stubbed, so the guard matrix stays honest
// while each test lands on an identifiable page stub.
vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: mockUsePermissionGate,
}));

// The reservations visibility guard is a non-blocking pass-through while its
// detail/event reads are pending. Overriding only those two hooks keeps every
// unrelated route test off real Firestore and stops the guard from redirecting
// on an unresolved reservation; the rest of each module stays real so the
// import surface used by other pages is intact.
vi.mock('@/hooks/reservations.hooks', async () => {
    const actual = await vi.importActual<typeof import('@/hooks/reservations.hooks')>('@/hooks/reservations.hooks');

    return {
        ...actual,
        useReservation: mockUseReservation,
    };
});

vi.mock('@/hooks/events.hooks', async () => {
    const actual = await vi.importActual<typeof import('@/hooks/events.hooks')>('@/hooks/events.hooks');

    return {
        ...actual,
        useEvent: mockUseEvent,
    };
});

vi.mock('@/hooks/users.hooks', async () => {
    const actual = await vi.importActual<typeof import('@/hooks/users.hooks')>('@/hooks/users.hooks');

    return {
        ...actual,
        // A team-level profile: DashboardGuard/OnboardingGuard treat
        // manager/hostess/staff as org-assigned staff and skip the
        // owner-centric onboarding flow.
        useUser: () => ({data: {role: 'manager'}}),
    };
});

vi.mock('@modules/authorization/hooks/useOnboardingGate', () => ({
    useOnboardingGate: () => ({
        hasVenues: true,
        venues: [],
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
    }),
}));

vi.mock('@modules/dashboard/layout/DashboardLayout', async () => {
    const {Outlet} = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');

    return {
        default: function MockDashboardLayout(): React.JSX.Element {
            return <Outlet />;
        },
    };
});

vi.mock('@modules/authorization/pages/AuthorizationPage', () => ({
    default: function MockAuthorizationPage(): React.JSX.Element {
        return <div>Sign In Page</div>;
    },
}));

vi.mock('@modules/dashboard/pages/Dashboard', () => ({
    default: function MockDashboard(): React.JSX.Element {
        return <div>Dashboard Page</div>;
    },
}));

vi.mock('@modules/analytics/pages/AnalyticsPage', () => ({
    default: function MockAnalyticsPage(): React.JSX.Element {
        return <div>Analytics Page</div>;
    },
}));

vi.mock('@modules/permissions/pages/PermissionsPage', () => ({
    default: function MockPermissionsPage(): React.JSX.Element {
        return <div>Permissions Page</div>;
    },
}));

vi.mock('@modules/settings/pages/SettingsPage', () => ({
    default: function MockSettingsPage(): React.JSX.Element {
        return <div>Settings Page</div>;
    },
}));

vi.mock('@modules/settings/pages/AccountSettingsPage', () => ({
    default: function MockAccountSettingsPage(): React.JSX.Element {
        return <div>Account Settings Page</div>;
    },
}));

vi.mock('@modules/settings/pages/SecuritySettingsPage', () => ({
    default: function MockSecuritySettingsPage(): React.JSX.Element {
        return <div>Security Settings Page</div>;
    },
}));

vi.mock('@modules/settings/pages/GeneralSettingsPage', () => ({
    default: function MockGeneralSettingsPage(): React.JSX.Element {
        return <div>General Settings Page</div>;
    },
}));

vi.mock('@modules/settings/pages/BillingPage', () => ({
    default: function MockBillingPage(): React.JSX.Element {
        return <div>Billing Page</div>;
    },
}));

vi.mock('@modules/settings/pages/SupportPage', () => ({
    default: function MockSupportPage(): React.JSX.Element {
        return <div>Support Page</div>;
    },
}));

vi.mock('@modules/reservations/pages/ReservationsPage', () => ({
    default: function MockReservationsPage(): React.JSX.Element {
        return <div>Reservations Page</div>;
    },
}));

/**
 * Mounts the real app route tree the same way `TabletuneRouter` does
 * (`useRoutes(RoutesConfig)`), inside the real Redux store + MemoryRouter.
 * A location probe is rendered alongside so tests can assert on the current
 * URL (e.g. after a `<Navigate replace />`).
 */
function renderRoutes(initialEntries: string[]): void {
    // The reservations visibility guard reads the query cache (read-only), so
    // the route tree needs a QueryClient — scoped to this render.
    const queryClient = new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: 0}},
    });

    function RoutesRenderer(): React.JSX.Element {
        const element = useRoutes(RoutesConfig);

        return <Suspense fallback={null}>{element ?? <div data-testid='empty-routes' />}</Suspense>;
    }

    function LocationProbe(): React.JSX.Element {
        const location = useLocation();

        return <div data-testid='location-probe'>{location.pathname}</div>;
    }

    render(
        <Provider store={store}>
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={initialEntries}>
                    <LocationProbe />
                    <RoutesRenderer />
                </MemoryRouter>
            </QueryClientProvider>
        </Provider>
    );
}

function signIn(): void {
    act(() => {
        store.dispatch(login({uid: 'user-1', email: 'a@b.com', name: 'Alex'}));
    });
}

describe('RoutesConfig route tree', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUsePermissionGate.mockReturnValue(createPermissionGate());
        // Pending (non-settled) reads: the guard renders its outlet, so route
        // tests never depend on reservation/event fetch timing.
        mockUseReservation.mockReturnValue({
            data: undefined,
            isPending: true,
            isSuccess: false,
            isError: false,
        });
        mockUseEvent.mockReturnValue({
            data: undefined,
            isPending: true,
            isSuccess: false,
            isError: false,
        });
        signIn();
    });

    afterEach(() => {
        act(() => {
            store.dispatch(logout());
        });
    });

    // ── Guard matrix row: unauthenticated ──

    test('an unauthenticated deep link is redirected to the sign-in page', async () => {
        act(() => {
            store.dispatch(logout());
        });

        renderRoutes(['/operations/reservations']);

        expect(await screen.findByText('Sign In Page')).toBeInTheDocument();
        expect(screen.queryByText('Reservations Page')).not.toBeInTheDocument();
    });

    // ── Guard matrix row: allowed ──

    test('an allowed user reaches the protected dashboard outlet', async () => {
        renderRoutes(['/dashboard']);

        expect(await screen.findByText('Dashboard Page')).toBeInTheDocument();
    });

    // ── Guard matrix row: denied on a nested update-gated route ──
    //
    // Every entry in the tree is a PermissionGuard WITHOUT `redirectTo` (the
    // tree's doc comment explains why: every bounce target is itself gated).
    // A denial therefore lands on the inline "No access" state — the
    // `redirectTo` branch itself is covered at the PermissionGuard unit level.

    test('a reservations READ-only user is denied an update-gated route', async () => {
        mockUsePermissionGate.mockReturnValue(
            createPermissionGate({
                can: (resource, action) =>
                    resource === 'reservations' && action === PermissionAction.READ,
            })
        );

        renderRoutes(['/operations/reservations/res-1/edit']);

        expect(await screen.findByText('No access')).toBeInTheDocument();
        expect(screen.queryByText('Reservations Page')).not.toBeInTheDocument();
    });

    // ── /admin/roles allow-list matrix (route level) ──

    test('a manager holding roles.manage reaches the roles page', async () => {
        mockUsePermissionGate.mockReturnValue(
            createPermissionGate({userRole: 'manager', hasCapability: (key) => key === 'roles.manage'})
        );

        renderRoutes(['/admin/roles']);

        expect(await screen.findByText('Permissions Page')).toBeInTheDocument();
    });

    test('a manager holding roles.manage reaches the role edit route', async () => {
        mockUsePermissionGate.mockReturnValue(
            createPermissionGate({userRole: 'manager', hasCapability: (key) => key === 'roles.manage'})
        );

        renderRoutes(['/admin/roles/role-1/edit']);

        expect(await screen.findByText('Permissions Page')).toBeInTheDocument();
    });

    test('a staff role holding roles.manage is denied the roles page', async () => {
        mockUsePermissionGate.mockReturnValue(
            createPermissionGate({userRole: 'staff', hasCapability: (key) => key === 'roles.manage'})
        );

        renderRoutes(['/admin/roles']);

        expect(await screen.findByText('No access')).toBeInTheDocument();
        expect(screen.queryByText('Permissions Page')).not.toBeInTheDocument();
    });

    test('a bypass user reaches the roles page regardless of the reported level', async () => {
        mockUsePermissionGate.mockReturnValue(createPermissionGate({isBypass: true, userRole: null}));

        renderRoutes(['/admin/roles']);

        expect(await screen.findByText('Permissions Page')).toBeInTheDocument();
    });

    // ── Analytics capability gate ──

    test('a user holding analytics.view reaches the analytics page', async () => {
        mockUsePermissionGate.mockReturnValue(
            createPermissionGate({hasCapability: (key) => key === 'analytics.view'})
        );

        renderRoutes(['/analytics']);

        expect(await screen.findByText('Analytics Page')).toBeInTheDocument();
    });

    test('a user without analytics.view is denied the analytics page', async () => {
        mockUsePermissionGate.mockReturnValue(createDenyAllGate());

        renderRoutes(['/analytics']);

        expect(await screen.findByText('No access')).toBeInTheDocument();
        expect(screen.queryByText('Analytics Page')).not.toBeInTheDocument();
    });

    // ── Settings hub (deliberately ungated) ──
    //
    // The hub carries no data or action of its own, so it must be reachable by
    // every operator who can open the dashboard — regardless of CRUD bits.

    test('a deny-all user still reaches the ungated settings hub', async () => {
        mockUsePermissionGate.mockReturnValue(createDenyAllGate());

        renderRoutes(['/admin/settings']);

        expect(await screen.findByText('Settings Page')).toBeInTheDocument();
        expect(screen.queryByText('No access')).not.toBeInTheDocument();
    });

    test('a venues READ-only user reaches the ungated settings hub', async () => {
        mockUsePermissionGate.mockReturnValue(
            createPermissionGate({
                can: (resource, action) =>
                    resource === 'venues' && action === PermissionAction.READ,
            })
        );

        renderRoutes(['/admin/settings']);

        expect(await screen.findByText('Settings Page')).toBeInTheDocument();
        expect(screen.queryByText('No access')).not.toBeInTheDocument();
    });

    // ── Settings self-service sub-routes (deliberately ungated) ──
    //
    // Each operator manages their OWN account, so there is no permission bit to
    // check: the three sub-routes must be reachable even by a deny-all role.

    test('a deny-all user still reaches the ungated account settings sub-route', async () => {
        mockUsePermissionGate.mockReturnValue(createDenyAllGate());

        renderRoutes(['/admin/settings/account']);

        expect(await screen.findByText('Account Settings Page')).toBeInTheDocument();
        expect(screen.queryByText('No access')).not.toBeInTheDocument();
    });

    test('a deny-all user still reaches the ungated security settings sub-route', async () => {
        mockUsePermissionGate.mockReturnValue(createDenyAllGate());

        renderRoutes(['/admin/settings/security']);

        expect(await screen.findByText('Security Settings Page')).toBeInTheDocument();
        expect(screen.queryByText('No access')).not.toBeInTheDocument();
    });

    test('a deny-all user still reaches the ungated general settings sub-route', async () => {
        mockUsePermissionGate.mockReturnValue(createDenyAllGate());

        renderRoutes(['/admin/settings/general']);

        expect(await screen.findByText('General Settings Page')).toBeInTheDocument();
        expect(screen.queryByText('No access')).not.toBeInTheDocument();
    });

    test.each(['/pricing', '/admin/settings/pricing', '/admin/settings/billing'])('%s opens pricing for the main owner only', async (path) => {
        mockUsePermissionGate.mockReturnValue(createPermissionGate({userRole: 'venue_owner', isBypass: true, isMainOwner: true}));
        renderRoutes([path]);
        expect(await screen.findByText('Billing Page')).toBeInTheDocument();
        expect(screen.getByTestId('location-probe').textContent).toBe('/pricing');
        cleanup();

        mockUsePermissionGate.mockReturnValue(createPermissionGate({userRole: 'venue_owner', isBypass: true}));
        renderRoutes([path]);
        expect(screen.queryByText('Billing Page')).not.toBeInTheDocument();
        expect(await screen.findByText('No access')).toBeInTheDocument();
    });

    test('a deny-all user still reaches the support page', async () => {
        mockUsePermissionGate.mockReturnValue(createDenyAllGate());

        renderRoutes(['/support']);

        expect(await screen.findByText('Support Page')).toBeInTheDocument();
    });

    test('the legacy /admin/venue URL replaces-redirects to the settings hub', async () => {
        renderRoutes(['/admin/venue']);

        expect(await screen.findByText('Settings Page')).toBeInTheDocument();
        expect(screen.getByTestId('location-probe').textContent).toBe('/admin/settings');
    });

    // ── Wildcard ──

    test('an unknown path is caught by the wildcard and lands on the sign-in page', async () => {
        renderRoutes(['/definitely-not-a-route']);

        expect(await screen.findByText('Sign In Page')).toBeInTheDocument();
    });
});