import React from 'react';
import {render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {Provider} from 'react-redux';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import type {Venue} from '@/types/firestore';
import VenuesPage from '@modules/venues/pages/VenuesPage';
import {login} from '@redux/authentication/AuthenticationSlice';
import {completeStep} from '@redux/venue/VenueSlice';
import {store} from '@redux/store';
import {ThemeProvider} from '@utils/mui';
import {formatDateTime} from '@utils/date-utils';

const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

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

const mockUseCreateFloorMap = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));

vi.mock('@/hooks/floors.hooks', () => ({
    useCreateFloorMap: mockUseCreateFloorMap,
}));

const mockUser = {uid: 'user-1', email: 'test@example.com', displayName: 'Test User'};

function renderComponent() {
    store.dispatch(login(mockUser));

    return render(
        <MemoryRouter>
            <Provider store={store}>
                <QueryClientProvider client={queryClient}>
                    <ThemeProvider>
                        <VenuesPage />
                    </ThemeProvider>
                </QueryClientProvider>
            </Provider>
        </MemoryRouter>
    );
}

function renderComponentWithOnboardingComplete() {
    store.dispatch(login(mockUser));
    [1, 2, 3, 4].forEach(n => store.dispatch(completeStep(n)));

    return render(
        <MemoryRouter>
            <Provider store={store}>
                <QueryClientProvider client={queryClient}>
                    <ThemeProvider>
                        <VenuesPage />
                    </ThemeProvider>
                </QueryClientProvider>
            </Provider>
        </MemoryRouter>
    );
}

describe('VenuesPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // Reset venue state between tests
        store.dispatch({type: 'venue/setCompletedSteps', payload: []});
        store.dispatch({type: 'venue/setHasVenues', payload: null});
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

        expect(screen.getByText('Welcome to TableTune!')).toBeInTheDocument();
    });

    test('renders venues list with header', () => {
        const mockVenues: Venue[] = [
            {
                id: 'v1',
                name: 'Club A',
                type: 'nightclub',
                address: '123 Main St',
                ownerId: 'user-1',
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-18T10:00:00Z',
            },
            {
                id: 'v2',
                name: 'Restaurant B',
                type: 'restaurant',
                address: '456 Oak Ave',
                ownerId: 'user-1',
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-18T10:00:00Z',
            },
        ];

        mockUseVenuesQuery.mockReturnValue({
            venues: mockVenues,
            isLoading: false,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        renderComponentWithOnboardingComplete();

        expect(screen.getByText('Venues')).toBeInTheDocument();
        expect(screen.getByText(/2 venues/)).toBeInTheDocument();
        // Both should be present (in table and card)
        expect(screen.getAllByText('Club A').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Restaurant B').length).toBeGreaterThan(0);
        // ISO createdAt flows through the shared formatter (self-computed, timezone-safe)
        expect(screen.getAllByText(formatDateTime('2026-06-18T10:00:00Z')).length).toBeGreaterThan(0);
    });

    test('renders table on desktop', () => {
        const mockVenues: Venue[] = [
            {
                id: 'v1',
                name: 'Club A',
                type: 'nightclub',
                address: '123 Main St',
                ownerId: 'user-1',
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-18T10:00:00Z',
            },
        ];

        mockUseVenuesQuery.mockReturnValue({
            venues: mockVenues,
            isLoading: false,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        const {container} = renderComponentWithOnboardingComplete();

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
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-18T10:00:00Z',
            },
        ];

        mockUseVenuesQuery.mockReturnValue({
            venues: mockVenues,
            isLoading: false,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        const {container} = renderComponentWithOnboardingComplete();

        // Grid component should exist for mobile cards
        expect(container.querySelector('[class*="MuiGrid"]')).toBeInTheDocument();
    });
});
