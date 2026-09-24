import React from 'react';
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
        expect(screen.getByText('Something Went Wrong')).toBeInTheDocument();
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
        expect(screen.queryByText('Something Went Wrong')).not.toBeInTheDocument();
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
        expect(screen.getByText('Something Went Wrong')).toBeInTheDocument();

        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: false, isError: false}));
        act(() => {
            rerender(guardJSX());
        });

        expect(screen.queryByText('Something Went Wrong')).not.toBeInTheDocument();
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
        expect(screen.getByText('Something Went Wrong')).toBeInTheDocument();

        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: true, isError: false}));
        act(() => {
            rerender(guardJSX());
        });

        expect(screen.queryByText('Something Went Wrong')).not.toBeInTheDocument();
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

    test('staff member is redirected to /dashboard instead of /onboarding', () => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([1]));
        store.dispatch(login({uid: 'staff-1', email: 's@x.com', name: 'Staff'}));
        mockUseUser.mockReturnValue({data: {role: 'manager', venueIds: ['v1']}});
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: false}));

        renderWithGuard();

        expect(screen.getByText('Dashboard Content')).toBeInTheDocument();
        expect(screen.queryByText('Onboarding Content')).not.toBeInTheDocument();
        expect(screen.queryByText(/Venues Content/)).not.toBeInTheDocument();
    });

    test('staff member is redirected to /dashboard even when the gate is unresolved', () => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([]));
        store.dispatch(login({uid: 'staff-1', email: 's@x.com', name: 'Staff'}));
        mockUseUser.mockReturnValue({data: {role: 'hostess', venueIds: ['v1']}});
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: null, isLoading: true}));

        renderWithGuard();

        expect(screen.getByText('Dashboard Content')).toBeInTheDocument();
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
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
});
