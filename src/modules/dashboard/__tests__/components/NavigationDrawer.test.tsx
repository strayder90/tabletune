import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent, within} from '@testing-library/react';
import {MemoryRouter, useNavigate} from 'react-router-dom';

// eslint-disable-next-line import/order
import {ThemeProvider} from '@utils/mui';

import {createDenyAllGate, createPermissionGate, createRoleGate} from '@/testing/permissionGate';
import {PermissionAction} from '@/utils/permission';
import NavigationDrawer from '@modules/dashboard/components/NavigationDrawer';

const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockUseTrialDaysLeft = vi.hoisted(() => vi.fn<() => number | null>(() => null));
const mockUseDashboardActions = vi.hoisted(() => vi.fn());
const mockUsePermissionGate = vi.hoisted(() => vi.fn());
const mockUseReservationMode = vi.hoisted(() => vi.fn());
const mockUseSignedInPerson = vi.hoisted(() => vi.fn());
const mockUseActiveVenue = vi.hoisted(() => vi.fn());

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

vi.mock('@/hooks/useSignedInPerson', () => ({useSignedInPerson: mockUseSignedInPerson}));

vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: mockUseActiveVenue}));

vi.mock('@/hooks/useReservationMode', () => ({useReservationMode: mockUseReservationMode}));

vi.mock('@/hooks/organizations.hooks', () => ({useTrialDaysLeft: mockUseTrialDaysLeft}));

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: mockUsePermissionGate,
}));

const defaultUser = {uid: '1'};
const alex = {name: 'Alex Ash', email: 'alex@venue.com', role: 'Manager'};
const defaultActions = {
    handleLogout: vi.fn(),
    handleOpenEventFloor: vi.fn(),
    isLoggingOut: false,
    logoutError: null,
};

function renderDrawer(open: boolean = true, onClose: () => void = vi.fn(), expandSections: boolean = true) {
    const result = render(
        <MemoryRouter>
            <ThemeProvider>
                <NavigationDrawer open={open} onClose={onClose} />
            </ThemeProvider>
        </MemoryRouter>
    );

    if (open && expandSections) {
        for (const section of screen.getAllByRole('button', {name: /Toggle .+ section/})) {
            if (section.getAttribute('aria-expanded') === 'false') fireEvent.click(section);
        }
    }

    return result;
}

describe('NavigationDrawer', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseAppSelector.mockReturnValue(defaultUser);
        mockUseSignedInPerson.mockReturnValue(alex);
        mockUseActiveVenue.mockReturnValue({name: 'Bella Vista'});
        mockUseDashboardActions.mockReturnValue({...defaultActions, handleLogout: vi.fn()});
        // Default: a fully permitted role, so existing assertions about the full
        // menu keep their meaning. Suites that assert hiding override this.
        mockUsePermissionGate.mockReturnValue(createPermissionGate());
        mockUseReservationMode.mockReturnValue({canOpenSchedule: true});
    });

    test('switches the open drawer and remembers the selection after remount', () => {
        localStorage.removeItem('tabletune.theme');
        const drawer = renderDrawer(true, vi.fn(), false);
        fireEvent.click(screen.getByRole('button', {name: 'Switch to light mode'}));
        expect(screen.getByRole('button', {name: 'Switch to dark mode'})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Log Out'})).toHaveTextContent(/^$/);
        drawer.unmount();
        renderDrawer(true, vi.fn(), false);
        fireEvent.click(screen.getByRole('button', {name: 'Switch to dark mode'}));
        expect(screen.getByRole('button', {name: 'Switch to light mode'})).toBeInTheDocument();
        localStorage.removeItem('tabletune.theme');
    });

    test.each([
        [24, 'Free trial: 24 days left'],
        [1, 'Free trial: 1 day left'],
        [0, 'Free trial: ended'],
    ])('tells the owner about the free trial with %i days to go', (days, text) => {
        mockUseTrialDaysLeft.mockReturnValueOnce(days);
        renderDrawer(true, vi.fn(), false);

        expect(screen.getByRole('alert')).toHaveTextContent(text);
    });

    test('says nothing about a free trial when there is none', () => {
        renderDrawer();

        expect(screen.queryByText(/Free trial/)).not.toBeInTheDocument();
    });

    test('hides the schedule when neither an active event nor day-to-day operations are available', () => {
        mockUseReservationMode.mockReturnValue({canOpenSchedule: false});
        renderDrawer();
        expect(screen.queryByText('Restaurant Schedule')).not.toBeInTheDocument();
        expect(screen.getByText('Reservations')).toBeInTheDocument();
    });

    test('the admin of TableTune sees only the Administration page', () => {
        mockUsePermissionGate.mockReturnValue(createPermissionGate({isBypass: true, userRole: 'super_admin'}));
        renderDrawer();

        expect(screen.getByText('Requests')).toBeInTheDocument();
        expect(screen.getByText('Customers')).toBeInTheDocument();
        for (const name of ['Venues', 'Reservations', 'Settings', 'Contact Support']) expect(screen.queryByText(name)).not.toBeInTheDocument();
    });

    test('an owner does not see the Administration page of TableTune', () => {
        mockUsePermissionGate.mockReturnValue(createPermissionGate({isBypass: true, userRole: 'venue_owner'}));
        renderDrawer();

        expect(screen.getByText('Venues')).toBeInTheDocument();
        expect(screen.queryByText('Customers')).not.toBeInTheDocument();
    });

    test('renders when open', () => {
        renderDrawer(true, vi.fn());

        // Drawer root element should be in the DOM (rendered in portal)
        expect(document.querySelector('.MuiDrawer-root')).toBeInTheDocument();

        // Greeting and user name should be visible
        expect(screen.getByText(/Good/i)).toBeInTheDocument();
        expect(screen.getByText('Alex Ash')).toBeInTheDocument();
    });

    test('hidden when closed', () => {
        renderDrawer(false, vi.fn());

        // Content inside the drawer should NOT be rendered when closed
        expect(screen.queryByText(/Good/i)).not.toBeInTheDocument();
        expect(screen.queryByText('Alex Ash')).not.toBeInTheDocument();
        expect(screen.queryByText('Events')).not.toBeInTheDocument();
    });

    test('shows who is signed in, and leaves out what is not known', () => {
        const drawer = renderDrawer();
        const person = within(screen.getByRole('region', {name: 'Signed in as'}));

        for (const text of ['Alex Ash', 'alex@venue.com', 'Bella Vista', 'Manager']) expect(person.getByText(text)).toBeInTheDocument();
        drawer.unmount();
        mockUseSignedInPerson.mockReturnValue({name: 'Operator', email: null, role: null});
        mockUseActiveVenue.mockReturnValue({name: undefined});
        renderDrawer();

        // Only the date is left.
        expect(screen.getByRole('region', {name: 'Signed in as'}).querySelectorAll('.MuiChip-root')).toHaveLength(1);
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

    test('opens only Dashboard by default and lets users expand the other sections', () => {
        renderDrawer(true, vi.fn(), false);

        expect(screen.getByRole('button', {name: 'Toggle Dashboard section'})).toHaveAttribute('aria-expanded', 'true');
        for (const title of ['Operations', 'Administration', 'Analytics / Reports']) {
            expect(screen.getByRole('button', {name: `Toggle ${title} section`})).toHaveAttribute('aria-expanded', 'false');
        }
        expect(screen.queryByText('Events')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Toggle Operations section'}));
        expect(screen.getByText('Events')).toBeInTheDocument();
    });

    test('keeps the current page section open on reopening and switches it after moving to another section', () => {
        function Harness() {
            const [open, setOpen] = React.useState(true);
            const navigate = useNavigate();

            return <>
                <button onClick={() => setOpen(true)}>Open menu</button>
                <button onClick={() => navigate('/operations/events/e1/floors/f1')}>Open event floor</button>
                <NavigationDrawer open={open} onClose={() => setOpen(false)} />
            </>;
        }

        render(<MemoryRouter initialEntries={['/dashboard']}><ThemeProvider><Harness /></ThemeProvider></MemoryRouter>);

        function expectOnlyOpen(title: string) {
            const open = screen.getAllByRole('button', {name: /Toggle .+ section/})
                .filter((section) => section.getAttribute('aria-expanded') === 'true');

            expect(open).toHaveLength(1);
            expect(open[0]).toHaveAccessibleName(`Toggle ${title} section`);
        }

        function visit(section: string, item: string) {
            fireEvent.click(screen.getByRole('button', {name: `Toggle ${section} section`}));
            fireEvent.click(screen.getByText(item));
            fireEvent.click(screen.getByText('Open menu'));
        }

        expectOnlyOpen('Dashboard');
        visit('Operations', 'Events');
        expectOnlyOpen('Operations');
        fireEvent.click(screen.getByText('Open event floor'));
        expectOnlyOpen('Operations');
        visit('Administration', 'Staff/Users');
        expectOnlyOpen('Administration');
    });

    test('offers the four languages and remembers the selection on this device for the user', () => {
        window.localStorage.removeItem('tabletune.language.1');
        const drawer = renderDrawer(true, vi.fn(), false);

        fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Language: English'}));
        expect(screen.getAllByRole('option').filter((option) => option.getAttribute('aria-disabled') !== 'true').map((option) => option.textContent))
            .toEqual(['English', 'German', 'Serbian', 'Turkish']);
        fireEvent.click(screen.getByRole('option', {name: 'Serbian'}));
        expect(window.localStorage.getItem('tabletune.language.1')).toBe('sr');
        drawer.unmount();

        renderDrawer(true, vi.fn(), false);
        expect(screen.getByRole('combobox', {name: 'Language: Serbian'})).toHaveTextContent('SR');
        window.localStorage.removeItem('tabletune.language.1');
    });

    test('lets users collapse and reopen navigation sections', () => {
        renderDrawer(true, vi.fn());

        const section = screen.getByRole('button', {name: 'Toggle Operations section'});
        expect(section).toHaveAttribute('aria-expanded', 'true');
        fireEvent.click(section);
        expect(section).toHaveAttribute('aria-expanded', 'false');
        fireEvent.click(section);
        expect(section).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByText('Events')).toBeInTheDocument();
    });

    test('provides one logout action after the navigation sections', () => {
        renderDrawer(true, vi.fn());

        const dateChip = screen.getByText(/,/).closest('.MuiChip-root') as HTMLElement;
        const logoutButton = screen.getByRole('button', {name: /log out/i});

        expect(screen.getAllByRole('button', {name: /log out/i})).toHaveLength(1);
        expect(dateChip.compareDocumentPosition(logoutButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeGreaterThan(0);
        expect(screen.getByRole('button', {name: 'Toggle Analytics / Reports section'})
            .compareDocumentPosition(logoutButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeGreaterThan(0);
    });

    test('opens Contact Support for every role and closes the drawer', () => {
        mockUsePermissionGate.mockReturnValue(createDenyAllGate());
        const onClose = vi.fn();
        render(
            <MemoryRouter>
                <ThemeProvider>
                    <NavigationDrawer open onClose={onClose} />
                </ThemeProvider>
            </MemoryRouter>
        );
        const support = screen.getByRole('button', {name: 'Contact Support'});
        expect(support).not.toHaveAttribute('aria-current');

        fireEvent.click(support);

        expect(onClose).toHaveBeenCalledTimes(1);
        expect(support).toHaveAttribute('aria-current', 'page');
    });

    test('offers Pricing right above Contact Support to the main owner, and opens it with one click', () => {
        mockUsePermissionGate.mockReturnValue(createPermissionGate({isBypass: true, isMainOwner: true, userRole: 'venue_owner'}));
        const onClose = vi.fn();
        renderDrawer(true, onClose);
        const rows = screen.getAllByRole('button').map((button) => button.textContent);

        expect(rows.indexOf('Contact Support')).toBe(rows.indexOf('Pricing') + 1);
        fireEvent.click(screen.getByRole('button', {name: 'Pricing'}));
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('button', {name: 'Pricing'})).toHaveAttribute('aria-current', 'page');
    });

    test.each([
        ['a second owner', {isBypass: true, userRole: 'venue_owner'}],
        ['a manager with every permission', {userRole: 'manager'}],
    ] as const)('does not show Pricing to %s', (_who, gate) => {
        mockUsePermissionGate.mockReturnValue(createPermissionGate(gate));
        renderDrawer();

        expect(screen.queryByText('Pricing')).not.toBeInTheDocument();
        expect(screen.getByText('Contact Support')).toBeInTheDocument();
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
        expect(screen.getByText('Settings')).toBeInTheDocument();

        // Analytics item
        expect(screen.getByText('Analytics & Reports')).toBeInTheDocument();
    });

    test('analytics entry is enabled and navigates to /analytics for an authorized user', () => {
        const onClose = vi.fn();
        renderDrawer(true, onClose);

        // The capability-gated entry has replaced the disabled placeholder
        expect(screen.queryByText('Coming soon')).not.toBeInTheDocument();
        expect(screen.getByText('Analytics & Reports')).toBeInTheDocument();

        fireEvent.click(screen.getByText('Analytics & Reports'));

        expect(onClose).toHaveBeenCalledTimes(1);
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

    test('clicking the Dashboard nav item closes the drawer', () => {
        const onClose = vi.fn();
        renderDrawer(true, onClose);

        // "Dashboard" appears as both a section title and a nav item button
        // Pick the one inside a ListItemButton (the nav item)
        const dashboardNavItem = screen.getAllByText('Dashboard')[1];
        fireEvent.click(dashboardNavItem);

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('drawer paper reserves mobile bottom nav clearance (safe-area max with 92px fallback)', () => {
        renderDrawer(true, vi.fn());

        const injectedCss = Array.from(document.querySelectorAll('style'))
            .map((styleElement) => styleElement.textContent ?? '')
            .join('');

        // Modern browsers: clearance = 76px strip + safe-area inset, min 92px (MOBILE_NAV_LIFT)
        expect(injectedCss).toContain('max(92px, calc(76px + env(safe-area-inset-bottom)))');

        // Legacy Safari (<11.2, no env()/max()): the plain 92px declaration covers the bar
        expect(injectedCss).toMatch(/padding-bottom:\s*92px/);
    });

    test('drawer paper sm clearance is plain 0 without safe-area tokens', () => {
        renderDrawer(true, vi.fn());

        const smPaddingValues: string[] = [];

        for (const sheet of Array.from(document.styleSheets)) {
            let cssRules: CSSRule[];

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

    describe('permission-filtered navigation', () => {
        test('given a role without floors READ, when the drawer opens, then Floors is hidden and Venues stays', () => {
            // GIVEN the signed-in role can read venues but not floors
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['venues']}));

            // WHEN the drawer renders
            renderDrawer(true, vi.fn());

            // THEN only the permitted destination is listed
            expect(screen.getByText('Venues')).toBeInTheDocument();
            expect(screen.queryByText('Floors')).not.toBeInTheDocument();
        });

        test('given a role without dashboard.view, when the drawer opens, then the Dashboard nav item is hidden', () => {
            // GIVEN the role can read the CRUD destinations but lacks the capability
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['venues', 'floors']}));

            // WHEN the drawer renders
            renderDrawer(true, vi.fn());

            // THEN "Dashboard" survives only as the section title, not as a destination
            expect(screen.getAllByText('Dashboard')).toHaveLength(1);
            expect(screen.queryByRole('button', {name: /^Dashboard$/})).not.toBeInTheDocument();
        });

        test('given a role without roles.manage, when the drawer opens, then Roles & Permissions is hidden', () => {
            // GIVEN a role with no capabilities and no administration resources
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['events']}));

            // WHEN the drawer renders
            renderDrawer(true, vi.fn());

            // THEN the capability-gated entry is absent
            expect(screen.queryByText('Roles & Permissions')).not.toBeInTheDocument();
        });

        // Phase 2 route parity: /admin/roles* is allow-listed to manager (the
        // rules authorize role-doc writes by enum), so the nav entry must not
        // out-share the route guard.
        test('given a staff role carrying roles.manage, when the drawer opens, then Roles & Permissions is hidden', () => {
            // GIVEN a custom role doc holding roles.manage at the staff level
            mockUsePermissionGate.mockReturnValue(
                createPermissionGate({userRole: 'staff', hasCapability: (key) => key === 'roles.manage'})
            );

            // WHEN the drawer renders
            renderDrawer(true, vi.fn());

            // THEN the entry is hidden (no dead-end nav into a denied route)
            expect(screen.queryByText('Roles & Permissions')).not.toBeInTheDocument();
            expect(screen.queryByText('Analytics & Reports')).not.toBeInTheDocument();
        });

        test('given a manager role carrying roles.manage, when the drawer opens, then Roles & Permissions is shown', () => {
            // GIVEN the allow-listed level plus the capability
            mockUsePermissionGate.mockReturnValue(
                createPermissionGate({userRole: 'manager', hasCapability: (key) => key === 'roles.manage'})
            );

            // WHEN the drawer renders
            renderDrawer(true, vi.fn());

            // THEN the entry is listed
            expect(screen.getByText('Roles & Permissions')).toBeInTheDocument();
        });

        test('given a bypass user, when the drawer opens, then Roles & Permissions is shown', () => {
            // GIVEN an org administrator whose level has not resolved yet
            mockUsePermissionGate.mockReturnValue(createPermissionGate({isBypass: true, userRole: null}));

            // WHEN the drawer renders
            renderDrawer(true, vi.fn());

            // THEN the allow-list never hides an admin's own admin surface
            expect(screen.getByText('Roles & Permissions')).toBeInTheDocument();
        });

        test('given venues READ but not venues UPDATE, when the drawer opens, then Settings stays visible', () => {
            // GIVEN a read-only venue role: "Venues" is listed and the ungated
            // Settings hub is listed too — the catalogue carries no data or
            // action of its own, so a missing UPDATE bit must not block it
            mockUsePermissionGate.mockReturnValue(createPermissionGate({
                can: (resource, action) => resource === 'venues' && action === PermissionAction.READ,
            }));

            // WHEN the drawer renders
            renderDrawer(true, vi.fn());

            // THEN the switcher destination and the settings destination are both visible
            expect(screen.getByText('Venues')).toBeInTheDocument();
            expect(screen.getByText('Settings')).toBeInTheDocument();
        });

        test('given a deny-all role, when the drawer opens, then Settings stays visible', () => {
            // GIVEN no CRUD bit and no capability at all
            mockUsePermissionGate.mockReturnValue(createDenyAllGate());

            // WHEN the drawer renders
            renderDrawer(true, vi.fn());

            // THEN the ungated hub belongs to everyone
            expect(screen.getByText('Settings')).toBeInTheDocument();
        });

        test('given a role with no administration access, when the drawer opens, then only the ungated Settings entry remains in Administration', () => {
            // GIVEN staff, tables and reservations only — every gated
            // Administration item is filtered out, but the ungated hub is not
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['tables', 'reservations']}));

            // WHEN the drawer renders
            renderDrawer(true, vi.fn());

            // THEN the section title survives (Settings) without orphaned gated entries
            expect(screen.getByText('Administration')).toBeInTheDocument();
            expect(screen.getByText('Settings')).toBeInTheDocument();
            expect(screen.queryByText('Staff/Users')).not.toBeInTheDocument();
            expect(screen.queryByText('Roles & Permissions')).not.toBeInTheDocument();
        });

        test('given the gate is still resolving, when the drawer opens, then every gated entry is hidden', () => {
            // GIVEN a role that has not settled yet — fail closed rather than flash the full menu
            mockUsePermissionGate.mockReturnValue(createPermissionGate({isReady: false}));

            // WHEN the drawer renders
            renderDrawer(true, vi.fn());

            // THEN only the ungated Settings hub is listed, with one divider
            expect(screen.queryByText('Analytics & Reports')).not.toBeInTheDocument();
            expect(screen.getByText('Settings')).toBeInTheDocument();
            expect(screen.queryByText('Events')).not.toBeInTheDocument();
            expect(screen.queryByText('Venues')).not.toBeInTheDocument();
            expect(screen.queryByText('Staff/Users')).not.toBeInTheDocument();
            expect(screen.getByRole('button', {name: 'Toggle Administration section'})).toBeInTheDocument();
            expect(screen.queryByRole('button', {name: 'Toggle Operations section'})).not.toBeInTheDocument();
        });

        test('given a role with no access at all, when the drawer opens, then analytics stays hidden', () => {
            // GIVEN a fully denied role
            mockUsePermissionGate.mockReturnValue(createDenyAllGate());

            // WHEN the drawer renders
            renderDrawer(true, vi.fn());

            // THEN the capability-gated analytics entry is not advertised
            expect(screen.queryByText('Analytics & Reports')).not.toBeInTheDocument();
            expect(screen.getByText('Settings')).toBeInTheDocument();
        });

        test('given a hidden nav item, when another item is clicked, then navigation still works', () => {
            // GIVEN events READ is denied but reservations READ is granted
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['reservations']}));
            const onClose = vi.fn();

            // WHEN the drawer renders
            renderDrawer(true, onClose);

            // THEN clicking a visible item navigates and closes
            expect(screen.queryByText('Events')).not.toBeInTheDocument();
            fireEvent.click(screen.getByText('Reservations'));
            expect(onClose).toHaveBeenCalledTimes(1);
        });
    });
});
