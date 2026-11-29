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

const sortRowsFixture: AnalyticsTeamRow[] = [
    {uid: 'z', label: 'Zed', email: 'zed@example.com', count: 1, share: 10},
    {uid: 'b2', label: 'Bob', email: 'b2@example.com', count: 3, share: 10},
    {uid: 'a', label: 'Alice', email: 'alice@example.com', count: 3, share: 10},
    {uid: 'b1', label: 'Bob', email: 'b1@example.com', count: 3, share: 10},
];

function firstDesktopName(): string {
    return within(screen.getAllByRole('row')[1]).getAllByRole('cell')[0].textContent ?? '';
}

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

    test('given search text, when the clear button is clicked, then the input empties and all rows return', () => {
        renderTable(baseRows);
        const input = screen.getByTestId('analytics-team-search');
        const field = input.closest('.MuiTextField-root') as HTMLElement;

        fireEvent.change(input, {target: {value: 'alice'}});
        expect(screen.queryByText('Bob')).not.toBeInTheDocument();

        fireEvent.click(within(field).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(input).toHaveValue('');
        expect(screen.getByText('Bob')).toBeInTheDocument();
        expect(within(field).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given a mobile viewport, when search text is present, then the clear button is native and clears the field', () => {
        setViewport(375);
        renderTable(baseRows);
        const input = screen.getByTestId('analytics-team-search');
        const field = input.closest('.MuiTextField-root') as HTMLElement;

        fireEvent.change(input, {target: {value: 'bob'}});
        const clearButton = within(field).getByRole('button', {name: 'Clear search', hidden: true});

        expect(clearButton.tagName).toBe('BUTTON');

        fireEvent.click(clearButton);

        expect(input).toHaveValue('');
        expect(screen.getByText('Alice')).toBeInTheDocument();
    });

    test('given empty and whitespace-only searches, then the clear button follows the strict predicate', () => {
        renderTable(baseRows);
        const input = screen.getByTestId('analytics-team-search');
        const field = input.closest('.MuiTextField-root') as HTMLElement;

        expect(within(field).queryByRole('button', {name: 'Clear search'})).toBeNull();

        fireEvent.change(input, {target: {value: '   '}});
        fireEvent.click(within(field).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(input).toHaveValue('');
        expect(within(field).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given page two of a multi-page result, when search is cleared, then pagination returns to the first page', async () => {
        const manyRows: AnalyticsTeamRow[] = Array.from({length: 12}, (_, i) => ({
            uid: `u-${i + 1}`,
            label: `Member ${i + 1}`,
            email: `m${i + 1}@example.com`,
            count: 20 - i,
            share: 5,
        }));
        renderTable(manyRows);
        const input = screen.getByTestId('analytics-team-search');
        const field = input.closest('.MuiTextField-root') as HTMLElement;

        fireEvent.change(input, {target: {value: 'Member'}});
        const pagination = screen.getByRole('navigation');
        fireEvent.click(within(pagination).getByRole('button', {name: /Go to page 2/i}));

        expect(screen.getByText('Member 11')).toBeInTheDocument();
        expect(screen.queryByText('Member 1')).not.toBeInTheDocument();

        fireEvent.click(within(field).getByRole('button', {name: 'Clear search', hidden: true}));

        await vi.waitFor(() => {
            expect(input).toHaveValue('');
            expect(screen.getByText('Member 1')).toBeInTheDocument();
            expect(screen.getByText('Member 10')).toBeInTheDocument();
            expect(screen.queryByText('Member 11')).not.toBeInTheDocument();
            expect(screen.queryByText('Member 12')).not.toBeInTheDocument();
        });
        expect(within(field).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given tied desktop rows, when every sort header is toggled, then primary and label/uid tie-breakers apply', () => {
        renderTable(sortRowsFixture);

        expect(firstDesktopName()).toBe('Alice');

        const countHeader = screen.getByRole('button', {name: /Reservations/i});
        fireEvent.click(countHeader);
        expect(firstDesktopName()).toBe('Zed');
        expect(screen.getByRole('columnheader', {name: /Reservations/i})).toHaveAttribute('aria-sort', 'ascending');

        const nameHeader = screen.getByRole('button', {name: /Staff Member/i});
        fireEvent.click(nameHeader);
        expect(firstDesktopName()).toBe('Alice');
        expect(screen.getByRole('columnheader', {name: /Staff Member/i})).toHaveAttribute('aria-sort', 'ascending');

        fireEvent.click(nameHeader);
        expect(firstDesktopName()).toBe('Zed');
        expect(screen.getByRole('columnheader', {name: /Staff Member/i})).toHaveAttribute('aria-sort', 'descending');

        const shareHeader = screen.getByRole('button', {name: /Share/i});
        fireEvent.click(shareHeader);
        expect(firstDesktopName()).toBe('Alice');
        expect(screen.getByRole('columnheader', {name: /Staff Member/i})).toHaveAttribute('aria-sort', 'none');

        fireEvent.click(shareHeader);
        expect(firstDesktopName()).toBe('Alice');
        expect(screen.getByRole('columnheader', {name: /Share/i})).toHaveAttribute('aria-sort', 'ascending');
    });

    test('given a mobile viewport, when the sort select changes, then cards follow the selected key and direction', () => {
        setViewport(375);
        renderTable(sortRowsFixture);

        const cards = screen.getAllByTestId('analytics-team-card');
        expect(within(cards[0]).getByText('Alice')).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Sort by'), {target: {value: 'name-desc'}});

        const sortedCards = screen.getAllByTestId('analytics-team-card');
        expect(within(sortedCards[0]).getByText('Zed')).toBeInTheDocument();
        expect(screen.getByLabelText('Sort by')).toHaveValue('name-desc');
    });
});
