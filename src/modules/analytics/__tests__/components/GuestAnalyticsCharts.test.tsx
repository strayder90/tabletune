import {render, screen, within} from '@testing-library/react';
import {afterEach, describe, expect, test, vi} from 'vitest';

import {ThemeProvider} from '@utils/mui';
import {GuestAnalyticsCharts} from '@modules/analytics/components/GuestAnalyticsCharts';
import type {AnalyticsViewModel} from '@modules/analytics/types';

vi.mock('@mui/x-charts/BarChart', () => {
    const MockBarChart = (props: Record<string, unknown>) => (
        <div
            data-testid='mock-guest-bar-chart'
            role={typeof props.role === 'string' ? props.role : undefined}
            aria-label={typeof props['aria-label'] === 'string' ? props['aria-label'] : undefined}
            data-layout={String(props.layout ?? '')}
            data-height={String(props.height ?? '')}
            data-series={JSON.stringify(props.series)}
            data-y-axis={JSON.stringify(props.yAxis)}
            data-x-axis={JSON.stringify(props.xAxis)}
            data-grid={JSON.stringify(props.grid)}
        />
    );

    return {default: MockBarChart, BarChart: MockBarChart};
});

vi.mock('@mui/x-charts/LineChart', () => {
    const MockLineChart = () => <div data-testid='mock-unused-line-chart' />;

    return {default: MockLineChart, LineChart: MockLineChart};
});

vi.mock('@mui/x-charts', () => ({
    chartsTooltipClasses: {paper: 'tooltip-paper', cell: 'tooltip-cell', valueCell: 'tooltip-value-cell'},
}));

function model(overrides: Partial<AnalyticsViewModel> = {}): AnalyticsViewModel {
    return {
        range: {start: '2026-11-16', end: '2026-11-18', dayCount: 3},
        summary: {
            totalReservations: 5,
            activeTeamMembers: 2,
            averagePerDay: 1.7,
            topCreator: {uid: 'u-1', label: 'Ada Lovelace', count: 2, share: 40},
        },
        trend: [{date: '2026-11-16', label: 'Nov 16', count: 5}],
        byStaff: [{uid: 'u-1', label: 'Ada Lovelace', count: 5, share: 100}],
        byEvent: [{eventId: 'event-1', label: 'Friday Night', count: 5}],
        byHour: [],
        byWeekday: [],
        bookingTypes: [],
        teamRows: [{uid: 'u-1', label: 'Ada Lovelace', email: 'ada@example.com', count: 5, share: 100}],
        topGuests: [
            {guestId: 'guest-1', label: 'Ada Lovelace', count: 3, share: 60},
            {guestId: 'guest-2', label: 'Grace Hopper', count: 2, share: 40},
        ],
        guestFrequency: [
            {key: 'repeat', label: 'Repeat', count: 1, share: 50},
            {key: 'oneTime', label: 'One-time', count: 1, share: 50},
        ],
        hasReservations: true,
        ...overrides,
    };
}

function renderCharts(value: AnalyticsViewModel) {
    return render(
        <ThemeProvider>
            <GuestAnalyticsCharts model={value} />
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

describe('GuestAnalyticsCharts', () => {
    afterEach(() => {
        setViewport(1280);
    });

    test('given populated guest data, when rendered, then the section and both accessible charts are shown', () => {
        // GIVEN a populated view model on a desktop viewport
        setViewport(1280);

        // WHEN the guest section renders
        renderCharts(model());

        // THEN the section stays accessible without a visible Guests heading
        const section = screen.getByTestId('analytics-guests-section');
        expect(section).toHaveAttribute('aria-label', 'Guests');
        expect(screen.queryByRole('heading', {name: 'Guests'})).not.toBeInTheDocument();
        expect(document.getElementById('analytics-guests-heading')).not.toBeInTheDocument();

        // THEN each card is titled and holds a horizontal bar chart with its exact accessible name
        expect(screen.getByTestId('analytics-top-guests-chart')).toHaveTextContent('Top Guests');
        expect(screen.getByTestId('analytics-guest-repeat-chart')).toHaveTextContent('Repeat vs One-time Guests');
        expect(screen.getByRole('img', {name: 'Bar chart showing the top guests by reservation count for the selected filters.'})).toBeInTheDocument();
        expect(screen.getByRole('img', {name: 'Bar chart comparing distinct guest counts for repeat and one-time guests for the selected filters.'})).toBeInTheDocument();

        // THEN every series carries the counts and labels, not the share values
        const charts = screen.getAllByTestId('mock-guest-bar-chart');
        expect(charts).toHaveLength(2);
        charts.forEach((chart) => {
            expect(chart).toHaveAttribute('data-layout', 'horizontal');
            expect(chart).toHaveAttribute('data-height', '220');
            expect(chart).toHaveAttribute('data-grid', '{"vertical":true}');
        });
        expect(charts[0].getAttribute('data-y-axis')).toContain('Ada Lovelace');
        expect(charts[0].getAttribute('data-series')).toContain('[3,2]');
        expect(charts[1].getAttribute('data-y-axis')).toContain('One-time');
        expect(charts[1].getAttribute('data-series')).toContain('[1,1]');
    });

    test('given populated guest data, when rendered, then each chart labels its count axis and series with the correct unit', () => {
        // GIVEN a populated view model on a desktop viewport
        setViewport(1280);

        // WHEN the guest section renders
        renderCharts(model());

        // THEN Top Guests counts reservations on both the x-axis and the series
        const charts = screen.getAllByTestId('mock-guest-bar-chart');
        expect(charts).toHaveLength(2);
        expect(charts[0].getAttribute('data-series')).toContain('"label":"Reservations"');
        expect(charts[0].getAttribute('data-x-axis')).toContain('"label":"Reservations"');

        // THEN the frequency chart counts distinct guests on both the x-axis and the series, never reservations
        expect(charts[1].getAttribute('data-series')).toContain('"label":"Guests"');
        expect(charts[1].getAttribute('data-x-axis')).toContain('"label":"Guests"');
        expect(charts[1].getAttribute('data-series')).not.toContain('"label":"Reservations"');
        expect(charts[1].getAttribute('data-x-axis')).not.toContain('"label":"Reservations"');
    });

    test('given more rows than the minimum, when rendered, then chart height grows with the data', () => {
        // GIVEN six top guests (6 × 44 = 264 > 220)
        const topGuests = Array.from({length: 6}, (_unused, index) => ({
            guestId: `guest-${index}`,
            label: `Guest ${index}`,
            count: 1,
            share: 16.7,
        }));

        // WHEN the guest section renders
        renderCharts(model({topGuests}));

        // THEN only that chart grows; the other keeps the minimum height
        const charts = screen.getAllByTestId('mock-guest-bar-chart');
        expect(charts[0]).toHaveAttribute('data-height', '264');
        expect(charts[1]).toHaveAttribute('data-height', '220');
    });

    test.each([
        {width: 375, expectedWidth: 64},
        {width: 768, expectedWidth: 96},
        {width: 1280, expectedWidth: 96},
    ])('given a $width px viewport, when rendered, then band labels reserve $expectedWidth px', ({width, expectedWidth}) => {
        // GIVEN a specific viewport
        setViewport(width);

        // WHEN the guest section renders
        renderCharts(model());

        // THEN every horizontal chart uses the shared band-width pattern
        const charts = screen.getAllByTestId('mock-guest-bar-chart');
        charts.forEach((chart) => {
            expect(chart.getAttribute('data-y-axis')).toContain(`"width":${expectedWidth}`);
        });
    });

    test('given all empty guest series, when rendered, then no chart mounts and each card shows the empty message', () => {
        // GIVEN an empty guest result
        // WHEN the guest section renders
        renderCharts(model({topGuests: [], guestFrequency: []}));

        // THEN both cards show readable empty states
        expect(screen.queryAllByTestId('mock-guest-bar-chart')).toHaveLength(0);
        expect(screen.getAllByText('No chart data for the selected filters.')).toHaveLength(2);
    });

    test('given only an empty top-guests series, when rendered, then just that card shows the empty message', () => {
        // GIVEN one empty series and one populated one
        // WHEN the guest section renders
        renderCharts(model({topGuests: []}));

        // THEN the empty state is scoped to the correct card
        expect(within(screen.getByTestId('analytics-top-guests-chart')).getByText('No chart data for the selected filters.')).toBeInTheDocument();
        expect(screen.getAllByTestId('mock-guest-bar-chart')).toHaveLength(1);
    });

    test('given only an empty frequency series, when rendered, then just that card shows the empty message', () => {
        // GIVEN one empty series and one populated one
        // WHEN the guest section renders
        renderCharts(model({guestFrequency: []}));

        // THEN the empty state is scoped to the correct card
        expect(within(screen.getByTestId('analytics-guest-repeat-chart')).getByText('No chart data for the selected filters.')).toBeInTheDocument();
        expect(screen.getAllByTestId('mock-guest-bar-chart')).toHaveLength(1);
    });
});
