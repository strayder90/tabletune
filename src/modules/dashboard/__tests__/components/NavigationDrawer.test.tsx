import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';

// eslint-disable-next-line import/order
import {ThemeProvider} from '@utils/mui';

const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockUseDashboardActions = vi.hoisted(() => vi.fn());
const mockUseDashboardView = vi.hoisted(() => vi.fn());
const mockUseBuildInfo = vi.hoisted(() => vi.fn());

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

vi.mock('@modules/dashboard/hooks/useDashboardView', () => ({
    useDashboardView: mockUseDashboardView,
}));

vi.mock('@modules/app/hooks/useBuildInfo', () => ({
    useBuildInfo: mockUseBuildInfo,
}));

import NavigationDrawer from '@modules/dashboard/components/NavigationDrawer';

const defaultUser = {uid: '1', name: 'Alex', email: 'alex@venue.com'};
const defaultActions = {
    handleLogout: vi.fn(),
    handleOpenEventFloor: vi.fn(),
    isLoggingOut: false,
    logoutError: null,
};

function renderDrawer(open: boolean = true, onClose: () => void = vi.fn()) {
    return render(
        <MemoryRouter>
            <ThemeProvider>
                <NavigationDrawer open={open} onClose={onClose} />
            </ThemeProvider>
        </MemoryRouter>
    );
}

describe('NavigationDrawer', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseAppSelector.mockReturnValue(defaultUser);
        mockUseDashboardActions.mockReturnValue({...defaultActions, handleLogout: vi.fn()});
        mockUseDashboardView.mockReturnValue({
            mobileSection: 'overview',
            setMobileSection: vi.fn(),
        });
        mockUseBuildInfo.mockReturnValue({
            version: '0.0.0',
            buildDate: '2026-05-30 17:21:27 UTC',
        });
    });

    test('renders when open', () => {
        renderDrawer(true, vi.fn());

        // Drawer root element should be in the DOM (rendered in portal)
        expect(document.querySelector('.MuiDrawer-root')).toBeInTheDocument();

        // Greeting and user name should be visible
        expect(screen.getByText(/Good/i)).toBeInTheDocument();
        expect(screen.getByText('Alex')).toBeInTheDocument();
    });

    test('hidden when closed', () => {
        renderDrawer(false, vi.fn());

        // Content inside the drawer should NOT be rendered when closed
        expect(screen.queryByText(/Good/i)).not.toBeInTheDocument();
        expect(screen.queryByText('Alex')).not.toBeInTheDocument();
        expect(screen.queryByText('Events Management')).not.toBeInTheDocument();
    });

    test('shows greeting and user name', () => {
        mockUseAppSelector.mockReturnValue({
            uid: '1',
            name: 'Serena',
            email: 'serena@venue.com',
        });
        renderDrawer(true, vi.fn());

        expect(screen.getByText(/Good/i)).toBeInTheDocument();
        expect(screen.getByText('Serena')).toBeInTheDocument();
    });

    test('shows date chip', () => {
        renderDrawer(true, vi.fn());

        // formatOperationsDate returns a string like "Saturday, May 30"
        // Find the chip by its comma-containing date text (the only text with a comma in the drawer)
        const dateChip = screen.getByText(/,/);
        expect(dateChip).toBeInTheDocument();
        // Verify it is inside a Chip element
        expect(dateChip.closest('.MuiChip-root')).toBeInTheDocument();
    });

    test('shows all section items', () => {
        renderDrawer(true, vi.fn());

        // Dashboard items — section header + nav item both say Dashboard
        expect(screen.getAllByText('Dashboard')).toHaveLength(2);
        expect(screen.getByText('Venues')).toBeInTheDocument();

        // Operations items
        expect(screen.getByText('Events Management')).toBeInTheDocument();
        expect(screen.getByText('Table Management')).toBeInTheDocument();
        expect(screen.getByText('Reservations')).toBeInTheDocument();

        // Administration items
        expect(screen.getByText('Staff/Users')).toBeInTheDocument();
        expect(screen.getByText('Permissions/Roles')).toBeInTheDocument();
        expect(screen.getByText('Venue Settings')).toBeInTheDocument();

        // Analytics item
        expect(screen.getByText('Reports Dashboard')).toBeInTheDocument();
    });

    test('analytics section is disabled with coming soon badge', () => {
        const onClose = vi.fn();
        renderDrawer(true, onClose);

        // "Coming soon" badge should be visible
        expect(screen.getByText('Coming soon')).toBeInTheDocument();

        // Click the disabled "Reports Dashboard" item
        fireEvent.click(screen.getByText('Reports Dashboard'));

        // onClose should NOT be called because the item is disabled
        expect(onClose).not.toHaveBeenCalled();
    });

    test('logout button calls handleLogout', () => {
        const handleLogout = vi.fn();
        mockUseDashboardActions.mockReturnValue({
            ...defaultActions,
            handleLogout,
            isLoggingOut: false,
        });
        renderDrawer(true, vi.fn());

        const logoutButton = screen.getByRole('button', {name: /log out/i});
        expect(logoutButton).toBeInTheDocument();
        expect(logoutButton).not.toBeDisabled();

        fireEvent.click(logoutButton);

        expect(handleLogout).toHaveBeenCalledTimes(1);
    });

    test('disables logout button while logging out', () => {
        mockUseDashboardActions.mockReturnValue({
            ...defaultActions,
            handleLogout: vi.fn(),
            isLoggingOut: true,
        });
        renderDrawer(true, vi.fn());

        const logoutButton = screen.getByRole('button', {name: /logging out/i});
        expect(logoutButton).toBeInTheDocument();
        expect(logoutButton).toBeDisabled();
    });

    test('close button calls onClose', () => {
        const onClose = vi.fn();
        renderDrawer(true, onClose);

        // The close button contains CloseRoundedIcon (which has data-testid from MUI)
        const closeIcon = screen.getByTestId('CloseRoundedIcon');
        const closeButton = closeIcon.closest('button');
        expect(closeButton).toBeInTheDocument();

        fireEvent.click(closeButton!);

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('nav item click calls onClose', () => {
        const onClose = vi.fn();
        renderDrawer(true, onClose);

        // Click an active Operations item
        fireEvent.click(screen.getByText('Events Management'));

        // handleNavClick calls navigate(path) then onClose()
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('clicking Dashboard nav item sets mobileSection to overview', () => {
        const setMobileSection = vi.fn();
        mockUseDashboardView.mockReturnValue({
            mobileSection: 'overview',
            setMobileSection,
        });
        const onClose = vi.fn();
        renderDrawer(true, onClose);

        // "Dashboard" appears as both a section title and a nav item button
        // Pick the one inside a ListItemButton (the nav item)
        const dashboardNavItem = screen.getAllByText('Dashboard')[1];
        fireEvent.click(dashboardNavItem);

        expect(setMobileSection).toHaveBeenCalledTimes(1);
        expect(setMobileSection).toHaveBeenCalledWith('overview');
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('display name falls back to email prefix when name is empty', () => {
        mockUseAppSelector.mockReturnValue({
            uid: '1',
            name: '',
            email: 'john@venue.com',
        });
        renderDrawer(true, vi.fn());

        // Should display "John" (capitalized email prefix)
        expect(screen.getByText('John')).toBeInTheDocument();
    });

    test('display name falls back to Operator when name and email are null', () => {
        mockUseAppSelector.mockReturnValue({
            uid: '1',
            name: null,
            email: null,
        });
        renderDrawer(true, vi.fn());

        expect(screen.getByText('Operator')).toBeInTheDocument();
    });

    test('shows TableTune branding in footer', () => {
        renderDrawer(true, vi.fn());

        expect(screen.getByText('TableTune')).toBeInTheDocument();
    });

    test('shows version and build date in footer when build info is available', () => {
        mockUseBuildInfo.mockReturnValue({
            version: '1.2.3',
            buildDate: '2026-05-30 12:00:00 UTC',
        });
        renderDrawer(true, vi.fn());

        expect(screen.getByText('Version: v1.2.3')).toBeInTheDocument();
        expect(screen.getByText('2026-05-30 12:00:00 UTC')).toBeInTheDocument();
    });
});
