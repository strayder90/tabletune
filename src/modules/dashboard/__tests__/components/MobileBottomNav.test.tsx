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
});
