import {fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, describe, expect, test, vi} from 'vitest';

import {ThemeProvider} from '@utils/mui';
import AnalyticsCharts from '@modules/analytics/components/AnalyticsCharts';
import type {AnalyticsViewModel} from '@modules/analytics/types';

vi.mock('@mui/x-charts/LineChart', () => {
    const MockLineChart = (props: Record<string, unknown>) => (
        <div
            data-testid='mock-line-chart'
            data-series={JSON.stringify(props.series)}
            data-x-axis={JSON.stringify(props.xAxis)}
        />
    );

    return {default: MockLineChart, LineChart: MockLineChart};
});

vi.mock('@mui/x-charts/BarChart', () => {
    const MockBarChart = (props: Record<string, unknown>) => (
        <div
            data-testid='mock-bar-chart'
            data-layout={String(props.layout ?? '')}
            data-series={JSON.stringify(props.series)}
            data-y-axis={JSON.stringify(props.yAxis)}
            data-x-axis={JSON.stringify(props.xAxis)}
        />
    );

    return {default: MockBarChart, BarChart: MockBarChart};
});

vi.mock('@mui/x-charts', () => ({
    chartsTooltipClasses: {root: 'tooltip-root', content: 'tooltip-content'},
}));

function model(overrides: Partial<AnalyticsViewModel> = {}): AnalyticsViewModel {
    return {
        range: {start: '2026-11-16', end: '2026-11-18', dayCount: 3},
        summary: {
            totalReservations: 3,
            activeTeamMembers: 2,
            averagePerDay: 1,
            topCreator: {uid: 'u-1', label: 'Ada Lovelace', count: 2, share: 66.7},
        },
        trend: [
            {date: '2026-11-16', label: 'Nov 16', count: 2},
            {date: '2026-11-17', label: 'Nov 17', count: 0},
            {date: '2026-11-18', label: 'Nov 18', count: 1},
        ],
        byStaff: [
            {uid: 'u-1', label: 'Ada Lovelace', count: 2, share: 66.7},
            {uid: 'u-2', label: 'Grace Hopper', count: 1, share: 33.3},
        ],
        byEvent: [
            {eventId: 'event-1', label: 'Friday Night', count: 3},
        ],
        teamRows: [
            {uid: 'u-1', label: 'Ada Lovelace', email: 'ada@example.com', count: 2, share: 66.7},
            {uid: 'u-2', label: 'Grace Hopper', email: 'grace@example.com', count: 1, share: 33.3},
        ],
        topGuests: [],
        guestFrequency: [],
        hasReservations: true,
        ...overrides,
    };
}

function renderCharts(value: AnalyticsViewModel) {
    return render(
        <ThemeProvider>
            <AnalyticsCharts model={value} />
        </ThemeProvider>
    );
}

function setViewport(width: number): void {
    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: (query: string): MediaQueryList => {
            const minWidth = Number(query.match(/min-width:\s*(\d+)px/)?.[1] ?? 0);

            return {
                matches: width >= minWidth,
                media: query,
                onchange: null,
                addListener: vi.fn(),
                removeListener: vi.fn(),
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
                dispatchEvent: vi.fn(),
            };
        },
    });
}

describe('AnalyticsCharts', () => {
    afterEach(() => {
        setViewport(1024);
    });

    test('given analytics data, when rendered, then all three charts receive their series', () => {
        // GIVEN a populated analytics view model on a tablet-or-wider screen
        setViewport(1200);

        // WHEN the chart section renders
        renderCharts(model());

        // THEN the trend is a line chart and both breakdowns are bar charts
        expect(screen.getByTestId('analytics-trend-chart')).toBeInTheDocument();
        expect(screen.getByTestId('analytics-staff-chart')).toBeInTheDocument();
        expect(screen.getByTestId('analytics-event-chart')).toBeInTheDocument();

        // THEN each card carries its new visible section name and no legacy label remains
        expect(within(screen.getByTestId('analytics-staff-chart')).getByText('Users')).toBeInTheDocument();
        expect(within(screen.getByTestId('analytics-event-chart')).getByText('Events')).toBeInTheDocument();
        expect(screen.queryByText('Bookings by Staff')).not.toBeInTheDocument();
        expect(screen.queryByText('Bookings by Event')).not.toBeInTheDocument();

        const line = screen.getByTestId('mock-line-chart');
        expect(line.getAttribute('data-series')).toContain('[2,0,1]');
        expect(line.getAttribute('data-x-axis')).toContain('2026-11-16');

        const bars = screen.getAllByTestId('mock-bar-chart');
        expect(bars[0].getAttribute('data-layout')).toBe('horizontal');
        expect(bars[0].getAttribute('data-y-axis')).toContain('Ada Lovelace');
        expect(bars[0].getAttribute('data-y-axis')).toContain('"width":96');
        expect(bars[1].getAttribute('data-series')).toContain('"data":[3]');
    });

    test('given a mobile viewport, when rendered, then the staff chart uses compact labels', () => {
        // GIVEN a narrow screen
        setViewport(375);

        // WHEN the charts render
        renderCharts(model());

        // THEN the horizontal staff chart reserves less width for its labels
        const bars = screen.getAllByTestId('mock-bar-chart');
        expect(bars[0].getAttribute('data-y-axis')).toContain('"width":64');
    });

    test('given no matching reservations, when rendered, then empty chart states replace the series', () => {
        // GIVEN a zero-result model
        // WHEN the chart section renders
        renderCharts(model({
            hasReservations: false,
            trend: [],
            byStaff: [],
            byEvent: [],
            teamRows: [],
        }));

        // THEN no chart library components are mounted and a readable empty state is shown
        expect(screen.queryByTestId('mock-line-chart')).not.toBeInTheDocument();
        expect(screen.queryByTestId('mock-bar-chart')).not.toBeInTheDocument();
        expect(screen.getAllByText('No chart data for the selected filters.')).toHaveLength(3);
    });

    test('a large team is shown in pages of seven', () => {
        const byStaff = Array.from({length: 8}, (_, index) => ({uid: `u-${index}`, label: `Person ${index + 1}`, count: 8 - index, share: 10}));
        const names = () => screen.getAllByTestId('mock-bar-chart').map((chart) => chart.getAttribute('data-y-axis')).join();

        renderCharts(model({byStaff}));
        expect(names()).toContain('Person 7');
        expect(names()).not.toContain('Person 8');
        fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));
        expect(names()).toContain('Person 8');
    });
});
