import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';

import RecentActivityCard from '@modules/dashboard/components/RecentActivityCard';
import type {DashboardActivityItem} from '@modules/dashboard/types';
import {themePalette as dashboardPalette} from '@utils/mui';

const minutesAgo = (minutes: number): string =>
    new Date(Date.now() - minutes * 60 * 1000).toISOString();

function makeItem(overrides: Partial<DashboardActivityItem> & {id: string}): DashboardActivityItem {
    return {
        id: overrides.id,
        label: 'Table 1 — 4 guests — Confirmed',
        severity: 'medium',
        time: minutesAgo(5),
        ...overrides,
    };
}

function getDotForLabel(label: string): HTMLElement {
    const labelElement = screen.getByText(label);
    const row = labelElement.parentElement;

    if (!row) {
        throw new Error(`Activity row not found for label ${label}`);
    }

    const dot = row.querySelector('[class*="MuiBox-root"]');

    if (!dot) {
        throw new Error(`Dot not found for label ${label}`);
    }

    return dot as HTMLElement;
}

describe('RecentActivityCard', () => {
    test('renders the Recent Activity heading', () => {
        render(<RecentActivityCard activityItems={[]} />);

        expect(screen.getByText('Recent Activity')).toBeInTheDocument();
    });

    test('stretches the Paper root to fill the grid cell height', () => {
        render(<RecentActivityCard activityItems={[]} />);

        // The heading Typography's parent is the Paper root (the card's top-level div).
        const paper = screen.getByText('Recent Activity').parentElement;

        if (!paper) {
            throw new Error('Paper root not found');
        }

        expect(paper.className).toContain('MuiPaper-root');
        // Feed cards sit in a grid row where the sibling preview card is taller —
        // the card must stretch to match (align-items: stretch + height: 100%).
        expect(paper).toHaveStyle('height: 100%');
    });

    test('renders activity items with labels', () => {
        const items = [
            makeItem({id: 'a-1', label: 'VIP Booth — 6 guests — Arrived'}),
            makeItem({id: 'a-2', label: 'Table 2 — 2 guests — Pending'}),
        ];
        render(<RecentActivityCard activityItems={items} />);

        expect(screen.getByText('VIP Booth — 6 guests — Arrived')).toBeInTheDocument();
        expect(screen.getByText('Table 2 — 2 guests — Pending')).toBeInTheDocument();
    });

    test('renders a list with listitem roles', () => {
        render(<RecentActivityCard activityItems={[makeItem({id: 'a-1'})]} />);

        expect(screen.getByRole('list')).toBeInTheDocument();
        expect(screen.getAllByRole('listitem')).toHaveLength(1);
    });

    test('colors severity dots per severity', () => {
        const items = [
            makeItem({id: 'a-1', label: 'High item', severity: 'high'}),
            makeItem({id: 'a-2', label: 'Medium item', severity: 'medium'}),
            makeItem({id: 'a-3', label: 'Low item', severity: 'low'}),
        ];
        render(<RecentActivityCard activityItems={items} />);

        expect(getDotForLabel('High item')).toHaveStyle(`background-color: ${dashboardPalette.error}`);
        expect(getDotForLabel('Medium item')).toHaveStyle(`background-color: ${dashboardPalette.warning}`);
        expect(getDotForLabel('Low item')).toHaveStyle(`background-color: ${dashboardPalette.textMuted}`);
    });

    test('renders relative time for items with a timestamp', () => {
        render(
            <RecentActivityCard
                activityItems={[makeItem({id: 'a-1', time: minutesAgo(12)})]}
            />
        );

        expect(screen.getByText('12m ago')).toBeInTheDocument();
    });

    test('omits the time when the item has no timestamp', () => {
        const item = makeItem({id: 'a-1', label: 'No time item'});
        delete item.time;
        render(<RecentActivityCard activityItems={[item]} />);

        expect(screen.getByText('No time item')).toBeInTheDocument();
        expect(screen.queryByText(/ago/)).not.toBeInTheDocument();
    });

    test('truncates long labels with an ellipsis', () => {
        render(
            <RecentActivityCard
                activityItems={[makeItem({id: 'a-1', label: 'Very long label that must truncate'})]}
            />
        );

        const label = screen.getByText('Very long label that must truncate');

        expect(label).toHaveStyle('overflow: hidden');
        expect(label).toHaveStyle('text-overflow: ellipsis');
        expect(label).toHaveStyle('white-space: nowrap');
    });

    test('renders the empty state when there are no items', () => {
        render(<RecentActivityCard activityItems={[]} />);

        expect(screen.getByText('No recent activity')).toBeInTheDocument();
        expect(screen.queryByRole('list')).not.toBeInTheDocument();
    });
});
