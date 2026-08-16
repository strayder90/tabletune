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

    test('adds safe-area bottom padding to lift the bar above the device home indicator', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <MobileBottomNav value='overview' onChange={onChange} />
            </ThemeProvider>
        );

        // jsdom cannot resolve env(safe-area-inset-bottom) (computed value is ''), so verify the
        // emitted CSS rule on the bar's Paper instead of reading a computed pixel value.
        // Scope the lookup to the rendered Paper rather than scanning every <style> tag.
        const paper = screen.getByText('Overview').closest('.MuiPaper-root');
        expect(paper).not.toBeNull();

        const ruleBody = getPaperRuleBody(paper!);

        expect(ruleBody).toMatch(/padding-bottom:\s*max\(env\(safe-area-inset-bottom\),\s*8px\)/);
    });

    test('emits the 8px Paper padding fallback before the safe-area max() value (legacy Safari)', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <MobileBottomNav value='overview' onChange={onChange} />
            </ThemeProvider>
        );

        const paper = screen.getByText('Overview').closest('.MuiPaper-root');
        expect(paper).not.toBeNull();

        const ruleBody = getPaperRuleBody(paper!);

        // Same-rule declaration pair: legacy Safari (<11.2, no env()/max()) drops the
        // invalid max() declaration and keeps the plain 8px fallback — last valid wins.
        expect(ruleBody).toContain('padding-bottom:8px');
        expect(ruleBody).toContain('padding-bottom:max(env(safe-area-inset-bottom), 8px)');
        expect(ruleBody!.indexOf('padding-bottom:8px')).toBeLessThan(ruleBody!.indexOf('padding-bottom:max('));
    });
});

/**
 * Returns the inner CSS of the emotion-generated rule for the given element's
 * sx class (the rule carrying the Paper's padding-bottom). Shared by the
 * safe-area and fallback-pair assertions.
 */
function getPaperRuleBody(paper: Element): string | null {
    const injectedCss = Array.from(document.querySelectorAll('style'))
        .map((styleElement) => styleElement.textContent ?? '')
        .join('');

    const paperClasses = (paper.getAttribute('class') ?? '').split(' ').filter(Boolean);

    for (const cls of paperClasses) {
        const escapedCls = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const match = injectedCss.match(new RegExp(`\\.${escapedCls}[^{]*\\{([^}]*)\\}`));

        if (match) {
            return match[1];
        }
    }

    return null;
}
