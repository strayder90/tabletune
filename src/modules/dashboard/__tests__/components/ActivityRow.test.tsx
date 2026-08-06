import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';
import {Stack} from '@mui/material';

// eslint-disable-next-line import/order
import {ThemeProvider} from '@utils/mui';

import type {DashboardActivityItem, DashboardActivityTone} from '@modules/dashboard/types';
import ActivityRow from '@modules/dashboard/components/ActivityRow';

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

function renderRow(item: DashboardActivityItem) {
    return render(
        <ThemeProvider>
            <ActivityRow item={item}/>
        </ThemeProvider>
    );
}

function getIconContainer(): HTMLElement {
    const row = screen.getByRole('listitem');

    return row.firstChild as HTMLElement;
}

describe('ActivityRow', () => {
    test('renders a listitem with the title and status label', () => {
        renderRow(makeItem({id: 'a-1', title: 'Reservation created', statusLabel: 'Pending'}));

        expect(screen.getByRole('listitem')).toBeInTheDocument();
        expect(screen.getByText('Reservation created')).toBeInTheDocument();
        expect(screen.getByText('Pending')).toBeInTheDocument();
    });

    test('renders the secondary line with table, guests, and guest name', () => {
        renderRow(makeItem({id: 'a-1', tableLabel: 'Table 1', guestsCount: 4, guestName: 'John Doe'}));

        const secondary = screen.getByText('4 guests').parentElement as HTMLElement;

        expect(secondary).toHaveTextContent('Table 1 • 4 guests • John Doe');
        expect(screen.getByText('Table 1')).toBeInTheDocument();
        expect(screen.getByText('John Doe')).toBeInTheDocument();
    });

    test('renders "No table assigned" in red when the reservation has no table', () => {
        renderRow(makeItem({id: 'a-1', tableLabel: null}));

        const unassigned = screen.getByText('No table assigned');

        expect(unassigned).toBeInTheDocument();
        expect(getBaseRuleStyle(unassigned, 'color')).toBe('#EF4444');
    });

    test('does not apply the red error color when a table label is present', () => {
        renderRow(makeItem({id: 'a-1', tableLabel: 'Table 1'}));

        const tableSegment = screen.getByText('Table 1');

        expect(tableSegment).toBeInTheDocument();
        // No error.main sx override when tableLabel is set — the segment keeps
        // the inherited text.secondary color (no own color rule emitted).
        expect(getBaseRuleStyle(tableSegment, 'color')).toBeNull();
    });

    test('falls back to Unknown for a missing guest name', () => {
        renderRow(makeItem({id: 'a-1', guestName: 'Unknown'}));

        expect(screen.getByText('Unknown')).toBeInTheDocument();
    });

    test('shows the walk-in chip only for walk-in reservations', () => {
        const {unmount} = renderRow(makeItem({id: 'a-1', isWalkIn: true}));

        expect(screen.getByText('Walk-in')).toBeInTheDocument();

        unmount();
        renderRow(makeItem({id: 'a-1', isWalkIn: false}));

        expect(screen.queryByText('Walk-in')).not.toBeInTheDocument();
    });

    test('renders the relative time with a clock icon', () => {
        renderRow(makeItem({id: 'a-1', time: minutesAgo(12)}));

        expect(screen.getByText('12m ago')).toBeInTheDocument();
        expect(screen.getByTestId('AccessTimeOutlinedIcon')).toBeInTheDocument();
    });

    test('omits the time label when the timestamp is unparseable', () => {
        renderRow(makeItem({id: 'a-1', time: 'not-a-date'}));

        expect(screen.queryByText(/ago|just now/)).not.toBeInTheDocument();
        expect(screen.getByTestId('AccessTimeOutlinedIcon')).toBeInTheDocument();
    });

    test('truncates long titles with an ellipsis', () => {
        renderRow(makeItem({id: 'a-1', title: 'Very long title that must truncate'}));

        const title = screen.getByText('Very long title that must truncate');

        expect(getBaseRuleStyle(title, 'overflow')).toBe('hidden');
        expect(getBaseRuleStyle(title, 'text-overflow')).toBe('ellipsis');
        expect(getBaseRuleStyle(title, 'white-space')).toBe('nowrap');
    });

    test('applies the per-tone icon container tint and icon color', () => {
        const toneCases: {tone: DashboardActivityTone; tint: string; color: string}[] = [
            {tone: 'checkedIn', tint: 'rgba(245, 158, 11, 0.12)', color: '#F59E0B'},
            {tone: 'confirmed', tint: 'rgba(59, 130, 246, 0.12)', color: '#3B82F6'},
            {tone: 'waiting', tint: 'rgba(139, 92, 246, 0.12)', color: '#8B5CF6'},
            {tone: 'muted', tint: 'rgba(148, 163, 184, 0.12)', color: '#94A3B8'},
        ];

        render(
            <ThemeProvider>
                <Stack>
                    {toneCases.map(({tone, tint, color}) => (
                        <ActivityRow key={tone} item={makeItem({id: `a-${tone}`, tone})}/>
                    ))}
                </Stack>
            </ThemeProvider>
        );

        const items = screen.getAllByRole('listitem');

        expect(items).toHaveLength(4);

        items.forEach((item, index) => {
            const chip = item.firstChild as HTMLElement;
            const {tint, color} = toneCases[index];

            expect(chip.getAttribute('aria-hidden')).toBe('true');
            expect(getBaseRuleStyle(chip, 'background-color')).toBe(tint);
            expect(getBaseRuleStyle(chip, 'width')).toBe('32px');
            expect(getBaseRuleStyle(chip, 'height')).toBe('32px');
            expect(getBaseRuleStyle(chip, 'border-radius')).toBe('12px');
            expect(getBaseRuleStyle(chip, 'display')).toBe('flex');

            const icon = chip.querySelector('svg') as HTMLElement;

            expect(icon).not.toBeNull();
            expect(icon.getAttribute('aria-hidden')).toBe('true');
            expect(getBaseRuleStyle(icon, 'color')).toBe(color);
            expect(getBaseRuleStyle(icon, 'font-size')).toBe('18px');
        });
    });
});
