import React from 'react';
import {fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, describe, expect, test, vi} from 'vitest';

import {ThemeProvider} from '@utils/mui';
import TeamPerformanceTable from '@modules/analytics/components/TeamPerformanceTable';
import type {AnalyticsTeamRow} from '@modules/analytics/types';

const rows: AnalyticsTeamRow[] = [
    {uid: 'u-1', label: 'Ada Lovelace', email: 'ada@example.com', count: 2, share: 40},
    {uid: 'u-2', label: 'Grace Hopper', email: 'grace@example.com', count: 5, share: 60},
    {uid: 'u-3', label: 'Zoe Smith', email: 'zoe@example.com', count: 0, share: 0},
];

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

/**
 * Emotion emits responsive `sx` declarations into `@media (min-width:0px)` (xs) and
 * `@media (min-width:600px)` (sm) blocks. jsdom always resolves the sm block regardless
 * of the matchMedia shim, so computed styles cannot expose xs values — assert the
 * generated CSS scoped to the element's Emotion classes instead.
 */
function emotionCssFor(element: Element | null, mediaQuery?: string): string {
    const emotionClasses = Array.from(element?.classList ?? []).filter((name) => name.startsWith('css-'));

    return Array.from(document.querySelectorAll('style[data-emotion]'))
        .map((style) => style.textContent ?? '')
        .join('\n')
        .split('\n')
        .filter((line) => emotionClasses.some((cls) => line.includes(`.${cls}`)))
        .filter((line) => mediaQuery === undefined || line.trimStart().startsWith(mediaQuery))
        .join('\n');
}

function renderTable(data: AnalyticsTeamRow[] = rows) {
    return render(
        <ThemeProvider>
            <TeamPerformanceTable rows={data} />
        </ThemeProvider>
    );
}

describe('TeamPerformanceTable', () => {
    afterEach(() => {
        setViewport(375);
    });

    test('given a desktop viewport, when rendered, then a sortable table shows every team member', () => {
        // GIVEN a desktop viewport
        setViewport(1200);

        // WHEN the team table renders
        renderTable();

        // THEN the desktop table is present with accessible sort state and default count ordering
        const table = screen.getByTestId('analytics-team-table');
        expect(within(table).getByText('Grace Hopper')).toBeInTheDocument();
        expect(within(table).getByText('Ada Lovelace')).toBeInTheDocument();
        expect(within(table).getByText('Zoe Smith')).toBeInTheDocument();
        expect(within(table).getByRole('columnheader', {name: /Reservations/})).toHaveAttribute('aria-sort', 'descending');

        // WHEN the count header is toggled
        fireEvent.click(within(table).getByRole('button', {name: /Reservations/}));

        // THEN the order flips to ascending
        expect(within(table).getByRole('columnheader', {name: /Reservations/})).toHaveAttribute('aria-sort', 'ascending');
        const bodyRows = within(table).getAllByRole('row').slice(1);
        expect(bodyRows[0]).toHaveTextContent('Zoe Smith');
    });

    test('given a search term, when typed, then only matching rows remain', () => {
        // GIVEN a desktop viewport
        setViewport(1200);
        renderTable();

        // WHEN the user searches by email
        fireEvent.change(screen.getByTestId('analytics-team-search'), {target: {value: 'grace@example.com'}});

        // THEN only that team member remains
        const table = screen.getByTestId('analytics-team-table');
        expect(within(table).getAllByRole('row')).toHaveLength(2);
        expect(within(table).getByText('Grace Hopper')).toBeInTheDocument();
        expect(within(table).queryByText('Ada Lovelace')).not.toBeInTheDocument();
    });

    test('given a mobile viewport, when rendered, then cards replace the table and percentages are numeric', () => {
        // GIVEN a mobile viewport
        setViewport(375);

        // WHEN the team section renders
        renderTable();

        // THEN no MUI table is mounted, cards show shares, and a sort select is available
        expect(screen.queryByTestId('analytics-team-table')).not.toBeInTheDocument();
        expect(screen.getByTestId('analytics-team-cards')).toBeInTheDocument();
        expect(screen.getByText('60.0%')).toBeInTheDocument();
        expect(screen.getByLabelText('Sort by')).toHaveValue('count-desc');

        // WHEN the user sorts by name
        fireEvent.change(screen.getByLabelText('Sort by'), {target: {value: 'name-asc'}});

        // THEN the first card is alphabetically first
        const cards = screen.getAllByTestId('analytics-team-card');
        expect(cards[0]).toHaveTextContent('Ada Lovelace');
    });

    test('given a search with no matches, when rendered, then an empty state explains why', () => {
        // GIVEN a mobile viewport
        setViewport(375);
        renderTable();

        // WHEN the search matches no one
        fireEvent.change(screen.getByTestId('analytics-team-search'), {target: {value: 'nobody'}});

        // THEN a targeted empty state replaces the cards
        expect(screen.getByTestId('analytics-team-empty')).toHaveTextContent('No team members match your search.');
        expect(screen.queryAllByTestId('analytics-team-card')).toHaveLength(0);
    });

    test('given tied rows, when each desktop column is sorted, then stable tie-breaks and aria-sort are applied', () => {
        // GIVEN desktop rows with equal counts and shares, including duplicate labels
        setViewport(1200);
        const tiedRows: AnalyticsTeamRow[] = [
            {uid: 'z-1', label: 'Same', email: 'z@example.com', count: 2, share: 50},
            {uid: 'a-1', label: 'Same', email: 'a@example.com', count: 2, share: 50},
            {uid: 'b-1', label: 'Alpha', email: 'b@example.com', count: 2, share: 50},
            {uid: 'c-1', label: 'Zoe', email: 'c@example.com', count: 0, share: 100},
        ];
        renderTable(tiedRows);
        const table = screen.getByTestId('analytics-team-table');
        const bodyLabels = (): string[] => within(table).getAllByRole('row').slice(1).map(
            (row) => within(row).getAllByRole('cell')[0].textContent ?? ''
        );

        // WHEN the default count sort is applied, then label and UID break equal counts
        expect(bodyLabels()).toEqual(['Alpha', 'Same', 'Same', 'Zoe']);

        // WHEN share is sorted descending and toggled, then percentage ties use the same tie-break
        fireEvent.click(within(table).getByRole('button', {name: /Share/}));
        expect(within(table).getByRole('columnheader', {name: /Share/})).toHaveAttribute('aria-sort', 'descending');
        expect(bodyLabels()).toEqual(['Zoe', 'Alpha', 'Same', 'Same']);

        fireEvent.click(within(table).getByRole('button', {name: /Share/}));
        expect(within(table).getByRole('columnheader', {name: /Share/})).toHaveAttribute('aria-sort', 'ascending');
        expect(bodyLabels()).toEqual(['Alpha', 'Same', 'Same', 'Zoe']);

        // WHEN name is sorted in both directions, then every header reports its own sort state
        fireEvent.click(within(table).getByRole('button', {name: /Staff Member/}));
        expect(within(table).getByRole('columnheader', {name: /Staff Member/})).toHaveAttribute('aria-sort', 'ascending');
        expect(within(table).getByRole('columnheader', {name: /Reservations/})).toHaveAttribute('aria-sort', 'none');

        fireEvent.click(within(table).getByRole('button', {name: /Staff Member/}));
        expect(within(table).getByRole('columnheader', {name: /Staff Member/})).toHaveAttribute('aria-sort', 'descending');
        expect(bodyLabels()).toEqual(['Zoe', 'Same', 'Same', 'Alpha']);

        // WHEN the count header is re-selected, then the default descending order returns
        fireEvent.click(within(table).getByRole('button', {name: /Reservations/}));
        expect(within(table).getByRole('columnheader', {name: /Reservations/})).toHaveAttribute('aria-sort', 'descending');
        expect(bodyLabels()).toEqual(['Alpha', 'Same', 'Same', 'Zoe']);
    });

    test('given a mobile viewport, when rendered, then the sort and search controls stack and fill the width', () => {
        // GIVEN a mobile viewport
        setViewport(375);

        // WHEN the team section renders
        renderTable();

        // THEN the sort/search controls stack vertically and stretch to the container width
        const searchInput = screen.getByTestId('analytics-team-search');
        const controlsStack = searchInput.closest('.MuiStack-root');
        expect(controlsStack).not.toBeNull();
        expect(emotionCssFor(controlsStack, '@media (min-width:0px)')).toContain('flex-direction:column');
        expect(emotionCssFor(controlsStack, '@media (min-width:0px)')).toContain('align-items:stretch');
        expect(emotionCssFor(controlsStack, '@media (min-width:0px)')).toContain('width:100%');

        // AND the sort select drops its fixed minimum width and fills the stacked row
        const sortSelect = screen.getByLabelText('Sort by');
        const sortField = sortSelect.closest('.MuiFormControl-root');
        expect(sortField).not.toBeNull();
        expect(emotionCssFor(sortField)).toContain('min-width:0');
        expect(emotionCssFor(sortField, '@media (min-width:0px)')).toContain('width:100%');
    });

    test('given a desktop viewport, when rendered, then the search control sits in an inline row', () => {
        // GIVEN a desktop viewport
        setViewport(1200);

        // WHEN the team section renders
        renderTable();

        // THEN the mobile sort select is gone (the matchMedia shim selects the desktop branch)
        expect(screen.queryByLabelText('Sort by')).not.toBeInTheDocument();

        // AND the controls Stack keeps its row / centered / auto-width desktop layout
        const searchInput = screen.getByTestId('analytics-team-search');
        const controlsStack = searchInput.closest('.MuiStack-root');
        expect(controlsStack).not.toBeNull();
        expect(emotionCssFor(controlsStack, '@media (min-width:600px)')).toContain('flex-direction:row');
        expect(emotionCssFor(controlsStack, '@media (min-width:600px)')).toContain('align-items:center');
        expect(emotionCssFor(controlsStack, '@media (min-width:600px)')).toContain('width:auto');
    });

    test('given a mobile viewport, when rendered, then long card labels and emails ellipsize with a title', () => {
        // GIVEN a mobile viewport with a long name and email
        setViewport(375);
        const longRows: AnalyticsTeamRow[] = [
            {uid: 'u-long', label: 'Alexandra Smith', email: 'alexandra.smith@venue.example.com', count: 3, share: 100},
        ];

        // WHEN the team cards render
        renderTable(longRows);
        const card = screen.getByTestId('analytics-team-card');
        const name = within(card).getByText('Alexandra Smith');
        const email = within(card).getByText('alexandra.smith@venue.example.com');

        // THEN the text container and both Typographies clip/truncate instead of bleeding past the card
        expect(name.parentElement).toHaveStyle({overflow: 'hidden', minWidth: 0});
        expect(name).toHaveStyle({overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'});
        expect(name).toHaveAttribute('title', 'Alexandra Smith');
        expect(email).toHaveStyle({overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'});
        expect(email).toHaveAttribute('title', 'alexandra.smith@venue.example.com');

        // AND the numeric block stays unshrinkable
        const count = within(card).getByText('3 reservations');
        expect(count.parentElement).toHaveStyle({flexShrink: 0});
    });

    test('given a mobile viewport with more than 6 team members, when rendered, then only 6 cards show with pagination', () => {
        setViewport(375);
        const manyRows: AnalyticsTeamRow[] = Array.from({length: 8}, (_, i) => ({
            uid: `u-${i + 1}`,
            label: `Member ${i + 1}`,
            email: `m${i + 1}@example.com`,
            count: 10 - i,
            share: 10,
        }));
        renderTable(manyRows);

        expect(screen.getAllByTestId('analytics-team-card')).toHaveLength(6);
        const pagination = screen.getByRole('navigation');
        expect(pagination).toBeInTheDocument();
        fireEvent.click(within(pagination).getByRole('button', {name: /Go to page 2/i}));
        expect(screen.getAllByTestId('analytics-team-card')).toHaveLength(2);
    });
});
