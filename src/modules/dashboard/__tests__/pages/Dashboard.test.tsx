import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';

// eslint-disable-next-line import/order
import {ThemeProvider} from '@utils/mui';

const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockUseDashboardActions = vi.hoisted(() => vi.fn());

vi.mock('@redux/hooks', () => ({
    useAppSelector: mockUseAppSelector,
    useAppDispatch: vi.fn(() => vi.fn()),
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectUser: vi.fn(),
}));

vi.mock('@modules/dashboard/hooks/useDashboardActions', () => ({
    useDashboardActions: mockUseDashboardActions,
}));

// Mock MobileBottomNav to avoid duplicate "Overview" text conflicts
vi.mock('@modules/dashboard/components/MobileBottomNav', () => ({
    default: function MockMobileBottomNav() {
        return <div data-testid='mock-mobile-bottom-nav' />;
    },
}));

import Dashboard from '@modules/dashboard/pages/Dashboard';

const defaultActions = {
    handleLogout: vi.fn(),
    handleOpenEventFloor: vi.fn(),
    isLoggingOut: false,
    logoutError: null,
};

function renderDashboard() {
    return render(
        <ThemeProvider>
            <Dashboard />
        </ThemeProvider>
    );
}

describe('Dashboard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseAppSelector.mockReturnValue(null);
        mockUseDashboardActions.mockReturnValue(defaultActions);
    });

    test('renders loading state initially', () => {
        const {container} = renderDashboard();

        expect(screen.getByText('Overview')).toBeInTheDocument();
        expect(container.querySelector('.MuiSkeleton-root')).toBeTruthy();
    });

    test('renders full dashboard after loading', async () => {
        renderDashboard();

        await waitFor(() => {
            expect(screen.getByText('Balkan Night')).toBeInTheDocument();
        });

        expect(screen.getByText('Club Exclusive')).toBeInTheDocument();
        expect(screen.getByText('Overview')).toBeInTheDocument();
        expect(screen.getByText('Average Occupancy')).toBeInTheDocument();
        expect(screen.getByText('Upcoming Events')).toBeInTheDocument();
        expect(screen.getByText('Upcoming')).toBeInTheDocument();
        expect(screen.getByText('View all Events')).toBeInTheDocument();
        expect(screen.getByText('Live Operations Feed')).toBeInTheDocument();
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

    test('tab switching shows search field in All Events tab', async () => {
        renderDashboard();

        await waitFor(() => {
            expect(screen.getByText('Balkan Night')).toBeInTheDocument();
        });

        expect(screen.queryByPlaceholderText('Search events...')).not.toBeInTheDocument();

        fireEvent.click(screen.getByText('View all Events'));

        expect(screen.getByPlaceholderText('Search events...')).toBeInTheDocument();
    });

    test('search filters events', async () => {
        renderDashboard();

        await waitFor(() => {
            expect(screen.getByText('Balkan Night')).toBeInTheDocument();
        });

        fireEvent.click(screen.getByText('View all Events'));

        const searchField = screen.getByPlaceholderText('Search events...');
        fireEvent.change(searchField, {target: {value: 'Techno'}});

        expect(screen.getByText('Techno Saturday')).toBeInTheDocument();
        expect(screen.queryByText('Balkan Night')).not.toBeInTheDocument();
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
});
