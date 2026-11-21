import React from 'react';
import {render, screen} from '@testing-library/react';
import {describe, expect, test} from 'vitest';

import {ThemeProvider} from '@utils/mui';
import SummaryCards from '@modules/analytics/components/SummaryCards';
import type {AnalyticsSummary} from '@modules/analytics/types';

function summary(overrides: Partial<AnalyticsSummary> = {}): AnalyticsSummary {
    return {
        totalReservations: 128,
        activeTeamMembers: 8,
        averagePerDay: 18.3,
        topCreator: {uid: 'u-1', label: 'Ada Lovelace', count: 42, share: 32.8},
        ...overrides,
    };
}

function renderCards(value: AnalyticsSummary) {
    return render(
        <ThemeProvider>
            <SummaryCards summary={value} />
        </ThemeProvider>
    );
}

describe('SummaryCards', () => {
    test('given populated analytics, when rendered, then each card shows its formatted value', () => {
        // GIVEN a complete summary
        // WHEN the cards render
        renderCards(summary());

        // THEN labels and values are visible without percentage double-conversion
        expect(screen.getByTestId('analytics-summary-cards')).toBeInTheDocument();
        expect(screen.getByText('Total Reservations')).toBeInTheDocument();
        expect(screen.getByText('128')).toBeInTheDocument();
        expect(screen.getByText('8')).toBeInTheDocument();
        expect(screen.getByText('18.3')).toBeInTheDocument();
        expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
        expect(screen.getByText('32.8%')).toBeInTheDocument();
    });

    test('given zero reservations, when rendered, then average shows 0.0 and top creator is an em dash', () => {
        // GIVEN a valid range with no matching reservations
        // WHEN the cards render
        renderCards(summary({
            totalReservations: 0,
            averagePerDay: 0,
            topCreator: null,
        }));

        // THEN zero is shown as a rate and a missing top creator is not misleading
        expect(screen.getByText('0.0')).toBeInTheDocument();
        expect(screen.getByTestId('analytics-top-creator-value')).toHaveTextContent('—');
    });

    test('given an uncomputable average, when rendered, then an em dash is shown', () => {
        // GIVEN a null average
        // WHEN the cards render
        renderCards(summary({averagePerDay: null}));

        // THEN the card does not pretend a rate exists
        expect(screen.getByTestId('analytics-average-value')).toHaveTextContent('—');
    });
});
