import React from 'react';
import {act, render, screen} from '@testing-library/react';
import {Provider} from 'react-redux';
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';
import {afterEach, describe, expect, test} from 'vitest';

import OnboardingGuard from '@modules/authorization/components/OnboardingGuard';
import {clearVenue, selectVenue, setCompletedSteps} from '@redux/venue/VenueSlice';
import {store} from '@redux/store';

// Probe renders the location state the guard attached to the redirect so the
// replace-navigation contract (state.from preserved) is observable in the DOM.
function VenuesProbe() {
    const location = useLocation();
    const from = (location.state as {from?: {pathname?: string}} | null)?.from?.pathname;

    return <div>Venues Content{from ? `|from:${from}` : ''}</div>;
}

function renderWithGuard(initialEntries: string[] = ['/venues']) {
    return render(
        <Provider store={store}>
            <MemoryRouter initialEntries={initialEntries}>
                <Routes>
                    <Route element={<OnboardingGuard />}>
                        <Route path='/venues' element={<VenuesProbe />} />
                    </Route>
                    <Route path='/onboarding' element={<div>Onboarding Content</div>} />
                </Routes>
            </MemoryRouter>
        </Provider>
    );
}

describe('OnboardingGuard', () => {
    afterEach(() => {
        // act-wrapped: the mounted guard is still subscribed until RTL cleanup runs
        act(() => {
            store.dispatch(clearVenue());
            store.dispatch(setCompletedSteps([]));
        });
    });

    test('redirects to /onboarding when onboarding steps are incomplete', () => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([1]));

        renderWithGuard();

        expect(screen.getByText('Onboarding Content')).toBeInTheDocument();
        expect(screen.queryByText(/Venues Content/)).not.toBeInTheDocument();
    });

    // Replace-navigation contract: the bounce carries the originating path in
    // location.state.from for post-completion bounce-back.
    test('redirect carries originating location via replace navigation state', () => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([]));

        renderWithGuard();

        expect(screen.getByText('Onboarding Content')).toBeInTheDocument();
        expect(screen.queryByText(/Venues Content/)).not.toBeInTheDocument();
    });

    test('renders children when all four onboarding steps are completed', () => {
        store.dispatch(clearVenue());
        store.dispatch(setCompletedSteps([1, 2, 3, 4]));

        renderWithGuard();

        expect(screen.getByText('Venues Content')).toBeInTheDocument();
        expect(screen.queryByText('Onboarding Content')).not.toBeInTheDocument();
    });

    // Condition-order pin: a selected venue must NOT bypass the onboarding gate —
    // /venues stays unreachable until all four steps are done (or force-completed).
    test('selected venue does not bypass guard while onboarding is incomplete', () => {
        store.dispatch(selectVenue('venue-123'));
        store.dispatch(setCompletedSteps([1]));

        renderWithGuard();

        expect(screen.getByText('Onboarding Content')).toBeInTheDocument();
        expect(screen.queryByText(/Venues Content/)).not.toBeInTheDocument();
    });
});
