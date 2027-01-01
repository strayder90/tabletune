import {render, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {ThemeProvider} from '@utils/mui';
import {ReservationsTrendChart} from '@modules/analytics/components/AnalyticsCharts';
import type {AnalyticsTrendPoint} from '@modules/analytics/types';

const CHAR_WIDTH = 6.4;
const TICK_LABEL_SELECTOR = '.MuiChartsAxis-directionX .MuiChartsAxis-tickLabel';
const VIEWPORTS = [320, 375, 768, 1280] as const;
const RANGES = [3, 7, 30] as const;

let viewportWidth = 1280;

function setViewport(width: number): void {
    viewportWidth = width;

    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: (query: string): MediaQueryList => {
            const minWidth = Number(query.match(/min-width:\s*(\d+(?:\.\d+)?)px/)?.[1] ?? 0);
            const maxWidth = Number(query.match(/max-width:\s*(\d+(?:\.\d+)?)px/)?.[1] ?? Infinity);

            return {
                matches: width >= minWidth && width <= maxWidth,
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

function buildTrend(dayCount: number): AnalyticsTrendPoint[] {
    const lastDay = Date.UTC(2026, 10, 30);

    return Array.from({length: dayCount}, (_unused, index) => {
        const date = new Date(lastDay - (dayCount - 1 - index) * 24 * 60 * 60 * 1000)
            .toISOString()
            .slice(0, 10);

        return {date, label: date, count: index % 3};
    });
}

function renderTrend(dayCount: number, width: number) {
    setViewport(width);

    return render(
        <ThemeProvider>
            <ReservationsTrendChart data={buildTrend(dayCount)} />
        </ThemeProvider>
    );
}

function tickLabels(container: HTMLElement): string[] {
    return Array.from(container.querySelectorAll<SVGTextElement>(TICK_LABEL_SELECTOR))
        .map((element) => element.textContent ?? '');
}

function chartWidth(container: HTMLElement): number {
    const svg = container.querySelector<SVGSVGElement>('svg.MuiChartsSvgLayer-root');

    return Number(svg?.getAttribute('viewBox')?.split(' ')[2]);
}

function expectTicksWithinChart(container: HTMLElement): void {
    const width = chartWidth(container);
    expect(width).toBeGreaterThan(0);

    container.querySelectorAll<SVGTextElement>(TICK_LABEL_SELECTOR).forEach((text) => {
        const tickX = Number(text.parentElement?.getAttribute('transform')?.match(/translate\(([-\d.]+)/)?.[1] ?? 0);
        const textX = Number(text.getAttribute('x') ?? 0);

        expect(tickX + textX + text.getBBox().width / 2).toBeLessThanOrEqual(width);
    });
}

const bboxPrototypes: SVGElement[] = [SVGElement.prototype, SVGGraphicsElement.prototype];

function getBBox(this: SVGElement) {
    return {
        x: 0,
        y: 0,
        width: (this.textContent?.length ?? 0) * CHAR_WIDTH,
        height: 11,
    };
}

beforeEach(() => {
    bboxPrototypes.forEach((prototype) => {
        Object.defineProperty(prototype, 'getBBox', {configurable: true, writable: true, value: getBBox});
    });

    const originalGetComputedStyle = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudoElement) => {
        const style = originalGetComputedStyle(element, pseudoElement);

        if (pseudoElement === undefined && element instanceof HTMLElement) {
            return new Proxy(style, {
                get(target, property, receiver) {
                    if (property === 'width') return `${viewportWidth}px`;
                    if (property === 'height') return '320px';

                    const value = Reflect.get(target, property, receiver);

                    return typeof value === 'function' ? value.bind(target) : value;
                },
            });
        }

        return style;
    });

    vi.stubGlobal('ResizeObserver', class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    });
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(SVGElement.prototype, 'getBBox');
    Reflect.deleteProperty(SVGGraphicsElement.prototype, 'getBBox');
    setViewport(1280);
});

describe('ReservationsTrendChart', () => {
    test.each(VIEWPORTS.flatMap((width) => RANGES.map((dayCount) => ({dayCount, width}))))(
        'given a $dayCount-day range at $width px, when the real chart renders, then every visible date is complete',
        async ({dayCount, width}) => {
            // GIVEN a trend ending on 2026-11-30 rendered at a fixed viewport width
            const {container} = renderTrend(dayCount, width);

            // WHEN the real MUI X line chart finishes rendering its x-axis
            await waitFor(() => expect(tickLabels(container)).toContain('2026-11-30'));

            // THEN the chart actually rendered at the requested viewport width (viewBox width === viewport width)
            expect(chartWidth(container)).toBe(width);

            // THEN the rightmost date is readable in full with no ellipsis
            const labels = tickLabels(container);
            expect(labels).toContain('2026-11-30');
            expect(labels.some((label) => label.includes('…') || label.includes('...'))).toBe(false);
            expectTicksWithinChart(container);

            // THEN mobile shows at most three labels so full dates never crowd each other
            if (width < 600) {
                expect(labels.length).toBeLessThanOrEqual(3);
            }
        }
    );

    test('a week leaves the same space between all of its dates', async () => {
        const {container} = renderTrend(7, 1280);

        await waitFor(() => expect(tickLabels(container).filter(Boolean)).toEqual(['2026-11-24', '2026-11-26', '2026-11-28', '2026-11-30']));
    });

    test('given a single-day range, when the real chart renders, then its only date stays complete', async () => {
        // GIVEN a one-point trend
        const {container} = renderTrend(1, 375);

        // WHEN the chart renders
        await waitFor(() => expect(tickLabels(container)).toContain('2026-11-30'));

        // THEN the chart rendered at the requested width and the sole tick is the full date, untruncated
        expect(chartWidth(container)).toBe(375);
        expect(tickLabels(container)).toEqual(['2026-11-30']);
    });

    test.each([{most: 0, labels: ['0', '1', '2', '3', '4', '5']}, {most: 1, labels: ['0', '1']}])(
        'days with at most $most reservations are counted in whole numbers from zero', async ({most, labels}) => {
            setViewport(768);
            const {container} = render(
                <ThemeProvider>
                    <ReservationsTrendChart data={buildTrend(7).map((point, index) => ({...point, count: index === 3 ? most : 0}))} />
                </ThemeProvider>
            );

            await waitFor(() => expect(Array.from(
                container.querySelectorAll('.MuiChartsAxis-directionY .MuiChartsAxis-tickLabel')
            ).map(({textContent}) => textContent)).toEqual(labels));
        }
    );

    test('given no trend data, when rendered, then the empty state replaces the chart', () => {
        // GIVEN no points and no mock of the chart library
        const {container} = render(
            <ThemeProvider>
                <ReservationsTrendChart data={[]} />
            </ThemeProvider>
        );

        // WHEN the component renders
        // THEN the shared empty message is shown and no x-axis is mounted
        expect(container).toHaveTextContent('No chart data for the selected filters.');
        expect(container.querySelector('svg')).not.toBeInTheDocument();
    });
});
