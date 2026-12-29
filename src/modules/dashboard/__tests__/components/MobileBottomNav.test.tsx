import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';

import {ThemeProvider} from '@utils/mui/ThemeProvider';
import {createPermissionGate, createRoleGate} from '@/testing/permissionGate';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {MOBILE_NAV_HEIGHT} from '@utils/layout/constants';

const mockUsePermissionGate = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: mockUsePermissionGate,
}));

function AppProviders({children}: {children: React.ReactNode}) {
    return <MemoryRouter><ThemeProvider>{children}</ThemeProvider></MemoryRouter>;
}

function renderNav(value: 'overview' | 'events' | 'reservations' | 'menu' | null, onChange = vi.fn(), isMenuActive = false) {
    return render(
        <AppProviders>
            <MobileBottomNav value={value} onChange={onChange} isMenuActive={isMenuActive} />
        </AppProviders>
    );
}

describe('MobileBottomNav', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // Default: a fully permitted role, so the pre-existing assertions about
        // all four tabs keep their meaning. Suites asserting hiding override this.
        mockUsePermissionGate.mockReturnValue(createPermissionGate());
    });

    describe('while a page scrolls', () => {
        function openPage(role?: string) {
            const {container, rerender} = renderNav('overview');
            const panel = document.createElement('div');

            if (role) panel.setAttribute('role', role);
            container.append(panel);
            const resize = (scrollHeight: number) => Object.defineProperties(panel, {
                scrollHeight: {value: scrollHeight, configurable: true}, clientHeight: {value: 400, configurable: true},
            });

            resize(1000);

            return {
                resize,
                scrollTo: (...positions: number[]) => positions.forEach((scrollTop) => fireEvent.scroll(panel, {target: {scrollTop}})),
                isCompact: () => container.querySelector('.MuiBottomNavigation-root')!.getAttribute('data-compact') === 'true',
                setMenuOpen: (isMenuActive: boolean) => rerender(
                    <AppProviders><MobileBottomNav value='overview' onChange={vi.fn()} isMenuActive={isMenuActive} /></AppProviders>
                ),
            };
        }

        test('squeezes on the way down and expands on the way up, but not for an unsteady finger', () => {
            const {scrollTo, isCompact} = openPage();

            scrollTo(4, 10, 16);
            expect(isCompact()).toBe(false);
            scrollTo(24);
            expect(isCompact()).toBe(true);
            scrollTo(200, 190);
            expect(isCompact()).toBe(true);
            scrollTo(182);
            expect(isCompact()).toBe(false);
        });

        test('expands at the top, also when the page became too short to scroll', () => {
            const {scrollTo, isCompact, resize} = openPage();

            scrollTo(1, 20);
            expect(isCompact()).toBe(true);
            scrollTo(0);
            expect(isCompact()).toBe(false);

            scrollTo(50);
            expect(isCompact()).toBe(true);
            resize(300);
            scrollTo(0);
            expect(isCompact()).toBe(false);
        });

        test('expands for an open menu and waits for a new movement after it closes', () => {
            const {scrollTo, isCompact, setMenuOpen} = openPage();

            scrollTo(1, 300);
            expect(isCompact()).toBe(true);
            setMenuOpen(true);
            expect(isCompact()).toBe(false);
            setMenuOpen(false);
            scrollTo(295);
            expect(isCompact()).toBe(false);
        });

        test('ignores what scrolls inside a dialog', () => {
            const {scrollTo, isCompact} = openPage('dialog');

            scrollTo(1, 300);
            expect(isCompact()).toBe(false);
        });
    });

    test('renders all four navigation tabs', () => {
        renderNav('overview');

        expect(screen.getByLabelText('Overview')).toBeInTheDocument();
        expect(screen.getByLabelText('Events')).toBeInTheDocument();
        expect(screen.getByLabelText('Reservations')).toBeInTheDocument();
        expect(screen.getByLabelText('Menu')).toBeInTheDocument();
    });

    test('highlights the active tab based on value prop', () => {
        const onChange = vi.fn();
        const {rerender} = render(
            <AppProviders>
                <MobileBottomNav value='overview' onChange={onChange} />
            </AppProviders>
        );

        // MUI BottomNavigationAction uses the Mui-selected CSS class for selection state
        const overviewTab = screen.getByLabelText('Overview');
        expect(overviewTab).toHaveClass('Mui-selected');

        // Rerender with events selected
        rerender(
            <AppProviders>
                <MobileBottomNav value='events' onChange={onChange} />
            </AppProviders>
        );

        const eventsTab = screen.getByLabelText('Events');
        expect(eventsTab).toHaveClass('Mui-selected');
        expect(screen.getByLabelText('Overview')).not.toHaveClass('Mui-selected');

        // Rerender with reservations selected
        rerender(
            <AppProviders>
                <MobileBottomNav value='reservations' onChange={onChange} />
            </AppProviders>
        );

        const reservationsTab = screen.getByLabelText('Reservations');
        expect(reservationsTab).toHaveClass('Mui-selected');
        expect(screen.getByLabelText('Events')).not.toHaveClass('Mui-selected');
    });

    test('renders all four icons', () => {
        const onChange = vi.fn();
        render(
            <AppProviders>
                <MobileBottomNav value='overview' onChange={onChange} />
            </AppProviders>
        );

        // MUI BottomNavigation renders SVG icons inside each action
        const svgElements = document.querySelectorAll('svg');
        // At minimum, should have 4 icons (Home, Event, EventNote, Menu)
        expect(svgElements.length).toBeGreaterThanOrEqual(4);
    });

    test('calls onChange when a different tab is clicked', () => {
        const onChange = vi.fn();
        render(
            <AppProviders>
                <MobileBottomNav value='overview' onChange={onChange} />
            </AppProviders>
        );

        const eventsTab = screen.getByLabelText('Events');

        eventsTab.click();

        expect(onChange).toHaveBeenCalledTimes(1);

        expect(onChange).toHaveBeenCalledWith('events');
    });

    test('calls onChange with reservations when reservations tab is clicked', () => {
        const onChange = vi.fn();
        render(
            <AppProviders>
                <MobileBottomNav value='overview' onChange={onChange} />
            </AppProviders>
        );

        const reservationsTab = screen.getByLabelText('Reservations');

        reservationsTab.click();

        expect(onChange).toHaveBeenCalledTimes(1);

        expect(onChange).toHaveBeenCalledWith('reservations');
    });

    test('marks Menu tab as selected when isMenuActive is true', () => {
        const onChange = vi.fn();
        render(
            <AppProviders>
                <MobileBottomNav value='overview' onChange={onChange} isMenuActive />
            </AppProviders>
        );

        const menuTab = screen.getByLabelText('Menu');
        expect(menuTab).toHaveClass('Mui-selected');
        expect(screen.getByLabelText('Overview')).not.toHaveClass('Mui-selected');
    });

    test('leaves tabs unselected outside a section and still selects an open menu', () => {
        const onChange = vi.fn();
        const {rerender} = render(<AppProviders><MobileBottomNav value={null} onChange={onChange} /></AppProviders>);

        expect(document.querySelector('.MuiBottomNavigationAction-root.Mui-selected')).toBeNull();
        screen.getByLabelText('Reservations').click();
        expect(onChange).toHaveBeenCalledWith('reservations');

        rerender(<AppProviders><MobileBottomNav value={null} onChange={onChange} isMenuActive /></AppProviders>);
        expect(screen.getByLabelText('Menu')).toHaveClass('Mui-selected');
    });

    test('does not mark Menu tab as selected when isMenuActive is false', () => {
        const onChange = vi.fn();
        render(
            <AppProviders>
                <MobileBottomNav value='overview' onChange={onChange} />
            </AppProviders>
        );

        const menuTab = screen.getByLabelText('Menu');
        expect(menuTab).not.toHaveClass('Mui-selected');
    });

    test('keeps the Paper flush at the bottom with no safe-area/external padding', () => {
        const onChange = vi.fn();
        render(
            <AppProviders>
                <MobileBottomNav value='overview' onChange={onChange} />
            </AppProviders>
        );

        // jsdom cannot resolve env(safe-area-inset-bottom) (computed value is ''), so verify the
        // emitted CSS rule on the bar's Paper instead of reading a computed pixel value. The
        // 'position:fixed' marker pins the lookup to the Paper's own sx rule (the MUI base
        // classes carry no fixed positioning).
        const paper = screen.getByLabelText('Overview').closest('.MuiPaper-root');
        expect(paper).not.toBeNull();

        const ruleBody = getRuleBodyContaining(paper!, 'position:fixed');

        expect(ruleBody).not.toBeNull();
        expect(ruleBody).not.toMatch(/safe-area-inset-bottom/);
        expect(ruleBody).not.toMatch(/padding-bottom/);
    });

    test('stays exactly as tall as the space pages reserve for it', () => {
        renderNav('overview');

        const paper = screen.getByLabelText('Overview').closest('.MuiPaper-root');

        expect(getRuleBodyContaining(paper!, 'position:fixed')).toContain(`height:${MOBILE_NAV_HEIGHT}px`);
    });

    test('highlights nothing on a page that has no tab of its own', () => {
        renderNav(null);

        expect(document.querySelector('.Mui-selected')).toBeNull();
    });

    describe('permission-filtered tabs', () => {
        test('given a role without dashboard.view, when the bar renders, then the Overview tab is hidden', () => {
            // GIVEN the role holds the CRUD bits but not the dashboard capability
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['events', 'reservations']}));

            // WHEN the bar renders
            renderNav('events');

            // THEN the capability-gated tab is absent
            expect(screen.queryByLabelText('Overview')).not.toBeInTheDocument();
            expect(screen.getByLabelText('Events')).toBeInTheDocument();
        });

        test('given a role without events READ, when the bar renders, then the Events tab is hidden', () => {
            // GIVEN a reservations-only role
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['reservations']}));

            // WHEN the bar renders
            renderNav('reservations');

            // THEN the events destination is not offered
            expect(screen.queryByLabelText('Events')).not.toBeInTheDocument();
            expect(screen.getByLabelText('Reservations')).toBeInTheDocument();
        });

        test('given a role with no CRUD access at all, when the bar renders, then only Overview and Menu remain', () => {
            // GIVEN a role that can read nothing — the bar must never be empty,
            // or the user loses the drawer (and the logout button) entirely
            mockUsePermissionGate.mockReturnValue(createRoleGate({capabilities: ['dashboard.view']}));

            // WHEN the bar renders
            renderNav('overview');

            // THEN the ungated Menu tab plus the permitted Overview tab survive
            expect(screen.getByLabelText('Menu')).toBeInTheDocument();
            expect(screen.getByLabelText('Overview')).toBeInTheDocument();
            expect(screen.queryByLabelText('Events')).not.toBeInTheDocument();
            expect(screen.queryByLabelText('Reservations')).not.toBeInTheDocument();
        });

        test('given the gate is still resolving, when the bar renders, then only the ungated Menu tab is shown', () => {
            // GIVEN an unresolved role — fail closed instead of flashing a menu the user loses
            mockUsePermissionGate.mockReturnValue(createPermissionGate({isReady: false}));

            // WHEN the bar renders
            renderNav('overview');

            // THEN Menu is the sole action, and it is only lit while the drawer is open
            expect(screen.getByLabelText('Menu')).toBeInTheDocument();
            expect(screen.queryByLabelText('Overview')).not.toBeInTheDocument();
            expect(document.querySelector('.Mui-selected')).toBeNull();
        });

        test('given value names a hidden section, when the bar renders, then no other tab is highlighted in its place', () => {
            // GIVEN the caller asks for 'overview' (deep link / stale section state)
            // but the role cannot see it
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['events', 'reservations']}));

            // WHEN the bar renders
            renderNav('overview');

            // THEN Events stays unlit, because this is not the Events page
            expect(document.querySelector('.Mui-selected')).toBeNull();
            expect(screen.queryByLabelText('Overview')).not.toBeInTheDocument();
        });

        test('given the drawer is open, when the value names a hidden section, then Menu is still selected', () => {
            // GIVEN events READ is denied while the drawer is open
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['reservations']}));

            // WHEN the bar renders with isMenuActive
            renderNav('events', vi.fn(), true);

            // THEN the drawer toggle wins over the hidden value
            expect(screen.getByLabelText('Menu')).toHaveClass('Mui-selected');
        });

        test('given only Menu is visible, when a visible tab is clicked, then onChange reports that section', () => {
            // GIVEN an unresolved role leaving Menu as the only action
            mockUsePermissionGate.mockReturnValue(createPermissionGate({isReady: false}));
            const onChange = vi.fn();

            // WHEN Menu is clicked
            renderNav('menu', onChange);
            screen.getByLabelText('Menu').click();

            // THEN the change is reported
            expect(onChange).toHaveBeenCalledWith('menu');
        });
    });
});

/**
 * Returns the inner CSS of the emotion-generated rule for the given element's
 * class whose rule body contains `marker` (or null). Every class on the element
 * is scanned (not just the first) so the lookup is robust against MUI base-class
 * ordering; the marker pins the result to the intended sx rule (e.g. the Paper's
 * `position: fixed` or the BottomNavigation's nudge padding).
 */
function getRuleBodyContaining(element: Element, marker: string): string | null {
    const injectedCss = Array.from(document.querySelectorAll('style'))
        .map((styleElement) => styleElement.textContent ?? '')
        .join('');

    const classes = (element.getAttribute('class') ?? '').split(' ').filter(Boolean);

    for (const cls of classes) {
        const escapedCls = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const match = injectedCss.match(new RegExp(`\\.${escapedCls}[^{]*\\{([^}]*)\\}`));

        if (match && match[1].includes(marker)) {
            return match[1];
        }
    }

    return null;
}
