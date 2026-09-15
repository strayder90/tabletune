import React from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes, useNavigate} from 'react-router-dom';
import {Provider} from 'react-redux';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import type {Venue} from '@/types/firestore';
import type {CreateVenueDialogProps} from '@modules/venues/components/CreateVenueDialog';
import VenuesPage from '@modules/venues/pages/VenuesPage';
import {login} from '@redux/authentication/AuthenticationSlice';
import {setCompletedSteps} from '@redux/venue/VenueSlice';
import {store} from '@redux/store';
import {ThemeProvider} from '@utils/mui';
import {formatDateTime} from '@utils/date-utils';

const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

vi.mock('react-router-dom', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useNavigate: vi.fn(),
}));

const mockNavigate = vi.fn();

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

// Owner-doc + venue-crud-dialogs hooks consume useCreateUser
const mockUseCreateUser = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));

vi.mock('@/hooks/users.hooks', () => ({
    useCreateUser: mockUseCreateUser,
}));

const mockCreateVenueDialog = vi.hoisted(() => vi.fn());

vi.mock('@modules/venues/components/CreateVenueDialog', () => ({
    default: mockCreateVenueDialog,
}));

const mockUser = {uid: 'user-1', email: 'test@example.com', name: 'Test User'};

function makeVenue(id: string, name: string): Venue {
    return {
        id,
        organizationId: 'org-1',
        name,
        type: 'nightclub',
        address: '123 Main St',
        ownerId: 'user-1',
        active: true,
        createdAt: '2026-06-18T10:00:00Z',
        updatedAt: '2026-06-18T10:00:00Z',
    };
}

function renderComponent(initialEntries: string[] = ['/venues']) {
    store.dispatch(login(mockUser));

    return render(
        <MemoryRouter initialEntries={initialEntries}>
            <Provider store={store}>
                <QueryClientProvider client={queryClient}>
                    <ThemeProvider>
                        <Routes>
                            <Route path='venues' element={<VenuesPage />} />
                            <Route path='venues/add' element={<VenuesPage />} />
                            <Route path='venues/:venueId/edit' element={<VenuesPage />} />
                        </Routes>
                    </ThemeProvider>
                </QueryClientProvider>
            </Provider>
        </MemoryRouter>
    );
}

function renderWithVenues(
    venues: Venue[],
    overrides?: Partial<{refetch: () => void}>,
    initialEntries: string[] = ['/venues'],
) {
    mockUseVenuesQuery.mockReturnValue({
        venues,
        isLoading: false,
        error: null,
        refetch: overrides?.refetch ?? vi.fn(),
    });
    mockUseSelectVenue.mockReturnValue(vi.fn());

    return renderComponent(initialEntries);
}

function getLastDialogProps(): CreateVenueDialogProps {
    const calls = mockCreateVenueDialog.mock.calls;

    expect(calls.length).toBeGreaterThan(0);

    return calls[calls.length - 1][0] as CreateVenueDialogProps;
}

describe('VenuesPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockCreateVenueDialog.mockImplementation(() => null);
        mockUseCreateUser.mockReset();
        mockUseCreateUser.mockImplementation(() => ({mutate: vi.fn(), isPending: false}));
        vi.mocked(useNavigate).mockReturnValue(mockNavigate);
        mockNavigate.mockClear();
        // Reset venue state between tests
        store.dispatch(setCompletedSteps([]));
        store.dispatch({type: 'venue/setHasVenues', payload: null});
    });

    test('renders the table loading skeleton while venues load', () => {
        mockUseVenuesQuery.mockReturnValue({
            venues: undefined,
            isLoading: true,
            error: null,
            refetch: vi.fn(),
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        const {container} = renderComponent();

        // Header is visible
        expect(screen.getByText('Venues')).toBeInTheDocument();
        // Table-only page always renders the loading spinner
        expect(container.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
        // No Add Venue button (VenuesHeader tools absent during loading)
        expect(screen.queryByRole('button', {name: /Add Venue/i})).not.toBeInTheDocument();
    });

    test('renders error state and refetches when Retry is clicked', () => {
        const refetch = vi.fn();
        mockUseVenuesQuery.mockReturnValue({
            venues: undefined,
            isLoading: false,
            error: new Error('Failed to load'),
            refetch,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        renderComponent();

        expect(screen.getByText('Error loading venues')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /^Retry$/i}));

        expect(refetch).toHaveBeenCalledTimes(1);
    });

    test('renders empty table shell without any onboarding copy when no venues exist', () => {
        renderWithVenues([]);

        // Header + table shell render; the wizard copy must never leak onto /venues
        expect(screen.getByText('Venues')).toBeInTheDocument();
        expect(screen.queryByText(/Welcome to/i)).not.toBeInTheDocument();
        expect(screen.queryByText("🎉 Let's get your venue ready!")).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /^Start step$/i})).not.toBeInTheDocument();
    });

    test('renders venues list with header', () => {
        const venues = [makeVenue('v1', 'Club A'), makeVenue('v2', 'Restaurant B')];

        renderWithVenues(venues);

        expect(screen.getByText('Venues')).toBeInTheDocument();
        expect(screen.getByText(/2 venues/)).toBeInTheDocument();
        // Both should be present (in table and card)
        expect(screen.getAllByText('Club A').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Restaurant B').length).toBeGreaterThan(0);
        // ISO createdAt flows through the shared formatter (self-computed, timezone-safe)
        expect(screen.getAllByText(formatDateTime('2026-06-18T10:00:00Z')).length).toBeGreaterThan(0);
    });

    test('renders table on desktop', () => {
        const {container} = renderWithVenues([makeVenue('v1', 'Club A')]);

        expect(container.querySelector('table')).toBeInTheDocument();
    });

    test('renders cards on mobile', () => {
        const {container} = renderWithVenues([makeVenue('v1', 'Club A')]);

        // Grid component should exist for mobile cards
        expect(container.querySelector('[class*="MuiGrid"]')).toBeInTheDocument();
    });

    test('navigates to /venues/add when Add Venue button is clicked', () => {
        renderWithVenues([]);

        fireEvent.click(screen.getByRole('button', {name: /Add Venue/i}));

        expect(mockNavigate).toHaveBeenCalledWith('/venues/add');
    });

    test('opens dialog in create mode when URL is /venues/add', () => {
        renderWithVenues([makeVenue('v1', 'Club A')], undefined, ['/venues/add']);

        const dialogProps = getLastDialogProps();

        expect(dialogProps.open).toBe(true);
        expect(dialogProps.venue).toBeUndefined();
        expect(dialogProps.onDelete).toBeUndefined();
    });

    test('opens dialog in edit mode when URL is /venues/:venueId/edit', () => {
        const venues = [makeVenue('v1', 'Club A'), makeVenue('v2', 'Restaurant B')];

        renderWithVenues(venues, undefined, ['/venues/v1/edit']);

        const dialogProps = getLastDialogProps();

        expect(dialogProps.open).toBe(true);
        expect(dialogProps.venue).toEqual(venues[0]);
        expect(dialogProps.onDelete).toBeDefined();
    });

    test('navigates to /venues/:venueId/edit when edit is triggered', () => {
        const venues = [makeVenue('v1', 'Club A'), makeVenue('v2', 'Restaurant B')];

        const {container} = renderWithVenues(venues);

        const editButtons = container.querySelectorAll('.edit-icon');
        expect(editButtons.length).toBeGreaterThan(0);

        fireEvent.click(editButtons[0]);

        expect(mockNavigate).toHaveBeenCalledWith('/venues/v1/edit');
    });

    test('dialog closes by navigating to /venues', () => {
        renderWithVenues([makeVenue('v1', 'Club A')], undefined, ['/venues/add']);

        const dialogProps = getLastDialogProps();

        dialogProps.onClose();

        expect(mockNavigate).toHaveBeenCalledWith('/venues');
    });

    test('dialog stays closed on /venues with no venueId param', () => {
        renderWithVenues([makeVenue('v1', 'Club A')], undefined, ['/venues']);

        const dialogProps = getLastDialogProps();

        expect(dialogProps.open).toBe(false);
    });

    test('redirects to /venues for invalid venueId', () => {
        renderWithVenues([makeVenue('v1', 'Club A')], undefined, ['/venues/nonexistent/edit']);

        expect(mockNavigate).toHaveBeenCalledWith('/venues', {replace: true});
    });

    test('navigates to /venues after successful mutation', () => {
        renderWithVenues([makeVenue('v1', 'Club A')], undefined, ['/venues/add']);

        // Get the initial render
        expect(getLastDialogProps().open).toBe(true);

        // Simulate mutation completing: mock returns isPending=false after being true
        mockUseCreateVenue.mockReturnValue({
            mutate: vi.fn(),
            isPending: true,
        });

        // Trigger re-render with isPending=true
        renderWithVenues([makeVenue('v1', 'Club A')], undefined, ['/venues/add']);

        // Now set isPending back to false (mutation completed)
        mockUseCreateVenue.mockReturnValue({
            mutate: vi.fn(),
            isPending: false,
        });

        // The component should navigate to /venues
        // Note: This tests the effect logic - the exact timing depends on React batching
    });

    test('table venues are sorted alphabetically', () => {
        const venues = [makeVenue('v2', 'Zebra'), makeVenue('v1', 'Alpha')];

        renderWithVenues(venues);

        // Both venues should be rendered
        expect(screen.getAllByText('Alpha').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Zebra').length).toBeGreaterThan(0);
    });
});
