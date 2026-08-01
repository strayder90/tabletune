import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent, act} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';

// eslint-disable-next-line import/order
import {ThemeProvider} from '@utils/mui';

const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockUseDashboardActions = vi.hoisted(() => vi.fn());
const mockUseDashboardOverview = vi.hoisted(() => vi.fn());
const mockNavigate = vi.hoisted(() => vi.fn());

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

vi.mock('@redux/hooks', () => ({
    useAppSelector: mockUseAppSelector,
    useAppDispatch: vi.fn(() => vi.fn()),
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectUser: vi.fn(),
}));

vi.mock('@redux/venue/VenueSlice', () => ({
    selectVenue: (id: string) => ({type: 'venue/selectVenue', payload: id}),
}));

vi.mock('@modules/dashboard/hooks/useDashboardActions', () => ({
    useDashboardActions: mockUseDashboardActions,
}));

vi.mock('@modules/dashboard/hooks/useDashboardOverview', () => ({
    useDashboardOverview: mockUseDashboardOverview,
}));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => ({
        id: 'venue-1',
        name: 'Club Exclusive',
        isLoading: false,
        venues: [{id: 'venue-1', name: 'Club Exclusive'}],
    }),
}));

// Mock MobileBottomNav to avoid duplicate "Overview" text conflicts
vi.mock('@modules/dashboard/components/MobileBottomNav', () => ({
    default: function MockMobileBottomNav(props: {
        value: string;
        // eslint-disable-next-line no-unused-vars
        onChange: (section: string) => void;
    }) {
        return (
            <div>
                <button data-testid='mock-overview-btn' onClick={() => props.onChange('overview')}>
                    Overview
                </button>
                <button data-testid='mock-events-btn' onClick={() => props.onChange('events')}>
                    Events
                </button>
                <button data-testid='mock-reservations-btn' onClick={() => props.onChange('reservations')}>
                    Reservations
                </button>
                <button data-testid='mock-menu-btn' onClick={() => props.onChange('menu')}>
                    Menu
                </button>
            </div>
        );
    },
}));

import type {DashboardMetricCard, UseDashboardOverviewResult} from '@modules/dashboard/types';
import {DashboardViewProvider} from '@modules/dashboard/hooks/useDashboardView';
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';
import Dashboard from '@modules/dashboard/pages/Dashboard';

function DrawerStateObserver(): React.JSX.Element {
    const {isDrawerOpen} = useDrawer();

    return <div data-testid='drawer-state'>{String(isDrawerOpen)}</div>;
}

const defaultActions = {
    handleLogout: vi.fn(),
    handleOpenEventFloor: vi.fn(),
    isLoggingOut: false,
    logoutError: null,
};

function makeMetric(overrides: Partial<DashboardMetricCard> & {id: string}): DashboardMetricCard {
    return {
        label: 'Metric',
        value: '0',
        description: 'Metric description',
        tone: 'primary',
        ...overrides,
    };
}

const emptyOverview: UseDashboardOverviewResult = {
    venueId: 'venue-1',
    activeEvent: null,
    metrics: [
        makeMetric({id: 'metric-reservations', label: 'Reservations', value: '0'}),
        makeMetric({id: 'metric-guests', label: 'Expected Guests', value: '0'}),
        makeMetric({id: 'metric-occupancy', label: 'Average Occupancy', value: '0%'}),
        makeMetric({id: 'metric-vip', label: 'VIP Tables', value: '0'}),
    ],
    feedItems: [],
    floorMap: null,
    tables: [],
    statusMap: {},
    isLoading: false,
    isError: false,
};

const activeOverview: UseDashboardOverviewResult = {
    ...emptyOverview,
    activeEvent: {
        id: 'evt-1',
        organizationId: 'org-1',
        venueId: 'venue-1',
        name: 'Neon Night',
        description: '',
        startDate: '2026-01-01T20:00:00.000Z',
        endDate: '2026-01-02T04:00:00.000Z',
        floorMapSnapshotId: 'snap-1',
        status: 'confirmed',
        isActive: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
    },
    metrics: [
        makeMetric({id: 'metric-reservations', label: 'Reservations', value: '12'}),
        makeMetric({id: 'metric-guests', label: 'Expected Guests', value: '80'}),
        makeMetric({id: 'metric-occupancy', label: 'Average Occupancy', value: '65%'}),
        makeMetric({id: 'metric-vip', label: 'VIP Tables', value: '3'}),
    ],
    feedItems: [
        {
            id: 'item-1',
            label: 'Table 1 — 4 guests — Confirmed',
            severity: 'medium',
            time: new Date().toISOString(),
        },
    ],
};

function renderDashboard() {
    return render(
        <MemoryRouter>
            <DrawerContextProvider>
                <DashboardViewProvider>
                    <ThemeProvider>
                        <Dashboard />
                        <DrawerStateObserver />
                    </ThemeProvider>
                </DashboardViewProvider>
            </DrawerContextProvider>
        </MemoryRouter>
    );
}

describe('Dashboard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseAppSelector.mockReturnValue(null);
        mockUseDashboardActions.mockReturnValue(defaultActions);
        mockUseDashboardOverview.mockReturnValue(emptyOverview);
    });

    test('renders overview section', () => {
        renderDashboard();

        // "Overview" appears both as a heading and as the MobileBottomNav button
        expect(screen.getAllByText('Overview').length).toBeGreaterThanOrEqual(1);
    });

    test('renders empty state when there are no active events', () => {
        renderDashboard();

        expect(screen.getByText('Club Exclusive')).toBeInTheDocument();
        // "Overview" appears both as a heading and as the MobileBottomNav button
        expect(screen.getAllByText('Overview').length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText('No data to show')).toBeInTheDocument();
        expect(screen.getByText('There is no current active event.')).toBeInTheDocument();
        expect(screen.getByText('No Active Events')).toBeInTheDocument();
        expect(screen.getByText('Set an event to active state to see its data here.')).toBeInTheDocument();
        expect(screen.queryByText('Average Occupancy')).not.toBeInTheDocument();
        expect(screen.queryByText('Live Operations Feed')).not.toBeInTheDocument();

        // Header: event row hidden, day row always visible, subtitle without "snapshot"
        expect(screen.queryByText('Neon Night')).not.toBeInTheDocument();
        expect(screen.queryByTestId('EventOutlinedIcon')).not.toBeInTheDocument();
        expect(screen.getByTestId('CalendarMonthOutlinedIcon')).toBeInTheDocument();
        expect(screen.getByText(/Tonight's operations/)).toBeInTheDocument();
        expect(screen.queryByText(/snapshot/)).not.toBeInTheDocument();
    });

    test('renders stat cards, floor preview, and live feed when an active event exists', () => {
        mockUseDashboardOverview.mockReturnValue(activeOverview);

        renderDashboard();

        expect(screen.getByText('Average Occupancy')).toBeInTheDocument();
        expect(screen.getByText('65%')).toBeInTheDocument();
        expect(screen.getByText('Floor Preview')).toBeInTheDocument();
        expect(screen.getByText('Live Operations Feed')).toBeInTheDocument();
        expect(screen.getByText('Recent Activity')).toBeInTheDocument();
        expect(screen.getByText('Table 1 — 4 guests — Confirmed')).toBeInTheDocument();
        // "Reservations" appears as a stat card label and as the MobileBottomNav button
        expect(screen.getAllByText('Reservations').length).toBeGreaterThanOrEqual(1);
        expect(screen.queryByText('No data to show')).not.toBeInTheDocument();
        expect(screen.queryByText('Set an event to active state to see its data here.')).not.toBeInTheDocument();

        // Header: event row (icon + name) and day row render; subtitle without "snapshot"
        expect(screen.getByText('Neon Night')).toBeInTheDocument();
        expect(screen.getByTestId('EventOutlinedIcon')).toBeInTheDocument();
        expect(screen.getByTestId('CalendarMonthOutlinedIcon')).toBeInTheDocument();
        expect(screen.getByText(/Tonight's operations/)).toBeInTheDocument();
        expect(screen.queryByText(/snapshot/)).not.toBeInTheDocument();

        // DOM order: event row precedes the day row
        const eventRow = screen.getByText('Neon Night');
        const dayRow = screen.getByText(/Tonight's operations/);
        expect(eventRow.compareDocumentPosition(dayRow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    test('renders a loading spinner while the overview is loading', () => {
        mockUseDashboardOverview.mockReturnValue({...emptyOverview, isLoading: true});

        renderDashboard();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText('No Active Events')).not.toBeInTheDocument();
        expect(screen.queryByText('Live Operations Feed')).not.toBeInTheDocument();

        // Header stays intact while the spinner shows
        expect(screen.getAllByText('Overview').length).toBeGreaterThanOrEqual(1);
        expect(screen.getByTestId('CalendarMonthOutlinedIcon')).toBeInTheDocument();
        expect(screen.getByText(/Tonight's operations/)).toBeInTheDocument();
    });

    test('renders an error alert when the overview fails to load', () => {
        mockUseDashboardOverview.mockReturnValue({...emptyOverview, isError: true});

        renderDashboard();

        expect(screen.getByText('Failed to load dashboard data.')).toBeInTheDocument();

        // Header stays intact alongside the error alert
        expect(screen.getAllByText('Overview').length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText(/Tonight's operations/)).toBeInTheDocument();
    });

    test('does not render the events section on dashboard', () => {
        renderDashboard();

        // Events have a dedicated page (/operations/events) — no events section here
        expect(screen.queryByText('Upcoming Events')).not.toBeInTheDocument();
        expect(screen.queryByText('Select an event to jump into floor/table management.')).not.toBeInTheDocument();
    });

    test('displays logout error alert', () => {
        mockUseDashboardActions.mockReturnValue({
            ...defaultActions,
            logoutError: 'Failed to log out',
        });

        renderDashboard();

        expect(screen.getByText('Failed to log out')).toBeInTheDocument();
        // Info banner (no active event) + error alert are both role="alert"
        expect(screen.getAllByRole('alert')).toHaveLength(2);
    });

    test('display name uses user name when available', () => {
        mockUseAppSelector.mockReturnValue({
            uid: '1',
            name: 'John',
            email: 'john@example.com',
        });

        renderDashboard();

        expect(screen.getByText('John')).toBeInTheDocument();
    });

    test('display name falls back to email when name is empty', () => {
        mockUseAppSelector.mockReturnValue({
            uid: '1',
            name: '',
            email: 'john@example.com',
        });

        renderDashboard();

        expect(screen.getByText('John')).toBeInTheDocument();
    });

    test('display name falls back to default when no name or email', () => {
        mockUseAppSelector.mockReturnValue({
            uid: '1',
            name: null,
            email: null,
        });

        renderDashboard();

        expect(screen.getByText('Operator')).toBeInTheDocument();
    });

    test('menu button toggles drawer open and closed', () => {
        renderDashboard();

        // Drawer starts closed
        expect(screen.getByTestId('drawer-state')).toHaveTextContent('false');

        // First click → opens drawer
        fireEvent.click(screen.getByTestId('mock-menu-btn'));
        expect(screen.getByTestId('drawer-state')).toHaveTextContent('true');

        // Second click → closes drawer
        fireEvent.click(screen.getByTestId('mock-menu-btn'));
        expect(screen.getByTestId('drawer-state')).toHaveTextContent('false');
    });

    test('events button navigates to dedicated events page via MobileBottomNav', () => {
        renderDashboard();

        fireEvent.click(screen.getByTestId('mock-events-btn'));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/events');
    });

    test('reservations button navigates to dedicated reservations page via MobileBottomNav', () => {
        renderDashboard();

        fireEvent.click(screen.getByTestId('mock-reservations-btn'));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
    });

    test('refreshes feed relative times on the 30s tick', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-01-01T12:00:00.000Z'));

        mockUseDashboardOverview.mockReturnValue({
            ...activeOverview,
            feedItems: [
                {
                    id: 'item-1',
                    label: 'Table 1 — 4 guests — Confirmed',
                    severity: 'medium',
                    time: '2026-01-01T11:58:30.000Z',
                },
            ],
        });

        try {
            renderDashboard();

            // 90s old → 1m ago
            expect(screen.getByText('1m ago')).toBeInTheDocument();

            act(() => {
                vi.advanceTimersByTime(30_000);
            });

            // 120s old → 2m ago (relative time re-evaluated on the tick)
            expect(screen.getByText('2m ago')).toBeInTheDocument();
            expect(screen.queryByText('1m ago')).not.toBeInTheDocument();
        } finally {
            vi.useRealTimers();
        }
    });

    test('does not schedule the 30s tick when there is no active event', () => {
        vi.useFakeTimers();
        const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');

        try {
            renderDashboard();

            // Empty state — no feed rendered, so the 30s tick must not be scheduled
            expect(setIntervalSpy).not.toHaveBeenCalledWith(expect.any(Function), 30_000);

            act(() => {
                vi.advanceTimersByTime(60_000);
            });

            // No re-render side effect: dashboard stays in the empty state
            expect(screen.getByText('No data to show')).toBeInTheDocument();
            expect(screen.queryByText('Live Operations Feed')).not.toBeInTheDocument();
        } finally {
            setIntervalSpy.mockRestore();
            vi.useRealTimers();
        }
    });
});
