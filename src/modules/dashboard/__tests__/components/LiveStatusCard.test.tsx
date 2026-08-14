import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen, within} from '@testing-library/react';

// eslint-disable-next-line import/order
import {ThemeProvider} from '@utils/mui';

import type {LiveStatusRow} from '@modules/dashboard/types';
import LiveStatusCard from '@modules/dashboard/components/LiveStatusCard';

const standardRows: LiveStatusRow[] = [
    {id: 'current-event', label: 'Current Event', value: 'Neon Night'},
    {id: 'arrived-reservations', label: 'Arrived Reservations', value: '4 / 20', progress: 20},
    {id: 'walk-ins', label: 'Walk-ins', value: '1'},
    {id: 'waiting-list', label: 'Waiting List', value: '3'},
    {id: 'vip-occupied', label: 'VIP Tables Occupied', value: '1 / 2'},
    {id: 'tables-occupied', label: 'Tables Occupied', value: '2 / 4', progress: 50},
];

/**
 * happy-dom's getComputedStyle does not resolve emotion sx values, so assert
 * against the emotion-generated stylesheet rules for the element's class
 * instead (same pattern as Dashboard.test.tsx). Static (non-responsive)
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

/**
 * happy-dom can't resolve the emotion-generated descendant rule for MUI
 * component internals (e.g. the `& .MuiLinearProgress-bar` fill), so search
 * stylesheet rules whose selector references both the styled root's emotion
 * class and the internal class fragment (same pattern as getBaseRuleStyle).
 */
function getNestedRuleStyle(rootClass: string, selectorFragment: string, property: string): string | null {
    for (const sheet of Array.from(document.styleSheets)) {
        let cssRules: CSSRule[] = [];

        try {
            cssRules = Array.from(sheet.cssRules);
        } catch {
            continue;
        }

        for (const rule of cssRules) {
            if (
                rule instanceof CSSStyleRule
                && rule.selectorText.includes(rootClass)
                && rule.selectorText.includes(selectorFragment)
            ) {
                const value = rule.style.getPropertyValue(property);

                if (value) {
                    return value;
                }
            }
        }
    }

    return null;
}

function renderCard(rows: LiveStatusRow[]) {
    return render(
        <ThemeProvider>
            <LiveStatusCard rows={rows}/>
        </ThemeProvider>
    );
}

function getListItems(): HTMLElement[] {
    return screen.getAllByRole('listitem');
}

function getRowChip(row: HTMLElement): HTMLElement {
    const line = row.firstChild as HTMLElement;

    return line.firstChild as HTMLElement;
}

describe('LiveStatusCard', () => {
    test('renders the header with a glowing status dot and LIVE STATUS title', () => {
        renderCard(standardRows);

        const title = screen.getByText('LIVE STATUS');

        expect(title).toBeInTheDocument();
        expect(getBaseRuleStyle(title, 'font-weight')).toBe('600');
        expect(getBaseRuleStyle(title, 'letter-spacing')).toBe('0.5px');

        const header = title.parentElement;
        const dot = header?.firstChild as HTMLElement;

        expect(header).not.toBeNull();
        expect(dot.getAttribute('aria-hidden')).toBe('true');
        expect(getBaseRuleStyle(dot, 'width')).toBe('8px');
        expect(getBaseRuleStyle(dot, 'height')).toBe('8px');
        expect(getBaseRuleStyle(dot, 'border-radius')).toBe('50%');
        expect(getBaseRuleStyle(dot, 'background-color')).toBe('#22C55E');
        expect(getBaseRuleStyle(dot, 'box-shadow')).toContain('6px');
        expect(getBaseRuleStyle(dot, 'box-shadow')).toContain('rgba(34, 197, 94');
    });

    test('renders the header divider with the glass border color', () => {
        renderCard(standardRows);

        const list = screen.getByRole('list');
        const divider = list.previousElementSibling as HTMLElement;

        expect(divider.tagName).toBe('HR');
        expect(getBaseRuleStyle(divider, 'border-color')).toBe('rgba(255, 255, 255, 0.08)');
    });

    test('pins the Paper shell styling (radius, surface, padding, border color)', () => {
        renderCard(standardRows);

        const paper = screen.getByRole('list').parentElement;

        expect(paper).not.toBeNull();

        if (paper === null) {
            throw new Error('Paper shell not found');
        }

        expect(paper.className).toContain('MuiPaper-root');
        // borderRadius 2.5 × theme.shape.borderRadius (8)
        expect(getBaseRuleStyle(paper, 'border-radius')).toBe('20px');
        // theme.palette.backgroundSurface / borderPrimary tokens
        expect(getBaseRuleStyle(paper, 'background-color')).toBe('#1B1F2A');
        expect(getBaseRuleStyle(paper, 'padding')).toBe('16px');
        expect(getBaseRuleStyle(paper, 'border-color')).toBe('#313949');
    });

    test('renders six rows in order with list semantics', () => {
        renderCard(standardRows);

        const list = screen.getByRole('list');
        const items = getListItems();

        expect(items).toHaveLength(6);

        const expected = [
            ['Current Event', 'Neon Night'],
            ['Arrived Reservations', '4 / 20'],
            ['Walk-ins', '1'],
            ['Waiting List', '3'],
            ['VIP Tables Occupied', '1 / 2'],
            ['Tables Occupied', '2 / 4'],
        ];

        expected.forEach(([label, value], index) => {
            expect(within(items[index]).getByText(label)).toBeInTheDocument();
            expect(within(items[index]).getByText(value)).toBeInTheDocument();
        });

        // DOM order matches the row order passed in
        expected.forEach(([label], index) => {
            if (index > 0) {
                const previous = within(items[index - 1]).getByText(expected[index - 1][0]);
                const current = within(items[index]).getByText(label);

                expect(previous.compareDocumentPosition(current) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
            }
        });
    });

    test('applies the per-row chip tint and icon color', () => {
        renderCard(standardRows);

        const items = getListItems();
        const expectedTints = [
            'rgba(59, 130, 246, 0.12)',
            'rgba(59, 130, 246, 0.12)',
            'rgba(34, 197, 94, 0.12)',
            'rgba(255, 167, 38, 0.12)',
            'rgba(139, 92, 246, 0.12)',
            'rgba(245, 158, 11, 0.12)',
        ];
        const expectedIconColors = [
            '#3B82F6',
            '#3B82F6',
            '#22C55E',
            '#FFA726',
            '#8B5CF6',
            '#F59E0B',
        ];

        expectedTints.forEach((tint, index) => {
            const chip = getRowChip(items[index]);

            expect(getBaseRuleStyle(chip, 'background-color')).toBe(tint);
            expect(getBaseRuleStyle(chip, 'width')).toBe('32px');
            expect(getBaseRuleStyle(chip, 'height')).toBe('32px');
            expect(getBaseRuleStyle(chip, 'border-radius')).toBe('12px');
            expect(chip.getAttribute('aria-hidden')).toBe('true');

            const icon = chip.querySelector('svg') as HTMLElement;

            expect(icon).not.toBeNull();
            expect(getBaseRuleStyle(icon, 'color')).toBe(expectedIconColors[index]);
            expect(getBaseRuleStyle(icon, 'font-size')).toBe('18px');
            expect(icon.getAttribute('aria-hidden')).toBe('true');
        });
    });

    test('renders progress bars only for bar rows with clamped aria-valuenow', () => {
        renderCard(standardRows);

        const bars = screen.getAllByRole('progressbar');

        expect(bars).toHaveLength(2);
        expect(bars[0]).toHaveAttribute('aria-label', 'Arrived Reservations');
        expect(bars[0]).toHaveAttribute('aria-valuenow', '20');
        expect(bars[0]).toHaveAttribute('aria-valuemin', '0');
        expect(bars[0]).toHaveAttribute('aria-valuemax', '100');
        expect(bars[1]).toHaveAttribute('aria-label', 'Tables occupied');
        expect(bars[1]).toHaveAttribute('aria-valuenow', '50');

        for (const bar of bars) {
            expect(getBaseRuleStyle(bar, 'height')).toBe('4px');
            // MUI sx borderRadius is multiplied by theme.shape.borderRadius (8)
            expect(getBaseRuleStyle(bar, 'border-radius')).toBe('16px');
        }
    });

    test('rounds the inner progress fill via the nested .MuiLinearProgress-bar rule', () => {
        renderCard(standardRows);

        const bar = screen.getAllByRole('progressbar')[0];
        const rootClass = bar.className.split(' ').pop();
        const innerFill = bar.querySelector('.MuiLinearProgress-bar') as HTMLElement | null;

        expect(innerFill).not.toBeNull();

        if (innerFill === null) {
            throw new Error('Inner progress fill not found');
        }

        expect(innerFill.className).toContain('MuiLinearProgress-bar');
        // sx '& .MuiLinearProgress-bar': {borderRadius: 2} → 2 × 8
        expect(getNestedRuleStyle(String(rootClass), '.MuiLinearProgress-bar', 'border-radius')).toBe('16px');
    });

    test('renders the arrived-reservations bar in primary and tables bar in warning color', () => {
        renderCard(standardRows);

        const bars = screen.getAllByRole('progressbar');

        expect(bars[0].className).toContain('MuiLinearProgress-colorPrimary');
        expect(bars[1].className).toContain('MuiLinearProgress-colorWarning');
    });

    test('renders no bar when progress is undefined and shows the em dash value', () => {
        renderCard(standardRows);

        const items = getListItems();

        expect(within(items[4]).getByText('1 / 2')).toBeInTheDocument();
        expect(within(items[4]).queryByRole('progressbar')).not.toBeInTheDocument();
    });

    test('renders a bar at the clamped maximum of 100', () => {
        const rows: LiveStatusRow[] = [
            {id: 'arrived-reservations', label: 'Arrived Reservations', value: '9 / 2', progress: 100},
        ];

        renderCard(rows);

        const bar = screen.getByRole('progressbar');

        expect(bar).toHaveAttribute('aria-valuenow', '100');
    });

    test('renders a bar at progress 0', () => {
        const rows: LiveStatusRow[] = [
            {id: 'arrived-reservations', label: 'Arrived Reservations', value: '0 / 4', progress: 0},
        ];

        renderCard(rows);

        const bar = screen.getByRole('progressbar');

        expect(bar).toHaveAttribute('aria-valuenow', '0');
    });

    test('truncates long labels with ellipsis', () => {
        renderCard(standardRows);

        const label = screen.getByText('Current Event');

        expect(getBaseRuleStyle(label, 'text-overflow')).toBe('ellipsis');
        expect(getBaseRuleStyle(label, 'white-space')).toBe('nowrap');
        expect(getBaseRuleStyle(label, 'overflow')).toBe('hidden');
        expect(getBaseRuleStyle(label, 'flex')).toBe('1 1 0%');
    });

    test('does not render any percentage text', () => {
        renderCard(standardRows);

        expect(screen.getByRole('list').textContent).not.toContain('%');
    });

    test('renders the header only when there are no rows', () => {
        renderCard([]);

        expect(screen.getByText('LIVE STATUS')).toBeInTheDocument();
        expect(screen.queryByRole('list')).toBeInTheDocument();
        expect(screen.queryAllByRole('listitem')).toHaveLength(0);
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });
});
