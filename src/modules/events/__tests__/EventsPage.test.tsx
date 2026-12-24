import React, {act} from 'react';
import {describe, expect, test, vi, beforeEach, afterAll, beforeAll} from 'vitest';
import {render, screen, fireEvent, within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {Provider} from 'react-redux';
import {configureStore} from '@reduxjs/toolkit';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {ThemeProvider} from '@utils/mui';
import EventsPage from '@modules/events/pages/EventsPage';
import {DrawerContextProvider} from '@modules/dashboard/hooks/useDrawer';
import {createDenyAllGate, createPermissionGate} from '@/testing/permissionGate';
import {eventKeys} from '@/hooks/queryKeys';
import type {User} from '@redux/authentication/types';
import eventsReducer from '@redux/events/EventsSlice';
import {selectEventTab} from '@redux/events/eventsSelectors';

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
const mockSetActiveEvent = vi.fn();
const mockVenues = vi.fn();
const mockUseActiveVenue = vi.fn();
const mockReservationsByVenue = vi.fn();
const mockFloorMapsByVenue = vi.fn();
const mockUsePermissionGate = vi.hoisted(() => vi.fn());
const mockUseEventVisibilityRole = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/useEventVisibility', () => ({
    useEventVisibilityRole: () => mockUseEventVisibilityRole(),
}));

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: () => mockUsePermissionGate(),
}));

vi.mock('@/hooks/events.hooks', () => ({
    useEventsByVenue: (...args: unknown[]) => mockEvents(...args),
    useCreateEvent: () => ({mutate: mockCreateEvent, isPending: false}),
    useUpdateEvent: () => ({mutate: mockUpdateEvent, isPending: false}),
    useDeleteEvent: () => ({mutate: mockDeleteEvent, isPending: false}),
    useSetActiveEvent: () => ({mutate: mockSetActiveEvent, isPending: false}),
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
            events: eventsReducer,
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

function renderEventsPage(user?: User | null, queryClient: QueryClient = new QueryClient({
    defaultOptions: {queries: {retry: false, gcTime: Infinity}},
}), store: ReturnType<typeof createStore> = createStore(user)) {

    return render(
        <Provider store={store}>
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

function createCardEvent(overrides: {
    id?: string;
    name?: string;
    isActive?: boolean;
    floorMapSnapshotId?: string | null;
} = {}) {
    return {
        id: overrides.id ?? 'card-event',
        organizationId: 'org-1',
        venueId: 'dev-venue-001',
        name: overrides.name ?? 'Card Event',
        description: '',
        startDate: '2026-06-15T20:00:00',
        endDate: '2026-06-16T02:00:00',
        floorMapSnapshotId: overrides.floorMapSnapshotId ?? null,
        status: 'confirmed' as const,
        category: 'Concert',
        visibility: 'public' as const,
        capacity: undefined,
        contactEmail: '',
        contactPhone: '',
        externalUrl: '',
        tags: [],
        coverImageUrl: '',
        isActive: overrides.isActive ?? true,
        previousStatus: null,
        createdAt: '2026-05-01T10:00:00',
        updatedAt: '2026-05-01T10:00:00',
    };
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
        mockUsePermissionGate.mockReturnValue(createPermissionGate());
        mockUseEventVisibilityRole.mockReturnValue({role: 'manager', isResolved: true});
        mockUseParams.mockReturnValue({});
        mockUseLocation.mockReturnValue({
            pathname: '/operations/events',
            search: '',
            hash: '',
            state: null,
            key: 'default',
        });
        mockUseActiveVenue.mockReturnValue({
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: 'org-1',
            isLoading: false,
            venuesError: false,
            venuesResolved: true,
            venues: [],
        });
        mockEvents.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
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

    test.each(['staff', 'hostess'] as const)('hides the Past tab for %s', (role) => {
        mockUseEventVisibilityRole.mockReturnValue({role, isResolved: true});
        renderEventsPage();

        expect(screen.queryByRole('tab', {name: 'Past'})).not.toBeInTheDocument();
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

    test('hides Add Event when the role cannot create events', () => {
        mockUsePermissionGate.mockReturnValue(createDenyAllGate());

        renderEventsPage();

        expect(screen.queryByText('Add Event')).not.toBeInTheDocument();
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

    test('given typed search text, when rendered, then one native clear button clears the input', () => {
        renderEventsPage();
        const searchInput = screen.getByPlaceholderText('Search events...');
        fireEvent.change(searchInput, {target: {value: 'Test'}});

        const clearButton = screen.getByRole('button', {name: 'Clear search', hidden: true});
        expect(clearButton.tagName).toBe('BUTTON');

        fireEvent.click(clearButton);

        expect(searchInput).toHaveValue('');
        expect(screen.queryByRole('button', {name: 'Clear search'})).not.toBeInTheDocument();
    });

    test('given whitespace-only search text, when cleared, then the input becomes empty', () => {
        renderEventsPage();
        const searchInput = screen.getByPlaceholderText('Search events...');
        fireEvent.change(searchInput, {target: {value: '   '}});

        expect(screen.getByRole('button', {name: 'Clear search', hidden: true})).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Clear search', hidden: true}));

        expect(searchInput).toHaveValue('');
    });

    test('given an expanded event list, when search is typed and cleared, then visibleCount resets again', () => {
        const events = Array.from({length: 12}, (_, index) => ({
            id: `evt-${index + 1}`,
            name: `Event ${index + 1}`,
            venueId: 'dev-venue-001',
            organizationId: 'org-1',
            description: '',
            startDate: '2026-05-20T20:00:00.000Z',
            endDate: '2026-05-21T02:00:00.000Z',
            status: 'confirmed' as const,
            category: '',
            createdAt: '2026-05-01T00:00:00.000Z',
            updatedAt: '2026-05-01T00:00:00.000Z',
            floorMapSnapshotId: null,
            isActive: true,
        }));
        mockEvents.mockReturnValue({
            data: events,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderEventsPage();

        expect(screen.getByText('Event 10')).toBeInTheDocument();
        expect(screen.queryByText('Event 11')).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: /Load More Events/i})).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /Load More Events/i}));
        expect(screen.getByText('Event 11')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /Load More Events/i})).not.toBeInTheDocument();

        const searchInput = screen.getByPlaceholderText('Search events...');
        fireEvent.change(searchInput, {target: {value: 'Event'}});
        expect(screen.getByRole('button', {name: /Load More Events/i})).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /Load More Events/i}));
        expect(screen.queryByRole('button', {name: /Load More Events/i})).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Clear search', hidden: true}));

        expect(searchInput).toHaveValue('');
        expect(screen.getByRole('button', {name: /Load More Events/i})).toBeInTheDocument();
        expect(screen.queryByText('Event 11')).not.toBeInTheDocument();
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

    // ── ORG-RESOLUTION WINDOW (ISSUE-1 regression) ──
    //
    // These rows run through the REAL `useEventsCrud` (only the domain hooks
    // are doubled), so they cover the page half of the fix end-to-end: on a
    // cold load for an org-assigned manager / hostess / staff the venue has not
    // resolved yet, so `organizationId` is `undefined` and the org-scoped query
    // self-disables. TanStack v5 reports `isLoading === false` for a disabled
    // query, which used to render this window as the EMPTY state; the hook now
    // folds the pending condition into `isLoading` so this single loader gate
    // stays authoritative.

    /** A cold-load active venue: the venue is still resolving, so no org yet. */
    function coldLoadActiveVenue(overrides: Record<string, unknown> = {}) {
        return {
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: undefined,
            isLoading: true,
            venuesError: false,
            // Not yet settled — the loader window these rows exercise.
            venuesResolved: false,
            venues: [],
            ...overrides,
        };
    }

    /** What TanStack v5 reports for a query disabled on an unresolved org. */
    function disabledEventsQuery() {
        return {data: undefined, isLoading: false, isError: false, error: null};
    }

    /** The signed-in org-assigned team member — NOT the organization. */
    const teamMember = {uid: 'team-member-uid', email: 'team@test.com', name: 'Team'};

    test('given an org-assigned team member on a cold load, when the org has not resolved, then the loader shows instead of the empty state', () => {
        mockUseActiveVenue.mockReturnValue(coldLoadActiveVenue());
        mockEvents.mockReturnValue(disabledEventsQuery());

        renderEventsPage(teamMember);

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        // The window is NOT rendered as "this account has no events".
        expect(screen.queryByText('No Active Events')).not.toBeInTheDocument();
        expect(screen.queryByText('No events found')).not.toBeInTheDocument();
    });

    test('given an org-assigned team member on a cold load, when the org has not resolved, then the events query is NOT run against the signed-in user uid', () => {
        mockUseActiveVenue.mockReturnValue(coldLoadActiveVenue());
        mockEvents.mockReturnValue(disabledEventsQuery());

        renderEventsPage(teamMember);

        expect(mockEvents).toHaveBeenCalledWith('dev-venue-001', undefined, {includeDraftEvents: true});
        expect(mockEvents).not.toHaveBeenCalledWith('dev-venue-001', 'team-member-uid', {includeDraftEvents: true});
        expect(mockEvents).not.toHaveBeenCalledWith('dev-venue-001', expect.any(String), {includeDraftEvents: true});
    });

    test('given an OWNER on a cold load, when the org has not resolved, then the events query still waits instead of substituting the owner uid', () => {
        // For an owner `user.uid` HAPPENS to equal the org. The fix must not
        // read that coincidence as permission to skip the resolution window.
        mockUseActiveVenue.mockReturnValue(coldLoadActiveVenue());
        mockEvents.mockReturnValue(disabledEventsQuery());

        renderEventsPage({uid: 'owner-uid', email: 'owner@test.com', name: 'Owner'});

        expect(mockEvents).toHaveBeenCalledWith('dev-venue-001', undefined, {includeDraftEvents: true});
        expect(mockEvents).not.toHaveBeenCalledWith('dev-venue-001', 'owner-uid', {includeDraftEvents: true});
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('given the venue read FAILED and no org resolved, then the page renders the retryable error state, not a loader', () => {
        mockUseActiveVenue.mockReturnValue(
            coldLoadActiveVenue({isLoading: false, venuesError: true, venuesResolved: false})
        );
        mockEvents.mockReturnValue(disabledEventsQuery());

        renderEventsPage(teamMember);

        // A FAILED read is SETTLED — and it is also NOT an empty list, so it gets
        // the project's retryable error state instead of "No events found" with
        // its Add Event CTA (a write into a tenant we could not read).
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        expect(screen.getByText('Unable to Load Venues')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /retry/i})).toBeInTheDocument();
        expect(screen.queryByText('No events found')).not.toBeInTheDocument();
        expect(screen.queryByText('Add Event')).not.toBeInTheDocument();
    });

    test('given a resolved but EMPTY venue list, then the page shows the empty state rather than the error state', () => {
        // The counterpart to the row above: zero venues with no failure is a
        // legitimate settled answer, not an error and not a loader.
        mockUseActiveVenue.mockReturnValue({
            id: undefined,
            name: undefined,
            organizationId: undefined,
            isLoading: false,
            venuesError: false,
            venuesResolved: true,
            venues: [],
        });
        mockEvents.mockReturnValue(disabledEventsQuery());

        renderEventsPage(teamMember);

        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        expect(screen.queryByText('Unable to Load Venues')).not.toBeInTheDocument();
        expect(screen.getByText('No events found')).toBeInTheDocument();
    });

    test('given the EVENT read itself failed, when the page renders, then the retryable error state shows instead of "No events found"', () => {
        // `EventsPage` never read `eventsQuery.error`, so a genuine Firestore
        // denial on the events read rendered the empty state.
        mockEvents.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
            error: new Error('events read denied'),
            refetch: vi.fn(),
        });

        renderEventsPage();

        expect(screen.getByText('Unable to Load Events')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /retry/i})).toBeInTheDocument();
        expect(screen.queryByText('No events found')).not.toBeInTheDocument();
    });

    test('given the org resolved, then the events query runs with exactly that org and the list renders', () => {
        mockUseActiveVenue.mockReturnValue({
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: 'owner-uid',
            isLoading: false,
            venuesError: false,
            venuesResolved: true,
            venues: [{id: 'dev-venue-001', name: 'Dev Venue'}],
        });
        mockEvents.mockReturnValue({
            data: [
                {
                    id: 'evt-1',
                    organizationId: 'owner-uid',
                    venueId: 'dev-venue-001',
                    name: 'Summer Party',
                    description: '',
                    startDate: '2026-06-15T20:00:00',
                    endDate: '2026-06-16T02:00:00',
                    floorMapSnapshotId: null,
                    status: 'confirmed',
                    category: 'Special Event',
                    visibility: 'public',
                    contactEmail: '',
                    contactPhone: '',
                    externalUrl: '',
                    tags: [],
                    coverImageUrl: '',
                    isActive: true,
                    previousStatus: null,
                    createdAt: '2026-05-01T10:00:00',
                    updatedAt: '2026-05-01T10:00:00',
                },
            ],
            isLoading: false,
            isError: false,
            error: null,
        });

        renderEventsPage(teamMember);

        expect(mockEvents).toHaveBeenCalledWith('dev-venue-001', 'owner-uid', {includeDraftEvents: true});
        expect(mockEvents).not.toHaveBeenCalledWith('dev-venue-001', 'team-member-uid', {includeDraftEvents: true});
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        expect(screen.getByText('Summer Party')).toBeInTheDocument();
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

        // Venue names resolve from the active-venue list (useActiveVenue().venues)
        mockUseActiveVenue.mockReturnValue({
            id: 'venue-1',
            name: 'Test Venue',
            organizationId: 'org-1',
            isLoading: false,
            venuesError: false,
            venues: [{id: 'venue-1', name: 'Test Venue'}],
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

    test.each(['close', 'save'] as const)('keeps Upcoming selected when adding an event and choosing %s', (action) => {
        const store = createStore();
        const list = renderEventsPage(undefined, undefined, store);
        fireEvent.click(screen.getByRole('tab', {name: 'Upcoming'}));
        expect(selectEventTab(store.getState())).toBe('upcoming');

        fireEvent.click(screen.getByText('Add Event'));
        expect(mockNavigate).toHaveBeenCalledWith('/operations/events/add');
        list.unmount();

        mockUseLocation.mockReturnValue({pathname: '/operations/events/add', search: '', hash: '', state: null, key: 'add'});
        const add = renderEventsPage(undefined, undefined, store);
        expect(screen.getByRole('tab', {name: 'Upcoming'})).toHaveAttribute('aria-selected', 'true');
        if (action === 'close') {
            fireEvent.click(screen.getByTestId('event-form-close'));
        } else {
            fireEvent.click(screen.getByTestId('event-form-submit'));
            const options = mockCreateEvent.mock.calls.at(-1)?.[1] as {onSuccess: () => void};
            act(() => options.onSuccess());
        }
        expect(mockNavigate).toHaveBeenCalledWith('/operations/events');
        add.unmount();

        mockUseLocation.mockReturnValue({pathname: '/operations/events', search: '', hash: '', state: null, key: 'list'});
        renderEventsPage(undefined, undefined, store);
        expect(screen.getByRole('tab', {name: 'Upcoming'})).toHaveAttribute('aria-selected', 'true');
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

    test('shows a dismissible success banner when event update succeeds', () => {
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

        const banner = screen.getByText('Event updated successfully').closest('[role="alert"]') as HTMLElement;
        expect(banner).toBeInTheDocument();
        fireEvent.click(within(banner).getByRole('button', {name: 'Close'}));
        expect(screen.queryByText('Event updated successfully')).not.toBeInTheDocument();
    });

    test('given reservations and a named floor map, when its card is clicked, then counts resolve and navigation uses the snapshot id', () => {
        const event = createCardEvent({name: 'Mapped Event', floorMapSnapshotId: 'map-1'});
        mockEvents.mockReturnValue({
            data: [event],
            isLoading: false,
            isError: false,
            error: null,
        });
        mockUseActiveVenue.mockReturnValue({
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: 'org-1',
            isLoading: false,
            venuesError: false,
            venuesResolved: true,
            venues: [{id: 'dev-venue-001', name: 'Dev Venue'}],
        });
        mockReservationsByVenue.mockReturnValue({
            data: [
                {id: 'r1', eventId: event.id, venueId: event.venueId, guestsCount: 2, status: 'checked_in'},
                {id: 'r2', eventId: event.id, venueId: event.venueId, guestsCount: 5, status: 'cancelled'},
                {id: 'r3', eventId: event.id, venueId: event.venueId, guestsCount: 9, status: 'no_show'},
                {id: 'r4', eventId: event.id, venueId: event.venueId, guestsCount: 4, status: 'confirmed'},
                {id: 'r5', eventId: event.id, venueId: event.venueId, guestsCount: 1, status: 'waiting'},
            ],
            isLoading: false,
            isError: false,
            error: null,
        });
        mockFloorMapsByVenue.mockReturnValue({
            data: [{id: 'map-1', name: 'Main Floor'}],
            isLoading: false,
            isError: false,
            error: null,
        });
        mockNavigate.mockClear();

        renderEventsPage();

        expect(screen.getByText('/ 7')).toBeInTheDocument();
        expect(screen.getByText('Main Floor')).toBeInTheDocument();

        fireEvent.click(screen.getByText('Mapped Event'));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/events/card-event/floors/map-1');
    });

    test('given an event without a floor map, when its card is clicked, then the explanatory dialog opens and closes', async () => {
        // MUI Dialog transitions need real timers to settle; restore the suite's fake clock afterwards.
        vi.useRealTimers();

        try {
            mockEvents.mockReturnValue({
                data: [createCardEvent({name: 'Unmapped Event'})],
                isLoading: false,
                isError: false,
                error: null,
            });

            renderEventsPage();

            await act(async () => {
                fireEvent.click(screen.getByText('Unmapped Event'));
                await new Promise((resolve) => setTimeout(resolve, 300));
            });

            expect(screen.getByText('No Floor Map Found')).toBeInTheDocument();

            await act(async () => {
                fireEvent.click(screen.getByRole('button', {name: 'Close'}));
                await new Promise((resolve) => setTimeout(resolve, 300));
            });

            expect(screen.queryByText('No Floor Map Found')).not.toBeInTheDocument();
        } finally {
            vi.useFakeTimers();
            vi.setSystemTime(FIXED_NOW);
        }
    });

    test('given a card menu, edit, activation, and delete use their local handlers', () => {
        const event = createCardEvent({name: 'Menu Event'});
        mockEvents.mockReturnValue({
            data: [event],
            isLoading: false,
            isError: false,
            error: null,
        });
        const queryClient = new QueryClient({
            defaultOptions: {queries: {retry: false, gcTime: Infinity}},
        });
        queryClient.setQueryData(eventKeys.byVenue('dev-venue-001', 'org-1'), [event]);
        mockNavigate.mockClear();

        renderEventsPage(undefined, queryClient);

        fireEvent.click(screen.getByRole('button', {name: 'Event options'}));
        fireEvent.click(screen.getByText('Edit'));
          expect(screen.getByTestId('event-form-mode')).toHaveTextContent('edit');
          expect(mockNavigate).not.toHaveBeenCalled();
          fireEvent.click(screen.getByTestId('event-form-close'));

        fireEvent.click(screen.getByRole('button', {name: 'Event options'}));
        fireEvent.click(screen.getByText('Deactivate'));
        expect(mockSetActiveEvent).toHaveBeenCalledWith(
            {venueId: 'dev-venue-001', eventId: 'card-event'},
            expect.any(Object),
        );
          const activationOptions = mockSetActiveEvent.mock.calls.at(-1)?.[1] as {onSuccess: () => void};
          act(() => activationOptions.onSuccess());
          expect(screen.getByRole('alert')).toHaveTextContent('Event status updated');

        fireEvent.click(screen.getByRole('button', {name: 'Event options'}));
        fireEvent.click(screen.getByText('Delete'));
        expect(screen.getByTestId('mock-delete-dialog')).toBeInTheDocument();
    });

    test.each([
        {tab: 'Upcoming', startDate: '2026-06-15T20:00:00', status: 'confirmed'},
        {tab: 'Past', startDate: '2026-04-15T20:00:00', status: 'draft'},
    ] as const)('keeps the $tab tab and opens the event editor from its card', ({tab, startDate, status}) => {
        const event = {...createCardEvent({name: 'Selected Event', isActive: false}), startDate, status};
        mockEvents.mockReturnValue({data: [event], isLoading: false, isError: false, error: null});
        renderEventsPage();
        mockNavigate.mockClear();

        fireEvent.click(screen.getByRole('tab', {name: tab}));
        fireEvent.click(screen.getByRole('button', {name: 'Event options'}));
        fireEvent.click(screen.getByText('Edit'));
        expect(screen.getByTestId('event-form-mode')).toHaveTextContent('edit');
        expect(screen.getByRole('tab', {name: tab})).toHaveAttribute('aria-selected', 'true');

        fireEvent.click(screen.getByTestId('event-form-close'));
        expect(screen.queryByTestId('mock-event-form-dialog')).not.toBeInTheDocument();
        expect(screen.getByRole('tab', {name: tab})).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByText('Selected Event')).toBeInTheDocument();
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test('keeps the selected tab after saving a card edit', () => {
        const event = createCardEvent({name: 'Upcoming Event', isActive: false});
        mockEvents.mockReturnValue({data: [event], isLoading: false, isError: false, error: null});
        renderEventsPage();
        mockNavigate.mockClear();

        fireEvent.click(screen.getByRole('tab', {name: 'Upcoming'}));
        fireEvent.click(screen.getByRole('button', {name: 'Event options'}));
        fireEvent.click(screen.getByText('Edit'));
        fireEvent.click(screen.getByTestId('event-form-submit'));
        expect(mockUpdateEvent).toHaveBeenCalledWith(expect.objectContaining({eventId: event.id}), expect.any(Object));

        const options = mockUpdateEvent.mock.calls.at(-1)?.[1] as {onSuccess: () => void};
        act(() => options.onSuccess());
        expect(screen.queryByTestId('mock-event-form-dialog')).not.toBeInTheDocument();
        expect(screen.getByRole('tab', {name: 'Upcoming'})).toHaveAttribute('aria-selected', 'true');
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test('given the mobile bottom navigation, when each section is chosen, then the corresponding handler runs', () => {
        renderEventsPage();
        mockNavigate.mockClear();

        fireEvent.click(screen.getByTestId('mock-overview-btn'));
        fireEvent.click(screen.getByTestId('mock-events-btn'));
        fireEvent.click(screen.getByTestId('mock-menu-btn'));

        expect(mockNavigate).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
        expect(screen.getByTestId('mock-bottom-nav')).toBeInTheDocument();
    });

    test('given a venue read failure, when the page renders, then the retryable error state exposes Go Back', () => {
        mockUseActiveVenue.mockReturnValue({
            id: 'dev-venue-001',
            name: 'Dev Venue',
            organizationId: 'org-1',
            isLoading: false,
            venuesError: true,
            venuesResolved: true,
            venues: [],
        });

        renderEventsPage();

        expect(screen.getByText('Unable to Load Venues')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Go Back'));
        expect(screen.getByText('Go Back')).toBeInTheDocument();
    });

    test('given the loading state, when the header back action is used, then navigation goes back', () => {
        mockEvents.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
            error: null,
        });

        renderEventsPage();
        mockNavigate.mockClear();

        fireEvent.click(screen.getByRole('button', {name: 'Go back'}));

        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
        expect(screen.getByRole('heading', {name: 'Events'})).toBeInTheDocument();
    });

    test('given the normal state, when the header back action is used, then navigation goes back', () => {
        renderEventsPage();
        mockNavigate.mockClear();

        fireEvent.click(screen.getByRole('button', {name: 'Go back'}));

        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
        expect(screen.getByRole('heading', {name: 'Events'})).toBeInTheDocument();
    });

    test('given the event form dialog, when it is closed, then navigation returns to the event list', () => {
        mockEvents.mockReturnValue({
            data: [createCardEvent({id: 'form-event'})],
            isLoading: false,
            isError: false,
            error: null,
        });
        mockUseParams.mockReturnValue({eventId: 'form-event'});
        mockUseLocation.mockReturnValue({
            pathname: '/operations/events/form-event/edit',
            search: '',
            hash: '',
            state: null,
            key: 'form',
        });
        mockNavigate.mockClear();

        renderEventsPage();

        expect(screen.getByTestId('mock-event-form-dialog')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('event-form-close'));

        expect(mockNavigate).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith('/operations/events');
    });
});
