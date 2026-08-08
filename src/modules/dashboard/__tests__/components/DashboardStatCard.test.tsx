import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';

// eslint-disable-next-line import/order
import {ThemeProvider} from '@utils/mui';

import DashboardStatCard from '@modules/dashboard/components/DashboardStatCard';
import type {DashboardMetricCard} from '@modules/dashboard/types';

const mockMetric: DashboardMetricCard = {
    id: 'metric-reservations',
    label: 'Reservations',
    value: '86',
    description: 'Active reservations for the current event',
    tone: 'primary',
};

/**
 * happy-dom's getComputedStyle does not resolve emotion sx values, so assert
 * against the emotion-generated stylesheet rules for the element's class
 * instead (same pattern as LiveStatusCard.test.tsx). Static (non-responsive)
 * properties live in the element's base rule.
 */
function getBaseRuleStyle(element: HTMLElement, property: string): string | null {
    const className = element.className.split(' ').pop();

    for (const sheet of Array.from(document.styleSheets)) {
        let cssRules: CSSRule[] = [];

        try {
            cssRules = Array.from(sheet.cssRules);
        } catch {
            continue;
        }

        for (const rule of cssRules) {
            if (rule instanceof CSSStyleRule && rule.selectorText.includes(String(className))) {
                const value = rule.style.getPropertyValue(property);

                if (value) {
                    return value;
                }
            }
        }
    }

    return null;
}

function renderCard(metric: DashboardMetricCard = mockMetric) {
    const {container} = render(
        <ThemeProvider>
            <DashboardStatCard metric={metric}/>
        </ThemeProvider>
    );

    return container.firstChild as HTMLElement;
}

describe('DashboardStatCard', () => {
    test('renders label, value, and description', () => {
        renderCard();

        expect(screen.getByText('Reservations')).toBeInTheDocument();
        expect(screen.getByText('86')).toBeInTheDocument();
        expect(screen.getByText('Active reservations for the current event')).toBeInTheDocument();
    });

    test('allows the Paper to shrink inside the 2×2 metrics grid', () => {
        const paper = renderCard();

        expect(paper.className).toContain('MuiPaper-root');
        // Direct grid child of dashboard-metrics-grid (repeat(2, minmax(0, 1fr)))
        // — min-width 0 keeps long content from pushing the track wider on mobile
        expect(getBaseRuleStyle(paper, 'min-width')).toBe('0');
    });

    test('keeps the label on a single line with ellipsis truncation', () => {
        renderCard();

        const label = screen.getByText('Reservations');

        expect(getBaseRuleStyle(label, 'white-space')).toBe('nowrap');
        expect(getBaseRuleStyle(label, 'text-overflow')).toBe('ellipsis');
        expect(getBaseRuleStyle(label, 'overflow')).toBe('hidden');
    });

    test('keeps the value and description on single lines with ellipsis truncation', () => {
        renderCard();

        const value = screen.getByText('86');
        const description = screen.getByText('Active reservations for the current event');

        for (const element of [value, description]) {
            expect(getBaseRuleStyle(element, 'white-space')).toBe('nowrap');
            expect(getBaseRuleStyle(element, 'text-overflow')).toBe('ellipsis');
            expect(getBaseRuleStyle(element, 'overflow')).toBe('hidden');
        }
    });
});
