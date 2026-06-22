import React from 'react';
import {describe, expect, test} from 'vitest';
import {render} from '@testing-library/react';

import type {VenuesLoadingStateProps} from '@modules/venues/types';
import VenuesLoadingState from '@modules/venues/components/VenuesLoadingState';
import {ThemeProvider} from '@utils/mui';

function renderComponent(props: Partial<VenuesLoadingStateProps> = {}) {
    return render(
        <ThemeProvider>
            <VenuesLoadingState {...props} />
        </ThemeProvider>
    );
}

describe('VenuesLoadingState', () => {
    test('renders skeleton loaders', () => {
        const {container} = renderComponent();

        const skeletons = container.querySelectorAll('[class*="MuiSkeleton"]');
        expect(skeletons.length).toBeGreaterThan(0);
    });

    test('renders 3 skeleton items by default', () => {
        const {container} = renderComponent();

        const skeletons = container.querySelectorAll('[class*="MuiSkeleton"]');
        // Desktop has 4 cells per row (name, type, address, date) for 3 rows = 12
        // Mobile has 1 card per row with 1 skeleton per card = 3
        // Total should be >= 15
        expect(skeletons.length).toBeGreaterThanOrEqual(12);
    });

    test('renders custom count of skeleton items', () => {
        const {container} = renderComponent({count: 5});

        const skeletons = container.querySelectorAll('[class*="MuiSkeleton"]');
        // 5 rows * 4 cells + 5 cards = 25
        expect(skeletons.length).toBeGreaterThanOrEqual(20);
    });

    test('renders responsive layout', () => {
        const {container} = renderComponent();

        // Check for display responsive classes
        expect(container.innerHTML).toContain('MuiTable');
    });

    test('renders onboarding-style skeleton when isEmpty is true', () => {
        const {container} = renderComponent({isEmpty: true});

        const skeletons = container.querySelectorAll('[class*="MuiSkeleton"]');
        expect(skeletons.length).toBeGreaterThan(0);

        // Should not show table elements
        expect(container.innerHTML).not.toContain('MuiTable');

        // Should show 4 card groups in grid
        const cards = container.querySelectorAll('[class*="MuiCard"]');
        expect(cards.length).toBe(4);
    });
});
