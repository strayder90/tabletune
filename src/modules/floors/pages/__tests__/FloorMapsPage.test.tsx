import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {Provider} from 'react-redux';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import type {OnboardingFloorMap} from '@/types/firestore';
import FloorMapsPage from '@modules/floors/pages/FloorMapsPage';
import {login} from '@redux/authentication/AuthenticationSlice';
import {store} from '@redux/store';
import {ThemeProvider} from '@utils/mui';

const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

const mockUseFloorMapsByOwner = vi.hoisted(() => vi.fn());
const mockUseCreateFloorMap = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));
const mockUseUpdateFloorMap = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));
const mockUseDeleteFloorMap = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));
const mockUseUser = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/floors.hooks', () => ({
    useFloorMapsByOwner: mockUseFloorMapsByOwner,
    useCreateFloorMap: mockUseCreateFloorMap,
    useUpdateFloorMap: mockUseUpdateFloorMap,
    useDeleteFloorMap: mockUseDeleteFloorMap,
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUser: mockUseUser,
}));

const mockUser = {uid: 'user-1', email: 'test@example.com', name: 'Test User'};

function renderComponent() {
    store.dispatch(login(mockUser));

    return render(
        <MemoryRouter>
            <Provider store={store}>
                <QueryClientProvider client={queryClient}>
                    <ThemeProvider>
                        <FloorMapsPage />
                    </ThemeProvider>
                </QueryClientProvider>
            </Provider>
        </MemoryRouter>
    );
}

describe('FloorMapsPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseUser.mockReturnValue({data: null});
    });

    test('renders loading state', () => {
        mockUseFloorMapsByOwner.mockReturnValue({
            data: undefined,
            isLoading: true,
            error: null,
        });

        const {container} = renderComponent();

        expect(container.querySelector('.MuiLinearProgress-root')).toBeInTheDocument();
    });

    test('renders error state', () => {
        mockUseFloorMapsByOwner.mockReturnValue({
            data: undefined,
            isLoading: false,
            error: new Error('Failed to load'),
        });

        renderComponent();

        expect(screen.getByText('Error loading floor maps')).toBeInTheDocument();
    });

    test('renders empty state when no floor maps', () => {
        mockUseFloorMapsByOwner.mockReturnValue({
            data: [],
            isLoading: false,
            error: null,
        });

        renderComponent();

        expect(screen.getByText('No floor maps yet')).toBeInTheDocument();
        expect(screen.getByText('Floor Maps')).toBeInTheDocument();
    });

    test('renders floor maps list with header and count', () => {
        const mockData: OnboardingFloorMap[] = [
            {
                id: 'f1',
                name: 'Main Floor',
                ownerId: 'user-1',
                venueId: null,
                createdAt: '18/06/2026',
                updatedAt: '18/06/2026',
                hasBeenUpdated: false,
                createdBy: 'user-1',
                updatedBy: 'user-1',
            },
            {
                id: 'f2',
                name: 'VIP Lounge',
                ownerId: 'user-1',
                venueId: null,
                createdAt: '18/06/2026',
                updatedAt: '18/06/2026',
                hasBeenUpdated: false,
                createdBy: 'user-1',
                updatedBy: 'user-1',
            },
        ];

        mockUseFloorMapsByOwner.mockReturnValue({
            data: mockData,
            isLoading: false,
            error: null,
        });

        renderComponent();

        expect(screen.getByText('Floor Maps')).toBeInTheDocument();
        expect(screen.getByText('2 floor maps')).toBeInTheDocument();
        expect(screen.getByText('Main Floor')).toBeInTheDocument();
        expect(screen.getByText('VIP Lounge')).toBeInTheDocument();
    });

    test('renders table with floor maps', () => {
        const mockData: OnboardingFloorMap[] = [
            {
                id: 'f1',
                name: 'Main Floor',
                ownerId: 'user-1',
                venueId: null,
                createdAt: '18/06/2026',
                updatedAt: '18/06/2026',
                hasBeenUpdated: false,
                createdBy: 'user-1',
                updatedBy: 'user-1',
            },
        ];

        mockUseFloorMapsByOwner.mockReturnValue({
            data: mockData,
            isLoading: false,
            error: null,
        });

        const {container} = renderComponent();

        expect(container.querySelector('table')).toBeInTheDocument();
    });

    test('opens dialog when Add Floor button is clicked', () => {
        mockUseFloorMapsByOwner.mockReturnValue({
            data: [],
            isLoading: false,
            error: null,
        });

        renderComponent();

        // Should have at least one "Add Floor" button in empty state
        const addButtons = screen.getAllByText('Add Floor');
        fireEvent.click(addButtons[0]);

        // Dialog should show
        expect(screen.getByText('Add New Floor')).toBeInTheDocument();
    });

    test('renders retry button on error', () => {
        const refetch = vi.fn();
        mockUseFloorMapsByOwner.mockReturnValue({
            data: undefined,
            isLoading: false,
            error: new Error('Failed to load'),
            refetch,
        });

        renderComponent();

        const retryButton = screen.getByText('Retry');
        fireEvent.click(retryButton);

        expect(refetch).toHaveBeenCalled();
    });
});
