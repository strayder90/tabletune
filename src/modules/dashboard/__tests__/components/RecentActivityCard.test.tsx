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

        // Header divider separates the header from the activity list
        const separator = screen.getByRole('separator');

        expect(separator).toBeInTheDocument();
        expect(separator.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    test('renders at most 6 rows per page', () => {
        renderCard(makeItems(12));

        expect(within(getActivityList()).getAllByRole('listitem')).toHaveLength(6);
        expect(screen.getByText('Item 0')).toBeInTheDocument();
        expect(screen.queryByText('Item 6')).not.toBeInTheDocument();
    });

    test('hides pagination when there are 6 or fewer items', () => {
        renderCard(makeItems(6));

        expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
        expect(within(getActivityList()).getAllByRole('listitem')).toHaveLength(6);
    });

    test('shows pagination at 7+ items and pages to the second page', () => {
        // 7 items → ceil(7 / 6) = 2 pages; page 2 holds only item 6
        renderCard(makeItems(7));

        expect(screen.getByRole('navigation', {name: 'Activity pagination'})).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

        expect(screen.queryByText('Item 0')).not.toBeInTheDocument();
        expect(screen.getByText('Item 6')).toBeInTheDocument();
        expect(within(getActivityList()).getAllByRole('listitem')).toHaveLength(1);
    });

    test('renders a full second page of exactly 6 rows at 2 × PAGE_SIZE items', () => {
        // 12 items → 2 pages (6 / 6); page 2 pins slice((2-1)*6, 2*6) = indices 6-11,
        // so an off-by-one would leak a 7th row or drop Item 11
        renderCard(makeItems(12));

        const pagination = screen.getByRole('navigation', {name: 'Activity pagination'});

        // Exactly 2 pages: page-2 button present, no page-3 button
        expect(pagination).toBeInTheDocument();
        expect(within(pagination).getByRole('button', {name: 'Go to page 2'})).toBeInTheDocument();
        expect(within(pagination).queryByRole('button', {name: 'Go to page 3'})).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

        expect(within(getActivityList()).getAllByRole('listitem')).toHaveLength(6);
        expect(screen.getByText('Item 6')).toBeInTheDocument();
        expect(screen.getByText('Item 11')).toBeInTheDocument();
        expect(screen.queryByText('Item 5')).not.toBeInTheDocument();
    });

    test('clamps the page back across a page boundary without an empty flash', () => {
        // 20 items → 4 pages (6 / 6 / 6 / 2)
        const {rerender} = renderCard(makeItems(20));

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));
        expect(screen.getByText('Item 14')).toBeInTheDocument();

        // Shrink to 10 items → 2 pages (6 / 4) while still on page 3
        rerender(
            <ThemeProvider>
                <RecentActivityCard activityItems={makeItems(10)}/>
            </ThemeProvider>
        );

        // The clamp happens during render, so page-2 rows appear immediately —
        // no one-frame "No recent activity" flash on the stale page 3
        expect(screen.getByText('Item 7')).toBeInTheDocument();
        expect(screen.queryByText('Item 14')).not.toBeInTheDocument();
        expect(screen.queryByText('No recent activity')).not.toBeInTheDocument();

        // Pagination reflects the clamped page: page 2 of 2
        const pagination = screen.getByRole('navigation', {name: 'Activity pagination'});
        expect(within(pagination).getByRole('button', {name: 'page 2'})).toHaveAttribute('aria-current', 'page');
    });

    test('renders a divider under every row', () => {
        renderCard(makeItems(3));

        const items = within(getActivityList()).getAllByRole('listitem');

        expect(items).toHaveLength(3);

        // Same row-divider token as LiveStatusCard's list dividers (borderPrimary)
        for (const item of items) {
            expect(getBaseRuleStyle(item, 'border-bottom-width')).toBe('1px');
            expect(getBaseRuleStyle(item, 'border-bottom-style')).toBe('solid');
            expect(getBaseRuleStyle(item, 'border-bottom-color')).toBe('#313949');
        }
    });

    test('renders activity rows with titles, status labels, and guest info', () => {
        const items = [
            makeItem({id: 'a-1', title: 'Reservation created', statusLabel: 'Confirmed', tableLabel: 'VIP Booth A', guestsCount: 6, guestName: 'Jane Doe'}),
            makeItem({id: 'a-2', title: 'Reservation arrived', statusLabel: 'Checked in', tableLabel: null, guestsCount: 2, guestName: 'Unknown'}),
        ];
        renderCard(items);

        expect(screen.getByText('Reservation created')).toBeInTheDocument();
        expect(screen.getByText('Confirmed')).toBeInTheDocument();
        expect(screen.getByText('VIP Booth A')).toBeInTheDocument();
        expect(screen.getByText('Jane Doe')).toBeInTheDocument();
        expect(screen.getByText('Reservation arrived')).toBeInTheDocument();
        expect(screen.getByText('Checked in')).toBeInTheDocument();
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

        // Header divider renders in the empty state too; it precedes the placeholder
        const separator = screen.getByRole('separator');
        const emptyPlaceholder = screen.getByText('No recent activity');

        expect(separator).toBeInTheDocument();
        expect(separator.compareDocumentPosition(emptyPlaceholder) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    test('renders the header divider with the borderPrimary token', () => {
        renderCard([]);

        const separator = screen.getByRole('separator');

        // Same divider token as ActivityRow's row dividers; mb 2 = 16px
        expect(getBaseRuleStyle(separator, 'border-bottom-color')).toBe('#313949');
        expect(getBaseRuleStyle(separator, 'margin-bottom')).toBe('16px');
    });
});
