import {render, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {ThemeProvider} from '@utils/mui';
import {ReservationsByStaffChart} from '@modules/analytics/components/AnalyticsCharts';
import type {AnalyticsStaffDatum} from '@modules/analytics/types';

const CHAR_WIDTH = 6.4;
const VALUE_AXIS_TICK_SELECTOR = '.MuiChartsAxis-directionX .MuiChartsAxis-tickLabel';

const bboxPrototypes: SVGElement[] = [SVGElement.prototype, SVGGraphicsElement.prototype];

function getBBox(this: SVGElement): DOMRect {
    return {
        x: 0,
        y: 0,
        width: (this.textContent?.length ?? 0) * CHAR_WIDTH,
        height: 11,
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        toJSON: () => ({}),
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
                    if (property === 'width') return '1280px';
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
    bboxPrototypes.forEach((prototype) => {
        Reflect.deleteProperty(prototype, 'getBBox');
    });
});

function buildStaff(counts: number[]): AnalyticsStaffDatum[] {
    return counts.map((count, index) => ({
        uid: `u-${index}`,
        label: `User ${index}`,
        count,
        share: 0,
    }));
}

function renderStaff(counts: number[]) {
    return render(
        <ThemeProvider>
            <ReservationsByStaffChart data={buildStaff(counts)} />
        </ThemeProvider>
    );
}

function valueTickLabels(container: HTMLElement): string[] {
    return Array.from(container.querySelectorAll<SVGTextElement>(VALUE_AXIS_TICK_SELECTOR))
        .map((element) => element.textContent ?? '');
}

const COUNT_CASES = [
    {name: 'single reservation', counts: [1, 1]},
    {name: 'two reservations', counts: [2, 1]},
    {name: 'three reservations', counts: [3, 2, 1]},
    {name: 'ten reservations', counts: [10, 7, 4]},
    {name: 'one hundred reservations', counts: [100, 60, 30]},
] as const;

describe('ReservationsByStaffChart', () => {
    test.each(COUNT_CASES)(
        'given $name, when the real chart renders, then the reservation axis labels are whole integers only',
        async ({counts}) => {
            // GIVEN a staff breakdown with the supplied integer reservation counts (first page shows up to 7)
            const {container} = renderStaff([...counts]);

            // WHEN the real MUI X bar chart finishes rendering its numeric value axis
            await waitFor(() => expect(valueTickLabels(container).length).toBeGreaterThan(0));
            const labels = valueTickLabels(container);

            // THEN no tick label is a fractional reservation count
            expect(labels.filter((label) => /\d\.\d/.test(label))).toEqual([]);

            // THEN every tick label is a whole number
            expect(labels.every((label) => Number.isInteger(Number(label)))).toBe(true);

            // THEN the axis stays readable
            expect(labels.length).toBeLessThanOrEqual(12);
        }
    );

    test('given a maximum of three, when the real chart renders, then 1, 2 and 3 are shown as whole numbers', async () => {
        // GIVEN three staff members with 3, 2 and 1 reservations
        const {container} = renderStaff([3, 2, 1]);

        // WHEN the chart renders
        await waitFor(() => expect(valueTickLabels(container)).toContain('3'));

        // THEN the integer counts are readable on the value axis
        const labels = valueTickLabels(container);
        expect(labels).toContain('1');
        expect(labels).toContain('2');
        expect(labels).toContain('3');
    });

    test('a team without any reservation reads from 0 up in whole numbers, and never 0.000000', async () => {
        const {container} = renderStaff([0, 0, 0]);

        await waitFor(() => expect(valueTickLabels(container)).toEqual(['0', '1', '2', '3', '4', '5']));
    });

    test('given no staff data, when rendered, then the empty state replaces the chart', () => {
        // GIVEN an empty staff breakdown and no mocked chart library
        const {container} = render(
            <ThemeProvider>
                <ReservationsByStaffChart data={[]} />
            </ThemeProvider>
        );

        // WHEN the component renders
        // THEN the shared empty message is shown and no axis is mounted
        expect(container).toHaveTextContent('No chart data for the selected filters.');
        expect(container.querySelector('svg')).not.toBeInTheDocument();
    });
});
