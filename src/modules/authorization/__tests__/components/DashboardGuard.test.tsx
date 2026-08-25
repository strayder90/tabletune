import React from 'react';
import {render, screen} from '@testing-library/react';
import {Provider} from 'react-redux';
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';
import {afterEach, describe, expect, test} from 'vitest';

import DashboardGuard from '@modules/authorization/components/DashboardGuard';
import {clearVenue, selectVenue, setCompletedSteps} from '@redux/venue/VenueSlice';
import {store} from '@redux/store';

// Probe renders the location state the guard attached to the redirect so the
// replace-navigation contract (state.from preserved) is observable in the DOM.
function OnboardingProbe() {
    const location = useLocation();
    const from = (location.state as {from?: {pathname?: string}} | null)?.from?.pathname;

    return <div>Onboarding Content{from ? `|from:${from}` : ''}</div>;
}

function renderWithGuard(initialEntries: string[] = ['/dashboard']) {
    return render(
        <Provider store={store}>
            <MemoryRouter initialEntries={initialEntries}>
                <Routes>
                    <Route element={<DashboardGuard />}>
                        <Route path='/dashboard' element={<div>Dashboard Content</div>} />
                    </Route>
                    <Route path='/venues' element={<div>Venues Content</div>} />
                    <Route path='/onboarding' element={<OnboardingProbe />} />
                </Routes>
            </MemoryRouter>
        </Provider>
    );
}

describe('DashboardGuard', () => {
    afterEach(() => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([]));
    });

    test('redirects to /onboarding when no venue selected and onboarding incomplete', () => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([1]));

        renderWithGuard();

        expect(screen.getByText(/^Onboarding Content/)).toBeInTheDocument();
        expect(screen.queryByText('Dashboard Content')).not.toBeInTheDocument();
        expect(screen.queryByText('Venues Content')).not.toBeInTheDocument();

        // Replace navigation carries the originating location for post-login bounce-back
        expect(screen.getByText('Onboarding Content|from:/dashboard')).toBeInTheDocument();
    });

    test('redirects to /venues when no venue selected and all onboarding steps completed', () => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([1, 2, 3, 4]));

        renderWithGuard();

        expect(screen.getByText('Venues Content')).toBeInTheDocument();
        expect(screen.queryByText('Dashboard Content')).not.toBeInTheDocument();
        expect(screen.queryByText('Onboarding Content')).not.toBeInTheDocument();
    });

    // Condition-order regression pin: the incomplete-onboarding branch must not
    // hijack users who already picked a venue.
    test('renders children when venue is selected even when onboarding is incomplete', () => {
        store.dispatch(selectVenue('venue-123'));
        store.dispatch(setCompletedSteps([1]));

        renderWithGuard();

        expect(screen.getByText('Dashboard Content')).toBeInTheDocument();
        expect(screen.queryByText('Venues Content')).not.toBeInTheDocument();
        expect(screen.queryByText(/Onboarding Content/)).not.toBeInTheDocument();
    });
});
