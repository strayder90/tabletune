import React from 'react';
import {render, screen} from '@testing-library/react';
import type {Timestamp} from 'firebase/firestore';
import {Provider} from 'react-redux';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import type {Venue} from '@/types/firestore';
import VenuesPage from '@modules/venues/pages/VenuesPage';
import {login} from '@redux/authentication/AuthenticationSlice';
import {store} from '@redux/store';
import {ThemeProvider} from '@utils/mui';

const mockUseVenuesQuery = vi.hoisted(() => vi.fn());
const mockUseSelectVenue = vi.hoisted(() => vi.fn());
const mockUseCreateVenue = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));

const mockUseUpdateVenue = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));

const mockUseDeleteVenue = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));

vi.mock('@modules/venues/hooks/useVenuesQuery', () => ({
    useVenuesQuery: mockUseVenuesQuery,
}));

vi.mock('@modules/venues/hooks/useSelectVenue', () => ({
    useSelectVenue: mockUseSelectVenue,
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useCreateVenue: mockUseCreateVenue,
    useUpdateVenue: mockUseUpdateVenue,
    useDeleteVenue: mockUseDeleteVenue,
}));

const mockUser = {uid: 'user-1', email: 'test@example.com', displayName: 'Test User'};

function renderComponent() {
    store.dispatch(login(mockUser));

    return render(
        <Provider store={store}>
            <ThemeProvider>
                <VenuesPage />
            </ThemeProvider>
        </Provider>
    );
}

describe('VenuesPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('renders loading state', () => {
        mockUseVenuesQuery.mockReturnValue({
            venues: undefined,
            isLoading: true,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        const {container} = renderComponent();

        expect(container.querySelector('[class*="MuiSkeleton"]')).toBeInTheDocument();
    });

    test('renders error state', () => {
        mockUseVenuesQuery.mockReturnValue({
            venues: undefined,
            isLoading: false,
            error: new Error('Failed to load'),
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        renderComponent();

        expect(screen.getByText('Error loading venues')).toBeInTheDocument();
    });

    test('renders empty state when no venues', () => {
        mockUseVenuesQuery.mockReturnValue({
            venues: [],
            isLoading: false,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        renderComponent();

        expect(screen.getByText('No venue created yet')).toBeInTheDocument();
    });

    test('renders venues list with header', () => {
        const mockVenues: Venue[] = [
            {
                id: 'v1',
                name: 'Club A',
                type: 'nightclub',
                address: '123 Main St',
                ownerId: 'user-1',
                createdAt: {toDate: () => new Date()} as unknown as Timestamp,
                updatedAt: {toDate: () => new Date()} as unknown as Timestamp,
            },
            {
                id: 'v2',
                name: 'Restaurant B',
                type: 'restaurant',
                address: '456 Oak Ave',
                ownerId: 'user-1',
                createdAt: {toDate: () => new Date()} as unknown as Timestamp,
                updatedAt: {toDate: () => new Date()} as unknown as Timestamp,
            },
        ];

        mockUseVenuesQuery.mockReturnValue({
            venues: mockVenues,
            isLoading: false,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        renderComponent();

        expect(screen.getByText('Venues')).toBeInTheDocument();
        expect(screen.getByText(/2 venues/)).toBeInTheDocument();
        // Both should be present (in table and card)
        expect(screen.getAllByText('Club A').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Restaurant B').length).toBeGreaterThan(0);
    });

    test('renders table on desktop', () => {
        const mockVenues: Venue[] = [
            {
                id: 'v1',
                name: 'Club A',
                type: 'nightclub',
                address: '123 Main St',
                ownerId: 'user-1',
                createdAt: {toDate: () => new Date()} as unknown as Timestamp,
                updatedAt: {toDate: () => new Date()} as unknown as Timestamp,
            },
        ];

        mockUseVenuesQuery.mockReturnValue({
            venues: mockVenues,
            isLoading: false,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        const {container} = renderComponent();

        expect(container.querySelector('table')).toBeInTheDocument();
    });

    test('renders cards on mobile', () => {
        const mockVenues: Venue[] = [
            {
                id: 'v1',
                name: 'Club A',
                type: 'nightclub',
                address: '123 Main St',
                ownerId: 'user-1',
                createdAt: {toDate: () => new Date()} as unknown as Timestamp,
                updatedAt: {toDate: () => new Date()} as unknown as Timestamp,
            },
        ];

        mockUseVenuesQuery.mockReturnValue({
            venues: mockVenues,
            isLoading: false,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        const {container} = renderComponent();

        // Grid component should exist for mobile cards
        expect(container.querySelector('[class*="MuiGrid"]')).toBeInTheDocument();
    });
});
