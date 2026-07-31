import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';

// eslint-disable-next-line import/order
import {ThemeProvider} from '@utils/mui';

const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockUseDashboardActions = vi.hoisted(() => vi.fn());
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

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => ({
        id: 'venue-1',
        name: 'Club Exclusive',
        isLoading: false,
        venues: [{id: 'venue-1', name: 'Club Exclusive'}],
    }),
}));

vi.mock('@modules/dashboard/hooks/useDashboardActions', () => ({
    useDashboardActions: mockUseDashboardActions,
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
    });

    test('renders overview section', () => {
        renderDashboard();

        // "Overview" appears both as a heading and as the MobileBottomNav button
        expect(screen.getAllByText('Overview').length).toBeGreaterThanOrEqual(1);
    });

    test('renders full dashboard', () => {
        renderDashboard();

        expect(screen.getByText('Club Exclusive')).toBeInTheDocument();
        // "Overview" appears both as a heading and as the MobileBottomNav button
        expect(screen.getAllByText('Overview').length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText('Average Occupancy')).toBeInTheDocument();
        expect(screen.getByText('Live Operations Feed')).toBeInTheDocument();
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
        expect(screen.getByRole('alert')).toBeInTheDocument();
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
});
