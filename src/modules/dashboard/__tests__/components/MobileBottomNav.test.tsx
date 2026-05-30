import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui/ThemeProvider';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';

describe('MobileBottomNav', () => {
    test('renders all three navigation tabs', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <MobileBottomNav value='overview' onChange={onChange} />
            </ThemeProvider>
        );

        expect(screen.getByText('Overview')).toBeInTheDocument();
        expect(screen.getByText('Events')).toBeInTheDocument();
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
    });

    test('renders all three icons', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <MobileBottomNav value='overview' onChange={onChange} />
            </ThemeProvider>
        );

        // MUI BottomNavigation renders SVG icons inside each action
        const svgElements = document.querySelectorAll('svg');
        // At minimum, should have 3 icons (Home, ContentPasteSearch, Menu)
        expect(svgElements.length).toBeGreaterThanOrEqual(3);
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
});
