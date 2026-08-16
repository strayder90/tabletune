import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui/ThemeProvider';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';

describe('MobileBottomNav', () => {
    test('renders all four navigation tabs', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <MobileBottomNav value='overview' onChange={onChange} />
            </ThemeProvider>
        );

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
