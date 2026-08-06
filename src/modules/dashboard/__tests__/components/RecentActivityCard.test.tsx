import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen, fireEvent, within} from '@testing-library/react';

// eslint-disable-next-line import/order
import {ThemeProvider} from '@utils/mui';

import type {DashboardActivityItem} from '@modules/dashboard/types';
import RecentActivityCard from '@modules/dashboard/components/RecentActivityCard';

const minutesAgo = (minutes: number): string =>
    new Date(Date.now() - minutes * 60 * 1000).toISOString();

function makeItem(overrides: Partial<DashboardActivityItem> & {id: string}): DashboardActivityItem {
    return {
        id: overrides.id,
        title: 'Table assigned',
        statusLabel: 'Confirmed',
        tableLabel: 'Table 1',
        guestsCount: 4,
        guestName: 'John Doe',
        time: minutesAgo(5),
        tone: 'confirmed',
        isWalkIn: false,
        ...overrides,
    };
}

function makeItems(count: number): DashboardActivityItem[] {
    return Array.from({length: count}, (_, index) =>
        makeItem({id: `a-${index}`, title: `Item ${index}`})
    );
}

function renderCard(items: DashboardActivityItem[]) {
    return render(
        <ThemeProvider>
            <RecentActivityCard activityItems={items}/>
        </ThemeProvider>
    );
}

/**
 * Returns the card's activity list. MUI Pagination renders an inner <ul> with
 * an implicit list role, so getAllByRole picks up both — the card's explicit
 * role="list" Stack always precedes the pagination <ul> in DOM order.
 */
function getActivityList(): HTMLElement {
    const lists = screen.getAllByRole('list');
    const cardList = lists[0];

    if (lists.length === 0) {
        throw new Error('Activity list not found');
    }

    return cardList;
}

describe('RecentActivityCard', () => {
    test('renders the RECENT ACTIVITY header with the subtitle', () => {
        renderCard([]);

        expect(screen.getByText('RECENT ACTIVITY')).toBeInTheDocument();
        expect(screen.getByText('Latest updates from today')).toBeInTheDocument();
    });

    test('stretches the Paper root to fill the grid cell height', () => {
        renderCard([]);

        // Header Typography sits inside the header Stack, which is the Paper root's direct child
        const paper = screen.getByText('RECENT ACTIVITY').parentElement?.parentElement as HTMLElement;

        if (!paper) {
            throw new Error('Paper root not found');
        }

        expect(paper.className).toContain('MuiPaper-root');
        expect(paper).toHaveStyle('height: 100%');
    });

    test('renders a list with listitem roles', () => {
        renderCard([makeItem({id: 'a-1'})]);

        const list = getActivityList();

        expect(list).toBeInTheDocument();
        expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    });

    test('renders at most 10 rows per page', () => {
        renderCard(makeItems(12));

        expect(within(getActivityList()).getAllByRole('listitem')).toHaveLength(10);
        expect(screen.getByText('Item 0')).toBeInTheDocument();
        expect(screen.queryByText('Item 10')).not.toBeInTheDocument();
    });

    test('hides pagination when there are 10 or fewer items', () => {
        renderCard(makeItems(10));

        expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
        expect(within(getActivityList()).getAllByRole('listitem')).toHaveLength(10);
    });

    test('shows pagination at 11+ items and pages to the second page', () => {
        renderCard(makeItems(15));

        expect(screen.getByRole('navigation', {name: 'Activity pagination'})).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

        expect(screen.queryByText('Item 0')).not.toBeInTheDocument();
        expect(screen.getByText('Item 10')).toBeInTheDocument();
        expect(screen.getByText('Item 14')).toBeInTheDocument();
    });

    test('clamps the page back across a page boundary without an empty flash', () => {
        const {rerender} = renderCard(makeItems(25));

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));
        expect(screen.getByText('Item 20')).toBeInTheDocument();

        rerender(
            <ThemeProvider>
                <RecentActivityCard activityItems={makeItems(15)}/>
            </ThemeProvider>
        );

        // The clamp happens during render, so page-2 rows appear immediately —
        // no one-frame "No recent activity" flash on the stale page 3
        expect(screen.getByText('Item 10')).toBeInTheDocument();
        expect(screen.queryByText('Item 20')).not.toBeInTheDocument();
        expect(screen.queryByText('No recent activity')).not.toBeInTheDocument();

        // Pagination reflects the clamped page: page 2 of 2
        const pagination = screen.getByRole('navigation', {name: 'Activity pagination'});
        expect(within(pagination).getByRole('button', {name: 'page 2'})).toHaveAttribute('aria-current', 'page');
    });

    test('renders activity rows with titles, status labels, and guest info', () => {
        const items = [
            makeItem({id: 'a-1', title: 'Reservation created', statusLabel: 'Confirmed', tableLabel: 'VIP Booth A', guestsCount: 6, guestName: 'Jane Doe'}),
            makeItem({id: 'a-2', title: 'Checked in', statusLabel: 'Arrived', tableLabel: null, guestsCount: 2, guestName: 'Unknown'}),
        ];
        renderCard(items);

        expect(screen.getByText('Reservation created')).toBeInTheDocument();
        expect(screen.getByText('Confirmed')).toBeInTheDocument();
        expect(screen.getByText('VIP Booth A')).toBeInTheDocument();
        expect(screen.getByText('Jane Doe')).toBeInTheDocument();
        expect(screen.getByText('Checked in')).toBeInTheDocument();
        expect(screen.getByText('Arrived')).toBeInTheDocument();
        expect(screen.getByText('No table assigned')).toBeInTheDocument();
        expect(screen.getByText('Unknown')).toBeInTheDocument();
    });

    test('renders relative time for items with a timestamp', () => {
        renderCard([makeItem({id: 'a-1', time: minutesAgo(12)})]);

        expect(screen.getByText('12m ago')).toBeInTheDocument();
    });

    test('renders the empty state when there are no items', () => {
        renderCard([]);

        expect(screen.getByText('No recent activity')).toBeInTheDocument();
        expect(screen.queryByRole('list')).not.toBeInTheDocument();
        expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    });
});
