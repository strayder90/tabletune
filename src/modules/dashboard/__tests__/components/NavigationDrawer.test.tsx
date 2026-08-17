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
            info: {version: '0.0.0', buildDate: '2026-05-30 17:21:27 UTC'},
            error: null,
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
        expect(screen.queryByText('Events')).not.toBeInTheDocument();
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

    test('renders a divider above every section title, including Dashboard', () => {
        renderDrawer(true, vi.fn());

        const dividers = document.querySelectorAll('.MuiDivider-root');
        // One divider per nav section (Dashboard, Operations, Administration, Analytics)
        expect(dividers).toHaveLength(4);

        // The first divider must sit directly above the Dashboard section title
        const dashboardTitle = screen.getAllByText('Dashboard')[0];
        const previousSibling = dashboardTitle.previousElementSibling;
        expect(previousSibling?.classList.contains('MuiDivider-root')).toBe(true);
    });

    test('stacks the date chip above the logout button in a column at all breakpoints', () => {
        renderDrawer(true, vi.fn());

        const dateChip = screen.getByText(/,/).closest('.MuiChip-root') as HTMLElement;
        const logoutButton = screen.getByRole('button', {name: /log out/i});

        // Chip and button live in the same Stack
        const stack = dateChip.closest('.MuiStack-root');
        expect(stack).toBe(logoutButton.closest('.MuiStack-root'));

        // Column order: chip (top) precedes button (bottom) in DOM
        expect(dateChip.compareDocumentPosition(logoutButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeGreaterThan(0);

        // The Stack declares its column direction unconditionally (no sm row override)
        const injectedCss = Array.from(document.querySelectorAll('style'))
            .map((styleElement) => styleElement.textContent ?? '')
            .join('');
        expect(injectedCss).toContain('flex-direction:column');
        expect(injectedCss).toContain('width:100%');
    });

    test('shows all section items', () => {
        renderDrawer(true, vi.fn());

        // Dashboard items — section header + nav item both say Dashboard
        expect(screen.getAllByText('Dashboard')).toHaveLength(2);
        expect(screen.getByText('Venues')).toBeInTheDocument();

        // Operations items
        expect(screen.getByText('Events')).toBeInTheDocument();
        expect(screen.getByText('Tables')).toBeInTheDocument();
        expect(screen.getByText('Reservations')).toBeInTheDocument();

        // Administration items
        expect(screen.getByText('Staff/Users')).toBeInTheDocument();
        expect(screen.getByText('Roles & Permissions')).toBeInTheDocument();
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
        fireEvent.click(screen.getByText('Events'));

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
            info: {version: '1.2.3', buildDate: '2026-05-30 12:00:00 UTC'},
            error: null,
        });
        renderDrawer(true, vi.fn());

        expect(screen.getByText('Version: v1.2.3')).toBeInTheDocument();
        expect(screen.getByText('2026-05-30 12:00:00 UTC')).toBeInTheDocument();
    });

    test('drawer paper reserves mobile bottom nav clearance (safe-area max with 80px fallback)', () => {
        renderDrawer(true, vi.fn());

        const injectedCss = Array.from(document.querySelectorAll('style'))
            .map((styleElement) => styleElement.textContent ?? '')
            .join('');

        // Modern browsers: clearance = flat 64px bar + safe-area inset, min 80px (MOBILE_NAV_LIFT)
        expect(injectedCss).toContain('max(80px, calc(64px + env(safe-area-inset-bottom)))');

        // Legacy Safari (<11.2, no env()/max()): the plain 80px declaration covers the bar
        expect(injectedCss).toMatch(/padding-bottom:\s*80px/);
    });

    test('drawer paper sm clearance is plain 0 without safe-area tokens', () => {
        renderDrawer(true, vi.fn());

        const smPaddingValues: string[] = [];

        for (const sheet of Array.from(document.styleSheets)) {
            let cssRules: CSSRule[] = [];

            try {
                cssRules = Array.from(sheet.cssRules);
            } catch {
                continue;
            }

            for (const rule of cssRules) {
                if (!(rule instanceof CSSMediaRule) || !rule.conditionText.includes('min-width:600px')) {
                    continue;
                }

                for (const innerRule of Array.from(rule.cssRules)) {
                    if (innerRule instanceof CSSStyleRule && innerRule.selectorText.includes('MuiDrawer-paper')) {
                        const value = innerRule.style.getPropertyValue('padding-bottom');

                        if (value) {
                            smPaddingValues.push(value);
                        }
                    }
                }
            }
        }

        // The sm breakpoint must not reserve any clearance (bottom nav is hidden from sm up),
        // and must never leak the safe-area/max() tokens into the sm rule.
        expect(smPaddingValues.length).toBeGreaterThan(0);

        for (const value of smPaddingValues) {
            expect(value).toBe('0px');
            expect(value).not.toContain('safe-area');
        }
    });
});
