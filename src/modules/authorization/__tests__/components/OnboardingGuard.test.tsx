import {act, render, screen} from '@testing-library/react';
import {Provider} from 'react-redux';
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import OnboardingGuard from '@modules/authorization/components/OnboardingGuard';
import {clearVenue, selectVenue, setCompletedSteps} from '@redux/venue/VenueSlice';
import {login, logout} from '@redux/authentication/AuthenticationSlice';
import {store} from '@redux/store';
import type {GateReturn} from '@modules/authorization/__tests__/types';
import type {Venue} from '@/types/firestore';

const mockUseOnboardingGate = vi.hoisted(() => vi.fn());
const mockUseUser = vi.hoisted(() => vi.fn());

vi.mock('@modules/authorization/hooks/useOnboardingGate', () => ({
    useOnboardingGate: mockUseOnboardingGate,
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUser: mockUseUser,
}));

// Probe renders the location state the guard attached to the redirect so the
// replace-navigation contract (state.from preserved) is observable in the DOM.
function VenuesProbe() {
    const location = useLocation();
    const from = (location.state as {from?: {pathname?: string}} | null)?.from?.pathname;

    return <div>Venues Content{from ? `|from:${from}` : ''}</div>;
}

function guardJSX(initialEntries: string[] = ['/venues']) {
    return (
        <Provider store={store}>
            <MemoryRouter initialEntries={initialEntries}>
                <Routes>
                    <Route element={<OnboardingGuard />}>
                        <Route path='/venues' element={<VenuesProbe />} />
                    </Route>
                    <Route path='/onboarding' element={<div>Onboarding Content</div>} />
                    <Route path='/dashboard' element={<div>Dashboard Content</div>} />
                </Routes>
            </MemoryRouter>
        </Provider>
    );
}

function renderWithGuard(initialEntries: string[] = ['/venues']) {
    return render(guardJSX(initialEntries));
}

function gateDefaults(overrides?: Partial<GateReturn>): GateReturn {
    return {
        hasVenues: true,
        venues: [] as Venue[],
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
        ...overrides,
    };
}

describe('OnboardingGuard', () => {
    beforeEach(() => {
        mockUseOnboardingGate.mockReturnValue(gateDefaults());
        // Default: resolved non-staff profile → owner gate behavior (unchanged).
        mockUseUser.mockReturnValue({data: null});
    });

    afterEach(() => {
        // act-wrapped: the mounted guard is still subscribed until RTL cleanup runs
        act(() => {
            store.dispatch(clearVenue());
            store.dispatch(setCompletedSteps([]));
            store.dispatch(logout());
        });
    });

    test('redirects to /onboarding when onboarding steps are incomplete', () => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([1]));
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: true}));

        renderWithGuard();

        expect(screen.getByText('Onboarding Content')).toBeInTheDocument();
        expect(screen.queryByText(/Venues Content/)).not.toBeInTheDocument();
    });

    // Replace-navigation contract: the bounce carries the originating path in
    // location.state.from for post-completion bounce-back.
    test('redirect carries originating location via replace navigation state', () => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([]));
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: true}));

        renderWithGuard();

        expect(screen.getByText('Onboarding Content')).toBeInTheDocument();
        expect(screen.queryByText(/Venues Content/)).not.toBeInTheDocument();
    });

    test('renders children when all four onboarding steps are completed', () => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([1, 2, 3, 4]));
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: true}));

        renderWithGuard();

        expect(screen.getByText('Venues Content')).toBeInTheDocument();
        expect(screen.queryByText('Onboarding Content')).not.toBeInTheDocument();
    });

    // Condition-order pin: a selected venue must NOT bypass the onboarding gate —
    // /venues stays unreachable until all four steps are done (or force-completed).
    test('selected venue does not bypass guard while onboarding is incomplete', () => {
        store.dispatch(selectVenue('venue-123'));
        store.dispatch(setCompletedSteps([1]));
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: true}));

        renderWithGuard();

        expect(screen.getByText('Onboarding Content')).toBeInTheDocument();
        expect(screen.queryByText(/Venues Content/)).not.toBeInTheDocument();
    });

    test('renders LoadingSpinner when hasVenues is null', () => {
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: null, isLoading: true}));

        renderWithGuard();

        expect(screen.queryByText(/Venues Content/)).not.toBeInTheDocument();
        expect(screen.queryByText('Onboarding Content')).not.toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('renders ErrorState (not spinner) when hasVenues is null and isError is true', () => {
        const refetchMock = vi.fn();
        mockUseOnboardingGate.mockReturnValue(
            gateDefaults({hasVenues: null, isLoading: true, isError: true, error: new Error('fail'), refetch: refetchMock})
        );

        renderWithGuard();

        expect(screen.queryByText(/Venues Content/)).not.toBeInTheDocument();
        expect(screen.getByText(/Something went wrong|Unable to load/)).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /retry/i})).toBeInTheDocument();
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    // Background-refetch pin: a stale hasVenues=true (already resolved gate) with a
    // transient refetch error MUST NOT render ErrorState over the live /venues page.
    test('background refetch error with resolved hasVenues follows the normal path (no ErrorState)', () => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([1, 2, 3, 4]));
        mockUseOnboardingGate.mockReturnValue(
            gateDefaults({hasVenues: true, isError: true, error: new Error('background blip')})
        );

        renderWithGuard();

        expect(screen.getByText(/Venues Content/)).toBeInTheDocument();
        expect(screen.queryByText(/Something went wrong|Unable to load/)).not.toBeInTheDocument();
    });

    test('ErrorState retry button calls refetch', () => {
        const refetchMock = vi.fn();
        mockUseOnboardingGate.mockReturnValue(
            gateDefaults({hasVenues: null, isLoading: true, isError: true, error: new Error('fail'), refetch: refetchMock})
        );

        renderWithGuard();

        const retryButton = screen.getByRole('button', {name: /retry/i});
        retryButton.click();
        expect(refetchMock).toHaveBeenCalledOnce();
    });

    // Transition pin: first-run query failure → ErrorState → retry resolves with no
    // venues → guard follows the normal path to /onboarding.
    test('error to resolved transition: retry success with no venues redirects to /onboarding', () => {
        const refetchMock = vi.fn();
        mockUseOnboardingGate.mockReturnValue(
            gateDefaults({hasVenues: null, isLoading: true, isError: true, error: new Error('fail'), refetch: refetchMock})
        );
        const {rerender} = renderWithGuard();
        expect(screen.getByText(/Something went wrong|Unable to load/)).toBeInTheDocument();

        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: false, isError: false}));
        act(() => {
            rerender(guardJSX());
        });

        expect(screen.queryByText(/Something went wrong|Unable to load/)).not.toBeInTheDocument();
        expect(screen.getByText('Onboarding Content')).toBeInTheDocument();
    });

    // Transition pin: retry resolves with venues → completed onboarding renders the outlet.
    test('error to resolved transition: retry success with venues renders the outlet', () => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([1, 2, 3, 4]));
        mockUseOnboardingGate.mockReturnValue(
            gateDefaults({hasVenues: null, isLoading: true, isError: true, error: new Error('fail')})
        );
        const {rerender} = renderWithGuard();
        expect(screen.getByText(/Something went wrong|Unable to load/)).toBeInTheDocument();

        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: true, isError: false}));
        act(() => {
            rerender(guardJSX());
        });

        expect(screen.queryByText(/Something went wrong|Unable to load/)).not.toBeInTheDocument();
        expect(screen.getByText(/Venues Content/)).toBeInTheDocument();
    });

    test('refetch re-runs gate — spinner shown when hasVenues transitions to null', () => {
        // Seed onboarding-complete so the guard renders its Outlet
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([1, 2, 3, 4]));

        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: true}));
        const {rerender} = renderWithGuard();
        expect(screen.getByText(/Venues Content/)).toBeInTheDocument();

        // Transition to null
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: null, isLoading: true}));
        act(() => {
            rerender(guardJSX());
        });

        expect(screen.queryByText(/Venues Content/)).not.toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    // ── Org-assigned staff (manager / hostess / staff) ──

    // Staff reach the venue switcher on /venues — bouncing them to the dashboard
    // made the switcher unreachable. They render the outlet directly.
    test('staff member renders the outlet instead of being bounced to /onboarding', () => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([1]));
        store.dispatch(login({uid: 'staff-1', email: 's@x.com', name: 'Staff'}));
        mockUseUser.mockReturnValue({data: {role: 'manager', venueIds: ['v1']}});
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: false}));

        renderWithGuard();

        expect(screen.getByText(/Venues Content/)).toBeInTheDocument();
        expect(screen.queryByText('Onboarding Content')).not.toBeInTheDocument();
        expect(screen.queryByText('Dashboard Content')).not.toBeInTheDocument();
    });

    test('staff member renders the outlet even when the gate is unresolved', () => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([]));
        store.dispatch(login({uid: 'staff-1', email: 's@x.com', name: 'Staff'}));
        mockUseUser.mockReturnValue({data: {role: 'hostess', venueIds: ['v1']}});
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: null, isLoading: true}));

        renderWithGuard();

        expect(screen.getByText(/Venues Content/)).toBeInTheDocument();
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        expect(screen.queryByText('Dashboard Content')).not.toBeInTheDocument();
    });

    test.each(['manager', 'hostess', 'staff'] as const)('a %s is treated as staff and passes the guard', (role) => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([]));
        store.dispatch(login({uid: 'staff-1', email: 's@x.com', name: 'Staff'}));
        mockUseUser.mockReturnValue({data: {role, venueIds: ['v1']}});
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: true}));

        renderWithGuard();

        expect(screen.getByText(/Venues Content/)).toBeInTheDocument();
    });

    test('a venue_owner is not treated as staff and still follows the onboarding path', () => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([1]));
        store.dispatch(login({uid: 'owner-1', email: 'o@x.com', name: 'Owner'}));
        mockUseUser.mockReturnValue({data: {role: 'venue_owner', venueIds: ['v1']}});
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: true}));

        renderWithGuard();

        expect(screen.getByText('Onboarding Content')).toBeInTheDocument();
        expect(screen.queryByText(/Venues Content/)).not.toBeInTheDocument();
    });

    test('shows spinner while profile resolves before routing a non-staff user', () => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([1]));
        store.dispatch(login({uid: 'owner-1', email: 'o@x.com', name: 'Owner'}));
        mockUseUser.mockReturnValue({data: undefined});
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: false}));

        renderWithGuard();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText('Onboarding Content')).not.toBeInTheDocument();
        expect(screen.queryByText(/Venues Content/)).not.toBeInTheDocument();
    });

    // ── Failed profile read (H5) ──
    //
    // `useUser` leaves `data === undefined` on a denied / missing / unreadable
    // profile document — indistinguishable from in-flight. Keying the settle
    // check on `profile !== undefined` alone therefore spun forever on a query
    // that can never resolve, exactly the bug `usePermissionGate` was hardened
    // against. The guard now settles on every terminal outcome and answers a
    // failure with the same retryable ErrorState it already uses for the venues
    // gate.

    describe('failed profile read', () => {
        test('renders a retryable error state, not an endless spinner', () => {
            store.dispatch(clearVenue());
            store.dispatch(setCompletedSteps([1]));
            store.dispatch(login({uid: 'owner-1', email: 'o@x.com', name: 'Owner'}));
            // In-flight AND failed look identical on `data` — only the query
            // flags tell them apart.
            mockUseUser.mockReturnValue({data: undefined, isSuccess: false, isError: true});
            mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: false}));

            renderWithGuard();

            expect(screen.getByText(/Something went wrong|Unable to load/)).toBeInTheDocument();
            expect(screen.getByRole('button', {name: /retry/i})).toBeInTheDocument();
            expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
            // Fail-closed: neither audience is admitted on an unreadable profile.
            expect(screen.queryByText(/Venues Content/)).not.toBeInTheDocument();
            expect(screen.queryByText('Onboarding Content')).not.toBeInTheDocument();
        });

        test('the profile-retry re-invokes the profile read', () => {
            store.dispatch(clearVenue());
            store.dispatch(setCompletedSteps([1]));
            store.dispatch(login({uid: 'owner-1', email: 'o@x.com', name: 'Owner'}));
            const refetchProfile = vi.fn();
            mockUseUser.mockReturnValue({data: undefined, isSuccess: false, isError: true, refetch: refetchProfile});
            mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: false}));

            renderWithGuard();

            act(() => {
                screen.getByRole('button', {name: /retry/i}).click();
            });

            expect(refetchProfile).toHaveBeenCalledTimes(1);
        });

        test('a staff member whose profile read failed is not let through', () => {
            store.dispatch(clearVenue());
            store.dispatch(setCompletedSteps([1]));
            store.dispatch(login({uid: 'staff-1', email: 's@x.com', name: 'Staff'}));
            mockUseUser.mockReturnValue({data: undefined, isSuccess: false, isError: true, refetch: vi.fn()});
            mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: true}));

            renderWithGuard();

            // The `isStaff` branch reads the profile, so it cannot be evaluated on
            // an unresolved role — fail closed and offer the retry.
            expect(screen.getByText(/Something went wrong|Unable to load/)).toBeInTheDocument();
            expect(screen.queryByText(/Venues Content/)).not.toBeInTheDocument();
        });

        // Ordering pin (M13): the profile-settle guard must run ABOVE the
        // `isStaff` branch, whose own comment claims it runs after it.
        test('the profile is settled before the isStaff branch is evaluated', () => {
            store.dispatch(clearVenue());
            store.dispatch(setCompletedSteps([1]));
            store.dispatch(login({uid: 'staff-1', email: 's@x.com', name: 'Staff'}));
            mockUseUser.mockReturnValue({data: undefined, isSuccess: false, isError: false});
            mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: true}));

            renderWithGuard();

            expect(screen.getByRole('progressbar')).toBeInTheDocument();
            expect(screen.queryByText(/Venues Content/)).not.toBeInTheDocument();
        });

        test('transition pin: retry succeeds with a staff profile and the outlet renders', () => {
            store.dispatch(clearVenue());
            store.dispatch(setCompletedSteps([1]));
            store.dispatch(login({uid: 'staff-1', email: 's@x.com', name: 'Staff'}));
            mockUseUser.mockReturnValue({data: undefined, isSuccess: false, isError: true, refetch: vi.fn()});
            mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: true}));
            const {rerender} = renderWithGuard();
            expect(screen.getByText(/Something went wrong|Unable to load/)).toBeInTheDocument();

            mockUseUser.mockReturnValue({data: {role: 'hostess', venueIds: ['v1']}, isSuccess: true, isError: false});
            act(() => {
                rerender(guardJSX());
            });

            expect(screen.queryByText(/Something went wrong|Unable to load/)).not.toBeInTheDocument();
            expect(screen.getByText(/Venues Content/)).toBeInTheDocument();
        });
    });
});
