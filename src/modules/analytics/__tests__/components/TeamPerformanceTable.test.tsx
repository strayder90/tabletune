import {fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import TeamPerformanceTable from '@modules/analytics/components/TeamPerformanceTable';
import type {AnalyticsTeamRow} from '@modules/analytics/types';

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
    vi.stubGlobal('innerWidth', width);
    window.dispatchEvent(new Event('resize'));
}

function renderTable(rows: AnalyticsTeamRow[]): void {
    render(<TeamPerformanceTable rows={rows} />);
}

const baseRows: AnalyticsTeamRow[] = [
    {uid: 'u1', label: 'Alice', email: 'alice@example.com', count: 5, share: 50},
    {uid: 'u2', label: 'Bob', email: 'bob@example.com', count: 3, share: 30},
    {uid: 'u3', label: 'Charlie', email: 'charlie@example.com', count: 2, share: 20},
];

describe('TeamPerformanceTable', () => {
    beforeEach(() => {
        setViewport(1024);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    test('given team rows, when rendered on desktop, then shows table headers and rows', () => {
        renderTable(baseRows);
        expect(screen.getByTestId('analytics-team-table')).toBeInTheDocument();
        expect(screen.getByText('Staff Member')).toBeInTheDocument();
        expect(screen.getByText('Reservations')).toBeInTheDocument();
        expect(screen.getByText('Share')).toBeInTheDocument();
        expect(screen.getByText('Alice')).toBeInTheDocument();
    });

    test('given a mobile viewport, when rendered, then shows cards and sort select', () => {
        setViewport(375);
        renderTable(baseRows);
        expect(screen.getByTestId('analytics-team-cards')).toBeInTheDocument();
        expect(screen.getByLabelText('Sort by')).toBeInTheDocument();
    });

    test('given search text, when typing, then filters rows', () => {
        renderTable(baseRows);
        const search = screen.getByTestId('analytics-team-search');
        fireEvent.change(search, {target: {value: 'alice'}});
        expect(screen.getByText('Alice')).toBeInTheDocument();
        expect(screen.queryByText('Bob')).not.toBeInTheDocument();
    });

    test('given no matching rows, when searching, then shows empty message', () => {
        renderTable(baseRows);
        const search = screen.getByTestId('analytics-team-search');
        fireEvent.change(search, {target: {value: 'zzz'}});
        expect(screen.getByTestId('analytics-team-empty')).toBeInTheDocument();
    });

    test('given a mobile viewport with more than 5 team members, when rendered, then only 5 cards show with pagination', () => {
        setViewport(375);
        const manyRows: AnalyticsTeamRow[] = Array.from({length: 8}, (_, i) => ({
            uid: `u-${i + 1}`,
            label: `Member ${i + 1}`,
            email: `m${i + 1}@example.com`,
            count: 10 - i,
            share: 10,
        }));
        renderTable(manyRows);

        expect(screen.getAllByTestId('analytics-team-card')).toHaveLength(5);
        const pagination = screen.getByRole('navigation');
        expect(pagination).toBeInTheDocument();
        fireEvent.click(within(pagination).getByRole('button', {name: /Go to page 2/i}));
        expect(screen.getAllByTestId('analytics-team-card')).toHaveLength(3);
    });

    test('given a desktop viewport with more than 10 team members, when rendered, then only 10 rows show with pagination', () => {
        setViewport(1024);
        const manyRows: AnalyticsTeamRow[] = Array.from({length: 12}, (_, i) => ({
            uid: `u-${i + 1}`,
            label: `Member ${i + 1}`,
            email: `m${i + 1}@example.com`,
            count: 20 - i,
            share: 5,
        }));
        renderTable(manyRows);

        expect(screen.getAllByRole('row')).toHaveLength(11); // header + 10 rows
        const pagination = screen.getByRole('navigation');
        expect(pagination).toBeInTheDocument();
        fireEvent.click(within(pagination).getByRole('button', {name: /Go to page 2/i}));
        expect(screen.getAllByRole('row')).toHaveLength(3); // header + 2 rows
    });
});
