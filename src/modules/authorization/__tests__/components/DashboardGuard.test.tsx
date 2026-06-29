import React from 'react';
import {render, screen} from '@testing-library/react';
import {Provider} from 'react-redux';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {afterEach, describe, expect, test} from 'vitest';

import DashboardGuard from '@modules/authorization/components/DashboardGuard';
import {clearVenue, selectVenue} from '@redux/venue/VenueSlice';
import {store} from '@redux/store';

function renderWithGuard(initialEntries: string[] = ['/dashboard']) {
    return render(
        <Provider store={store}>
            <MemoryRouter initialEntries={initialEntries}>
                <Routes>
                    <Route element={<DashboardGuard />}>
                        <Route path='/dashboard' element={<div>Dashboard Content</div>} />
                    </Route>
                    <Route path='/venues' element={<div>Venues Selection</div>} />
                </Routes>
            </MemoryRouter>
        </Provider>
    );
}

describe('DashboardGuard', () => {
    afterEach(() => {
        store.dispatch(clearVenue());
    });

    test('redirects to /venues when no venue selected', () => {
        store.dispatch(clearVenue());
        renderWithGuard();
        expect(screen.getByText('Venues Selection')).toBeInTheDocument();
        expect(screen.queryByText('Dashboard Content')).not.toBeInTheDocument();
    });

    test('renders children when venue is selected', () => {
        store.dispatch(selectVenue('venue-123'));
        renderWithGuard();
        expect(screen.getByText('Dashboard Content')).toBeInTheDocument();
        expect(screen.queryByText('Venues Selection')).not.toBeInTheDocument();
    });
});
