import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui/ThemeProvider';
import {createPermissionGate, createRoleGate} from '@/testing/permissionGate';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';

const mockUsePermissionGate = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: mockUsePermissionGate,
}));

function renderNav(value: 'overview' | 'events' | 'reservations' | 'menu', onChange = vi.fn(), isMenuActive = false) {
    return render(
        <ThemeProvider>
            <MobileBottomNav value={value} onChange={onChange} isMenuActive={isMenuActive} />
        </ThemeProvider>
    );
}

describe('MobileBottomNav', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // Default: a fully permitted role, so the pre-existing assertions about
        // all four tabs keep their meaning. Suites asserting hiding override this.
        mockUsePermissionGate.mockReturnValue(createPermissionGate());
    });

    test('renders all four navigation tabs', () => {
        renderNav('overview');

        expect(screen.getByText('Overview')).toBeInTheDocument();
        expect(screen.getByText('Events')).toBeInTheDocument();
        expect(screen.getByText('Reservations')).toBeInTheDocument();
        expect(screen.getByText('Menu')).toBeInTheDocument();
    });

    test('highlights the active tab based on value prop', () => {
        const onChange = vi.fn();
        const {rerender} = render(
            <ThemeProvider>
                <MobileBottomNav value='overview' onChange={onChange} />
            </ThemeProvider>
        );

        // MUI BottomNavigationAction uses the Mui-selected CSS class for selection state
        const overviewTab = screen.getByText('Overview').closest('button');
        expect(overviewTab).toHaveClass('Mui-selected');

        // Rerender with events selected
        rerender(
            <ThemeProvider>
                <MobileBottomNav value='events' onChange={onChange} />
            </ThemeProvider>
        );

        const eventsTab = screen.getByText('Events').closest('button');
        expect(eventsTab).toHaveClass('Mui-selected');
        expect(screen.getByText('Overview').closest('button')).not.toHaveClass('Mui-selected');

        // Rerender with reservations selected
        rerender(
            <ThemeProvider>
                <MobileBottomNav value='reservations' onChange={onChange} />
            </ThemeProvider>
        );

        const reservationsTab = screen.getByText('Reservations').closest('button');
        expect(reservationsTab).toHaveClass('Mui-selected');
        expect(screen.getByText('Events').closest('button')).not.toHaveClass('Mui-selected');
    });

    test('renders all four icons', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <MobileBottomNav value='overview' onChange={onChange} />
            </ThemeProvider>
        );

        // MUI BottomNavigation renders SVG icons inside each action
        const svgElements = document.querySelectorAll('svg');
        // At minimum, should have 4 icons (Home, ContentPasteSearch, CalendarMonth, Menu)
        expect(svgElements.length).toBeGreaterThanOrEqual(4);
    });

    test('calls onChange when a different tab is clicked', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <MobileBottomNav value='overview' onChange={onChange} />
            </ThemeProvider>
        );

        const eventsTab = screen.getByText('Events').closest('button');

        if (eventsTab) {
            eventsTab.click();
        }

        expect(onChange).toHaveBeenCalledTimes(1);

        expect(onChange).toHaveBeenCalledWith('events');
    });

    test('calls onChange with reservations when reservations tab is clicked', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <MobileBottomNav value='overview' onChange={onChange} />
            </ThemeProvider>
        );

        const reservationsTab = screen.getByText('Reservations').closest('button');

        if (reservationsTab) {
            reservationsTab.click();
        }

        expect(onChange).toHaveBeenCalledTimes(1);

        expect(onChange).toHaveBeenCalledWith('reservations');
    });

    test('marks Menu tab as selected when isMenuActive is true', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <MobileBottomNav value='overview' onChange={onChange} isMenuActive />
            </ThemeProvider>
        );

        const menuTab = screen.getByText('Menu').closest('button');
        expect(menuTab).toHaveClass('Mui-selected');
        expect(screen.getByText('Overview').closest('button')).not.toHaveClass('Mui-selected');
    });

    test('leaves tabs unselected outside a section and still selects an open menu', () => {
        const onChange = vi.fn();
        const {rerender} = render(<ThemeProvider><MobileBottomNav value={null} onChange={onChange} /></ThemeProvider>);

        expect(document.querySelector('.MuiBottomNavigationAction-root.Mui-selected')).toBeNull();
        screen.getByText('Reservations').closest('button')!.click();
        expect(onChange).toHaveBeenCalledWith('reservations');

        rerender(<ThemeProvider><MobileBottomNav value={null} onChange={onChange} isMenuActive /></ThemeProvider>);
        expect(screen.getByText('Menu').closest('button')).toHaveClass('Mui-selected');
    });

    test('does not mark Menu tab as selected when isMenuActive is false', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <MobileBottomNav value='overview' onChange={onChange} />
            </ThemeProvider>
        );

        const menuTab = screen.getByText('Menu').closest('button');
        expect(menuTab).not.toHaveClass('Mui-selected');
    });

    test('keeps label font-size identical for selected and unselected tabs', () => {
        const onChange = vi.fn();
        const {rerender} = render(
            <ThemeProvider>
                <MobileBottomNav value='overview' onChange={onChange} />
            </ThemeProvider>
        );

        const overviewLabel = screen.getByText('Overview');
        const unselectedSize = window.getComputedStyle(overviewLabel).fontSize;

        rerender(
            <ThemeProvider>
                <MobileBottomNav value='events' onChange={onChange} />
            </ThemeProvider>
        );

        const eventsLabel = screen.getByText('Events');
        const selectedSize = window.getComputedStyle(eventsLabel).fontSize;

        expect(selectedSize).toBe(unselectedSize);
    });

    test('keeps the Paper flush at the bottom with no safe-area/external padding', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <MobileBottomNav value='overview' onChange={onChange} />
            </ThemeProvider>
        );

        // jsdom cannot resolve env(safe-area-inset-bottom) (computed value is ''), so verify the
        // emitted CSS rule on the bar's Paper instead of reading a computed pixel value. The
        // 'position:fixed' marker pins the lookup to the Paper's own sx rule (the MUI base
        // classes carry no fixed positioning).
        const paper = screen.getByText('Overview').closest('.MuiPaper-root');
        expect(paper).not.toBeNull();

        const ruleBody = getRuleBodyContaining(paper!, 'position:fixed');

        expect(ruleBody).not.toBeNull();
        expect(ruleBody).not.toMatch(/safe-area-inset-bottom/);
        expect(ruleBody).not.toMatch(/padding-bottom/);
    });

    test('renders a 64px bar with 14px inner padding lifting icons/labels (50px content box)', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <MobileBottomNav value='overview' onChange={onChange} />
            </ThemeProvider>
        );

        const navRoot = document.querySelector('.MuiBottomNavigation-root');
        expect(navRoot).not.toBeNull();

        // The 'padding-bottom:14px' marker pins the lookup to the sx rule on the BottomNavigation
        // root (MUI's base rule carries no bottom padding), proving the inner nudge is emitted.
        const ruleBody = getRuleBodyContaining(navRoot!, 'padding-bottom:14px');

        expect(ruleBody).toContain('padding-bottom:14px');
        // The bar must be 64px border-box (overrides MUI default 56px) so the
        // 14px inner padding leaves a 50px content box — icons don't touch the top.
        expect(ruleBody).toContain('height:64px');
    });

    describe('permission-filtered tabs', () => {
        test('given a role without dashboard.view, when the bar renders, then the Overview tab is hidden', () => {
            // GIVEN the role holds the CRUD bits but not the dashboard capability
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['events', 'reservations']}));

            // WHEN the bar renders
            renderNav('events');

            // THEN the capability-gated tab is absent
            expect(screen.queryByText('Overview')).not.toBeInTheDocument();
            expect(screen.getByText('Events')).toBeInTheDocument();
        });

        test('given a role without events READ, when the bar renders, then the Events tab is hidden', () => {
            // GIVEN a reservations-only role
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['reservations']}));

            // WHEN the bar renders
            renderNav('reservations');

            // THEN the events destination is not offered
            expect(screen.queryByText('Events')).not.toBeInTheDocument();
            expect(screen.getByText('Reservations')).toBeInTheDocument();
        });

        test('given a role with no CRUD access at all, when the bar renders, then only Overview and Menu remain', () => {
            // GIVEN a role that can read nothing — the bar must never be empty,
            // or the user loses the drawer (and the logout button) entirely
            mockUsePermissionGate.mockReturnValue(createRoleGate({capabilities: ['dashboard.view']}));

            // WHEN the bar renders
            renderNav('overview');

            // THEN the ungated Menu tab plus the permitted Overview tab survive
            expect(screen.getByText('Menu')).toBeInTheDocument();
            expect(screen.getByText('Overview')).toBeInTheDocument();
            expect(screen.queryByText('Events')).not.toBeInTheDocument();
            expect(screen.queryByText('Reservations')).not.toBeInTheDocument();
        });

        test('given the gate is still resolving, when the bar renders, then only the ungated Menu tab is shown', () => {
            // GIVEN an unresolved role — fail closed instead of flashing a menu the user loses
            mockUsePermissionGate.mockReturnValue(createPermissionGate({isReady: false}));

            // WHEN the bar renders
            renderNav('overview');

            // THEN Menu is the sole action, so it becomes the selected fallback
            expect(screen.getByText('Menu')).toBeInTheDocument();
            expect(screen.queryByText('Overview')).not.toBeInTheDocument();
            expect(screen.getByText('Menu').closest('button')).toHaveClass('Mui-selected');
        });

        test('given value names a hidden section, when the bar renders, then the first visible tab is selected instead', () => {
            // GIVEN the caller asks for 'overview' (deep link / stale section state)
            // but the role cannot see it
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['events', 'reservations']}));

            // WHEN the bar renders
            renderNav('overview');

            // THEN MUI still has a selected action — 'events', the first visible one
            expect(screen.getByText('Events').closest('button')).toHaveClass('Mui-selected');
            expect(screen.queryByText('Overview')).not.toBeInTheDocument();
        });

        test('given a hidden reservations value, when the bar renders, then the fallback is Overview', () => {
            // GIVEN 'reservations' is requested but denied, while Overview stays visible
            mockUsePermissionGate.mockReturnValue(createRoleGate({
                resources: ['events'],
                capabilities: ['dashboard.view'],
            }));

            // WHEN the bar renders
            renderNav('reservations');

            // THEN the first remaining section carries the selection
            expect(screen.queryByText('Reservations')).not.toBeInTheDocument();
            expect(screen.getByText('Overview').closest('button')).toHaveClass('Mui-selected');
        });

        test('given the drawer is open, when the value names a hidden section, then Menu is still selected', () => {
            // GIVEN events READ is denied while the drawer is open
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['reservations']}));

            // WHEN the bar renders with isMenuActive
            renderNav('events', vi.fn(), true);

            // THEN the drawer toggle wins over the hidden value
            expect(screen.getByText('Menu').closest('button')).toHaveClass('Mui-selected');
        });

        test('given only Menu is visible, when a visible tab is clicked, then onChange reports that section', () => {
            // GIVEN an unresolved role leaving Menu as the only action
            mockUsePermissionGate.mockReturnValue(createPermissionGate({isReady: false}));
            const onChange = vi.fn();

            // WHEN Menu is clicked
            renderNav('menu', onChange);
            screen.getByText('Menu').closest('button')?.click();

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
