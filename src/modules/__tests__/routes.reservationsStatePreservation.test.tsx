import React, {Suspense} from 'react';
import {MemoryRouter, useLocation, useRoutes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {Provider} from 'react-redux';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {login, logout} from '@redux/authentication/AuthenticationSlice';
import {store} from '@redux/store';
import {RoutesConfig} from '@modules/routes';
import {createPermissionGate} from '@/testing/permissionGate';
import {PermissionAction} from '@/utils/permission';
import type {Event, Reservation} from '@/types/firestore';

const mockUsePermissionGate = vi.hoisted(() => vi.fn());
const mockUseReservation = vi.hoisted(() => vi.fn());
const mockUseEvent = vi.hoisted(() => vi.fn());
const mockUseEventVisibility = vi.hoisted(() => vi.fn());
const mountTracker = vi.hoisted(() => ({count: 0}));

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: mockUsePermissionGate,
}));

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

vi.mock('@/hooks/useEventVisibility', () => ({
    useEventVisibility: mockUseEventVisibility,
}));

vi.mock('@/hooks/users.hooks', async () => {
    const actual = await vi.importActual<typeof import('@/hooks/users.hooks')>('@/hooks/users.hooks');

    return {
        ...actual,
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

// Stateful stand-in for the real page: it tracks how many times it MOUNTS (so a
// remount on list↔details is observable) and keeps typed, page-local state.
vi.mock('@modules/reservations/pages/ReservationsPage', async () => {
    const ReactModule = await vi.importActual<typeof import('react')>('react');
    const {useLayoutEffect, useState} = ReactModule;
    const router = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
    const {useLocation, useNavigate} = router;

    return {
        default: function MockReservationsPage(): React.JSX.Element {
            const location = useLocation();
            const navigate = useNavigate();
            const [value, setValue] = useState('');

            // Counts together with the first drawing. `useEffect` may still wait when `findBy…` has already found the page.
            useLayoutEffect(() => {
                mountTracker.count += 1;
            }, []);

            const isDetailsRoute = location.pathname.endsWith('/details');
            const isEditRoute = location.pathname.endsWith('/edit');
            const isAddRoute = location.pathname.endsWith('/add');

            return (
                <div>
                    <input
                        aria-label='page-local state'
                        value={value}
                        onChange={(event) => setValue(event.target.value)}
                    />
                    <button
                        type='button'
                        onClick={() => navigate('/operations/reservations/res-1/details')}
                    >
                        open details
                    </button>
                    <button type='button' onClick={() => navigate('/operations/reservations/add')}>open the new booking form</button>
                    <button type='button' onClick={() => navigate('/operations/reservations/res-1/edit')}>open the edit form</button>
                    <button type='button' onClick={() => navigate('/operations/reservations')}>back to the list</button>
                    <span>{isDetailsRoute ? 'details modal' : isEditRoute ? 'edit modal' : isAddRoute ? 'add modal' : 'list'}</span>
                </div>
            );
        },
    };
});

const reservation: Reservation = {
    id: 'res-1',
    organizationId: 'org-1',
    venueId: 'venue-1',
    eventId: 'evt-1',
    guestId: 'guest-1',
    tableId: null,
    status: 'confirmed',
    guestsCount: 2,
    deposit: 0,
    depositCurrency: 'USD',
    notes: '',
    date: '2026-12-13',
    time: '20:00',
    tag: null,
    reservedBy: 'user-1',
    createdAt: '2026-12-13T00:00:00.000Z',
    updatedAt: '2026-12-13T00:00:00.000Z',
    createdBy: 'user-1',
};

const event: Event = {
    id: 'evt-1',
    organizationId: 'org-1',
    venueId: 'venue-1',
    name: 'Event',
    description: '',
    startDate: '2026-12-13',
    endDate: '2026-12-13',
    floorMapSnapshotId: null,
    status: 'confirmed',
    createdAt: '2026-12-13T00:00:00.000Z',
    updatedAt: '2026-12-13T00:00:00.000Z',
};

const settledReservation = {data: reservation, isPending: false, isSuccess: true, isError: false};
const settledEvent = {data: event, isPending: false, isSuccess: true, isError: false};
// `isLoading` is included so the OLD blocking guard (which keys on it) shows its
// spinner; the fixed guard ignores `isLoading` and only trusts success/error.
const pendingReservation = {
    data: undefined,
    isLoading: true,
    isPending: true,
    isSuccess: false,
    isError: false,
};
const pendingEvent = {
    data: undefined,
    isLoading: true,
    isPending: true,
    isSuccess: false,
    isError: false,
};

function renderRoutes(initialEntries: string[]): void {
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

describe('reservations routes — state preservation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mountTracker.count = 0;
        mockUsePermissionGate.mockReturnValue(createPermissionGate());
        mockUseEventVisibility.mockReturnValue({hidesDrafts: false, isResolved: true});
        mockUseReservation.mockReturnValue(settledReservation);
        mockUseEvent.mockReturnValue(settledEvent);
        signIn();
    });

    afterEach(() => {
        act(() => {
            store.dispatch(logout());
        });
    });

    test('list → details does not remount the page and preserves its local state', async () => {
        renderRoutes(['/operations/reservations']);

        await screen.findByRole('button', {name: 'open details'});
        expect(mountTracker.count).toBe(1);

        fireEvent.change(screen.getByLabelText('page-local state'), {target: {value: 'kept'}});
        expect(screen.getByLabelText('page-local state')).toHaveValue('kept');

        fireEvent.click(screen.getByRole('button', {name: 'open details'}));

        expect(await screen.findByText('details modal')).toBeInTheDocument();
        expect(mountTracker.count).toBe(1);
        expect(screen.getByLabelText('page-local state')).toHaveValue('kept');
    });

    test.each([['open the new booking form', 'add modal'], ['open the edit form', 'edit modal']])(
        '%s and close it: the list keeps its search and page', async (button, dialog) => {
            renderRoutes(['/operations/reservations']);
            fireEvent.change(await screen.findByLabelText('page-local state'), {target: {value: 'kept'}});

            fireEvent.click(screen.getByRole('button', {name: button}));
            expect(await screen.findByText(dialog)).toBeInTheDocument();

            fireEvent.click(screen.getByRole('button', {name: 'back to the list'}));
            expect(await screen.findByText('list')).toBeInTheDocument();
            expect(screen.getByLabelText('page-local state')).toHaveValue('kept');
            expect(mountTracker.count).toBe(1);
        }
    );

    test('does not blank the page while the reservation/event detail reads resolve', async () => {
        mockUseReservation.mockReturnValue(pendingReservation);
        mockUseEvent.mockReturnValue(pendingEvent);

        renderRoutes(['/operations/reservations']);

        fireEvent.click(await screen.findByRole('button', {name: 'open details'}));

        expect(screen.getByLabelText('page-local state')).toBeInTheDocument();
        expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument();
    });

    test('a hidden draft event still redirects details to the reservations list', async () => {
        mockUseEventVisibility.mockReturnValue({hidesDrafts: true, isResolved: true});
        mockUseEvent.mockReturnValue({data: null, isPending: false, isSuccess: true, isError: false});

        renderRoutes(['/operations/reservations/res-1/details']);

        await waitFor(() => expect(screen.getByTestId('location-probe')).toHaveTextContent(/^\/operations\/reservations$/));
    });

    test('the update-gated edit route is still reachable without a blocking spinner', async () => {
        renderRoutes(['/operations/reservations/res-1/edit']);

        expect(await screen.findByText('edit modal')).toBeInTheDocument();
        expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument();
    });

    test.each([
        ['CREATE', '/operations/reservations/add'], ['CREATE', '/operations/reservations/add/'], ['CREATE', '/Operations/Reservations/ADD'],
        ['UPDATE', '/operations/reservations/res-1/edit'], ['UPDATE', '/operations/reservations/res-1/edit/'],
    ] as const)('somebody with everything but %s is denied %s', async (missing, path) => {
        mockUsePermissionGate.mockReturnValue(
            createPermissionGate({
                can: (resource, action) => resource === 'reservations' && action !== PermissionAction[missing],
            })
        );

        renderRoutes([path]);

        expect(await screen.findByText('No access')).toBeInTheDocument();
        expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('page-local state')).not.toBeInTheDocument();
    });
});
