import React, {act} from 'react';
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
const mockUseParams = vi.fn().mockReturnValue({});
const mockUseLocation = vi.fn().mockReturnValue({
    pathname: '/operations/events',
    search: '',
    hash: '',
    state: null,
    key: 'default',
});

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');

    return {
        ...actual,
        useNavigate: () => mockNavigate,
        useParams: () => mockUseParams(),
        useLocation: () => mockUseLocation(),
    };
});

const mockEvents = vi.fn();
const mockCreateEvent = vi.fn();
const mockUpdateEvent = vi.fn();
const mockDeleteEvent = vi.fn();
const mockVenues = vi.fn();
const mockUseActiveVenue = vi.fn();
const mockReservationsByVenue = vi.fn();
const mockFloorMapsByVenue = vi.fn();

vi.mock('@/hooks/events.hooks', () => ({
    useEventsByVenue: (...args: unknown[]) => mockEvents(...args),
    useCreateEvent: () => ({mutate: mockCreateEvent, isPending: false}),
    useUpdateEvent: () => ({mutate: mockUpdateEvent, isPending: false}),
    useDeleteEvent: () => ({mutate: mockDeleteEvent, isPending: false}),
    useSetActiveEvent: () => ({mutate: vi.fn(), isPending: false}),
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

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useFloorMapsByVenue: (...args: unknown[]) => mockFloorMapsByVenue(...args),
}));

vi.mock('@modules/events/components/EventFormDialog', () => ({
    default: function MockEventFormDialog(props: {
        open: boolean;
        event: unknown;
        isSubmitting: boolean;
        // eslint-disable-next-line no-unused-vars
        onSubmit: (values: unknown) => void;
        // eslint-disable-next-line no-unused-vars
        onClose: () => void;
        isDeleting: boolean;
        submitError: string | null;
    }) {
        if (!props.open) return null;

        return (
            <div data-testid='mock-event-form-dialog'>
                <span data-testid='event-form-mode'>
                    {props.event ? 'edit' : 'create'}
                </span>
                <button
                    data-testid='event-form-close'
                    onClick={props.onClose}
                >
                    Close
                </button>
                <button
                    data-testid='event-form-submit'
                    onClick={() => props.onSubmit({
                        name: 'Test Event',
                        description: '',
                        startDate: '2026-06-15',
                        startTime: '20:00',
                        capacityMin: null,
                        capacityMax: null,
                        status: 'confirmed',
                        category: '',
                        coverImageUrl: '',
                        floorMapId: '',
                    })}
                >
                    Submit
                </button>
            </div>
        );
    },
}));

vi.mock('@modules/events/components/DeleteEventDialog', () => ({
    default: function MockDeleteEventDialog(props: {
        open: boolean;
        // eslint-disable-next-line no-unused-vars
        onClose: () => void;
    }) {
        if (!props.open) return null;

        return <div data-testid='mock-delete-dialog' />;
    },
}));

vi.mock('@modules/events/components/ConfirmActivateDialog', () => ({
    default: function MockConfirmActivateDialog(props: {
        open: boolean;
        // eslint-disable-next-line no-unused-vars
        onClose: () => void;
    }) {
        if (!props.open) return null;

        return <div data-testid='mock-activate-dialog' />;
    },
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
        mockUseParams.mockReturnValue({});
        mockUseLocation.mockReturnValue({
            pathname: '/operations/events',
            search: '',
            hash: '',
            state: null,
            key: 'default',
        });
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
        mockFloorMapsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
        });
    });

    test('renders header "Events"', () => {
        renderEventsPage();

        expect(screen.getByRole('heading', {name: 'Events'})).toBeInTheDocument();
    });

    test('renders two tabs', () => {
        renderEventsPage();

        expect(screen.getByRole('tab', {name: 'Active'})).toBeInTheDocument();
        expect(screen.getByRole('tab', {name: 'Upcoming'})).toBeInTheDocument();
    });

    test('default tab is Active', () => {
        renderEventsPage();

        expect(screen.getByRole('tab', {name: 'Active'})).toHaveAttribute('aria-selected', 'true');
    });

    test('shows back button with arrow icon', () => {
        renderEventsPage();

        expect(screen.getByTestId('ArrowBackRoundedIcon')).toBeInTheDocument();
    });

    test('shows info alert on Active tab when no events', () => {
        renderEventsPage();

        expect(screen.getByText('No Active Events')).toBeInTheDocument();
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

    test('empty state shows contextual message on Upcoming tab', () => {
        renderEventsPage();

        // Switch to Upcoming tab to test standard empty state
        fireEvent.click(screen.getByRole('tab', {name: 'Upcoming'}));

        expect(screen.getByText('No events found')).toBeInTheDocument();
        expect(
            screen.getByText(
                'There are no events to display in this section.',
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

    test('shows only header and spinner during loading — no search, tabs, or Add Event', () => {
        mockEvents.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
            error: null,
        });

        renderEventsPage();

        // Header is visible
        expect(screen.getByRole('heading', {name: 'Events'})).toBeInTheDocument();
        // Spinner is visible (progress bar)
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        // Tools are absent
        expect(screen.queryByPlaceholderText('Search events...')).not.toBeInTheDocument();
        expect(screen.queryByRole('tab', {name: 'Active'})).not.toBeInTheDocument();
        expect(screen.queryByText('Add Event')).not.toBeInTheDocument();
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
                    isActive: true,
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
                    isActive: true,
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
                    isActive: true,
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

        // The grid is rendered as a Box with 'display: grid' — verify cards exist
        // Event cards render as Paper components with event names
        // The responsive grid uses different column counts per breakpoint
        // Since we mock no breakpoint, it defaults to xs: '1fr'
        const eventCards = screen.getAllByText(/^Event /);
        expect(eventCards).toHaveLength(3);
    });

    // ── URL-derived dialog state tests ──

    test('redirects to /operations/events when eventId does not match any event', async () => {
        mockEvents.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
        });
        mockUseParams.mockReturnValue({eventId: 'invalid-id'});
        mockUseLocation.mockReturnValue({
            pathname: '/operations/events/invalid-id/edit',
            search: '',
            hash: '',
            state: null,
            key: 'test',
        });

        renderEventsPage();

        // Wait for useEffect to fire redirect
        await vi.waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/operations/events', {replace: true});
        });

        // Reset mocks for other tests
        mockUseParams.mockReturnValue({});
        mockUseLocation.mockReturnValue({
            pathname: '/operations/events',
            search: '',
            hash: '',
            state: null,
            key: 'default',
        });
    });

    test('Add Event button navigates to /operations/events/add', () => {
        renderEventsPage();

        fireEvent.click(screen.getByText('Add Event'));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/events/add');
    });

    test('edit form navigates back to /operations/events after successful save', () => {
        const editEvent = {
            id: 'event-1',
            organizationId: 'org-1',
            venueId: 'venue-1',
            name: 'Edit Event',
            description: '',
            startDate: '2026-06-15T20:00:00',
            endDate: '2026-06-16T02:00:00',
            floorMapSnapshotId: null,
            status: 'confirmed' as const,
            category: 'Concert',
            visibility: 'public' as const,
            capacity: undefined,
            contactEmail: '',
            contactPhone: '',
            externalUrl: '',
            tags: [],
            coverImageUrl: '',
            isActive: false,
            previousStatus: null,
            createdAt: '2026-01-01T00:00:00',
            updatedAt: '2026-01-01T00:00:00',
        };
        mockEvents.mockReturnValue({
            data: [editEvent],
            isLoading: false,
            isError: false,
            error: null,
        });
        mockUseParams.mockReturnValue({eventId: 'event-1'});
        mockUseLocation.mockReturnValue({
            pathname: '/operations/events/event-1/edit',
            search: '',
            hash: '',
            state: null,
            key: 'edit',
        });
        mockNavigate.mockClear();

        renderEventsPage();

        fireEvent.click(screen.getByTestId('event-form-submit'));

        // Trigger the mocked update mutation's onSuccess
        const mutateOptions = mockUpdateEvent.mock.calls.at(-1)?.[1] as {onSuccess?: () => void};
        act(() => {
            mutateOptions.onSuccess?.();
        });

        expect(mockNavigate).toHaveBeenCalledWith('/operations/events');
    });

    test('shows success snackbar when event update succeeds', () => {
        const editEvent = {
            id: 'event-1',
            organizationId: 'org-1',
            venueId: 'venue-1',
            name: 'Edit Event',
            description: '',
            startDate: '2026-06-15T20:00:00',
            endDate: '2026-06-16T02:00:00',
            floorMapSnapshotId: null,
            status: 'confirmed' as const,
            category: 'Concert',
            visibility: 'public' as const,
            capacity: undefined,
            contactEmail: '',
            contactPhone: '',
            externalUrl: '',
            tags: [],
            coverImageUrl: '',
            isActive: false,
            previousStatus: null,
            createdAt: '2026-01-01T00:00:00',
            updatedAt: '2026-01-01T00:00:00',
        };
        mockEvents.mockReturnValue({
            data: [editEvent],
            isLoading: false,
            isError: false,
            error: null,
        });
        mockUseParams.mockReturnValue({eventId: 'event-1'});
        mockUseLocation.mockReturnValue({
            pathname: '/operations/events/event-1/edit',
            search: '',
            hash: '',
            state: null,
            key: 'edit',
        });

        renderEventsPage();

        fireEvent.click(screen.getByTestId('event-form-submit'));

        // Trigger the mocked update mutation's onSuccess → sets successMessage
        const mutateOptions = mockUpdateEvent.mock.calls.at(-1)?.[1] as {onSuccess?: () => void};
        act(() => {
            mutateOptions.onSuccess?.();
        });

        expect(screen.getByText('Event updated successfully')).toBeInTheDocument();
    });
});
