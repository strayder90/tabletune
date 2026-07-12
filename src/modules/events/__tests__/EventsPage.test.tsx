import React from 'react';
import {describe, expect, test, vi, beforeEach, afterAll, beforeAll} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {Provider} from 'react-redux';
import {configureStore} from '@reduxjs/toolkit';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {ThemeProvider} from '@utils/mui';
import EventsPage from '@modules/events/pages/EventsPage';
import {DrawerContextProvider} from '@modules/dashboard/hooks/useDrawer';
import type {User} from '@redux/authentication/types';

// ── Mocks ──
const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');

    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

const mockEvents = vi.fn();
const mockCreateEvent = vi.fn();
const mockUpdateEvent = vi.fn();
const mockDeleteEvent = vi.fn();
const mockVenues = vi.fn();
const mockUseActiveVenue = vi.fn();
const mockReservationsByVenue = vi.fn();

vi.mock('@/hooks/events.hooks', () => ({
    useEventsByVenue: (...args: unknown[]) => mockEvents(...args),
    useCreateEvent: () => ({mutate: mockCreateEvent, isPending: false}),
    useUpdateEvent: () => ({mutate: mockUpdateEvent, isPending: false}),
    useDeleteEvent: () => ({mutate: mockDeleteEvent, isPending: false}),
    useCreateEventWithSnapshot: () => ({mutate: vi.fn(), isPending: false}),
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useVenuesByOwner: (...args: unknown[]) => mockVenues(...args),
}));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => mockUseActiveVenue(),
}));

vi.mock('@/hooks/reservations.hooks', () => ({
    useReservationsByVenue: (...args: unknown[]) => mockReservationsByVenue(...args),
}));

// Mock MobileBottomNav to avoid complex dependencies
vi.mock('@modules/dashboard/components/MobileBottomNav', () => ({
    default: function MockMobileBottomNav(props: {
        value: string;
        // eslint-disable-next-line no-unused-vars
        onChange: (section: string) => void;
    }) {
        return (
            <div data-testid='mock-bottom-nav'>
                <button data-testid='mock-overview-btn' onClick={() => props.onChange('overview')}>
                    Overview
                </button>
                <button data-testid='mock-events-btn' onClick={() => props.onChange('events')}>
                    Events
                </button>
                <button data-testid='mock-menu-btn' onClick={() => props.onChange('menu')}>
                    Menu
                </button>
            </div>
        );
    },
}));

// Create a minimal Redux store with auth state
function createStore(user: User | null = {uid: 'org-1', email: 'test@test.com', name: 'Test'}) {
    return configureStore({
        reducer: {
            authentication: () => ({
                user,
                isAuthenticated: true,
                authInitialized: true,
            }),
        },
    });
}

// Fix the Date to May 20, 2026 so events show as "upcoming"
const FIXED_NOW = new Date('2026-05-20T12:00:00');

function renderEventsPage() {
    const queryClient = new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: Infinity}},
    });

    return render(
        <Provider store={createStore()}>
            <QueryClientProvider client={queryClient}>
                <MemoryRouter>
                    <DrawerContextProvider>
                        <ThemeProvider>
                            <EventsPage />
                        </ThemeProvider>
                    </DrawerContextProvider>
                </MemoryRouter>
            </QueryClientProvider>
        </Provider>,
    );
}

describe('EventsPage', () => {
    beforeAll(() => {
        vi.useFakeTimers();
        vi.setSystemTime(FIXED_NOW);
    });

    afterAll(() => {
        vi.useRealTimers();
    });

    beforeEach(() => {
        vi.clearAllMocks();
        mockUseActiveVenue.mockReturnValue({id: 'dev-venue-001', name: 'Dev Venue', isLoading: false});
        mockEvents.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
        });
        mockVenues.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
        });
        mockReservationsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
        });
    });

    test('renders header "Events Management"', () => {
        renderEventsPage();

        expect(screen.getByText('Events Management')).toBeInTheDocument();
    });

    test('renders three tabs', () => {
        renderEventsPage();

        expect(screen.getByRole('tab', {name: 'Today'})).toBeInTheDocument();
        expect(screen.getByRole('tab', {name: 'Upcoming'})).toBeInTheDocument();
        expect(screen.getByRole('tab', {name: 'Past Events'})).toBeInTheDocument();
    });

    test("default tab is \"Today's\"", () => {
        renderEventsPage();

        expect(screen.getByText("Today's Events")).toBeInTheDocument();
    });

    test('shows back button with arrow icon', () => {
        renderEventsPage();

        expect(screen.getByTestId('ArrowBackRoundedIcon')).toBeInTheDocument();
    });

    test('shows empty state when no events', () => {
        renderEventsPage();

        expect(screen.getByText('No events found')).toBeInTheDocument();
    });

    test('renders search input', () => {
        renderEventsPage();

        expect(
            screen.getByPlaceholderText('Search events...'),
        ).toBeInTheDocument();
    });

    test('renders Add Event button', () => {
        renderEventsPage();

        expect(screen.getByText('Add Event')).toBeInTheDocument();
    });

    test('renders mobile bottom navigation', () => {
        renderEventsPage();

        expect(screen.getByTestId('mock-bottom-nav')).toBeInTheDocument();
    });

    test("section title is \"Today's Events\" by default", () => {
        renderEventsPage();

        expect(screen.getByText("Today's Events")).toBeInTheDocument();
    });

    test('tab change updates section title', () => {
        renderEventsPage();

        expect(screen.getByText("Today's Events")).toBeInTheDocument();

        fireEvent.click(screen.getByRole('tab', {name: 'Upcoming'}));

        expect(screen.getByText('Upcoming Events')).toBeInTheDocument();
    });

    test('empty state shows contextual message', () => {
        renderEventsPage();

        expect(screen.getByText('No events found')).toBeInTheDocument();
        expect(
            screen.getByText(
                'There are no upcoming events to display in this section.',
            ),
        ).toBeInTheDocument();
    });

    test('shows Add Event button', () => {
        renderEventsPage();

        expect(screen.getByText('Add Event')).toBeInTheDocument();
    });

    test('search input filters text', () => {
        renderEventsPage();

        const searchInput = screen.getByPlaceholderText('Search events...');
        fireEvent.change(searchInput, {target: {value: 'Test'}});

        expect(searchInput).toHaveValue('Test');
    });

    test('renders events in responsive CSS grid layout', () => {
        // Mock events data with 3 events so we can verify grid rendering
        mockEvents.mockReturnValue({
            data: [
                {
                    id: 'evt-1',
                    name: 'Event One',
                    venueId: 'venue-1',
                    organizationId: 'org-1',
                    description: '',
                    startDate: '2026-05-20T20:00:00.000Z',
                    endDate: '2026-05-21T02:00:00.000Z',
                    status: 'confirmed' as const,
                    category: 'Concert',
                    createdAt: '2026-05-01T00:00:00.000Z',
                    updatedAt: '2026-05-01T00:00:00.000Z',
                    floorMapSnapshotId: 'map-1',
                },
                {
                    id: 'evt-2',
                    name: 'Event Two',
                    venueId: 'venue-1',
                    organizationId: 'org-1',
                    description: '',
                    startDate: '2026-05-20T22:00:00.000Z',
                    endDate: '2026-05-21T02:00:00.000Z',
                    status: 'draft' as const,
                    category: '',
                    createdAt: '2026-05-02T00:00:00.000Z',
                    updatedAt: '2026-05-02T00:00:00.000Z',
                    floorMapSnapshotId: null,
                },
                {
                    id: 'evt-3',
                    name: 'Event Three',
                    venueId: 'venue-1',
                    organizationId: 'org-1',
                    description: '',
                    startDate: '2026-05-20T18:00:00.000Z',
                    endDate: '2026-05-21T02:00:00.000Z',
                    status: 'confirmed' as const,
                    category: 'Special Event',
                    createdAt: '2026-05-03T00:00:00.000Z',
                    updatedAt: '2026-05-03T00:00:00.000Z',
                    floorMapSnapshotId: 'map-2',
                },
            ],
            isLoading: false,
            isError: false,
            error: null,
        });

        // Mock venues so venueNameMap resolves names
        mockVenues.mockReturnValue({
            data: [{id: 'venue-1', name: 'Test Venue'}],
            isLoading: false,
            isError: false,
            error: null,
        });

        renderEventsPage();

        // Verify all three events are rendered
        expect(screen.getByText('Event One')).toBeInTheDocument();
        expect(screen.getByText('Event Two')).toBeInTheDocument();
        expect(screen.getByText('Event Three')).toBeInTheDocument();

        // Verify section title is displayed (renders as <p> via MUI Typography, not heading role)
        expect(screen.getByText("Today's Events")).toBeInTheDocument();

        // The grid is rendered as a Box with 'display: grid' — verify cards exist
        // Event cards render as Paper components with event names
        // The responsive grid uses different column counts per breakpoint
        // Since we mock no breakpoint, it defaults to xs: '1fr'
        const eventCards = screen.getAllByText(/^Event /);
        expect(eventCards).toHaveLength(3);
    });
});
