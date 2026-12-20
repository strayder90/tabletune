import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';
import {Stack} from '@mui/material';

// eslint-disable-next-line import/order
import {ThemeProvider} from '@utils/mui';

import DashboardStatCard from '@modules/dashboard/components/DashboardStatCard';
import type {DashboardMetricCard, DashboardMetricTone} from '@modules/dashboard/types';

const mockMetric: DashboardMetricCard = {
    id: 'metric-reservations',
    label: 'Reservations',
    value: '86',
    description: 'Active reservations',
    tone: 'primary',
};

test.each([
    ['Open', 'success.main', '#22C55E'],
    ['Closed', 'error.main', '#EF4444'],
    ['Closing soon', 'warning.main', '#F59E0B'],
] as const)('applies the %s status value color', (value, valueColor, color) => {
    render(<ThemeProvider><DashboardStatCard metric={{...mockMetric, label: 'Venue Status', value, valueColor}} /></ThemeProvider>);

    expect(getBaseRuleStyle(screen.getByText(value), 'color')).toBe(color);
    expect(getBaseRuleStyle(screen.getByText(value), 'text-transform')).toBe('none');
});

const toneCases: {tone: DashboardMetricTone; accent: string; tint: string}[] = [
    {tone: 'primary', accent: '#5B8CFF', tint: 'rgba(91, 140, 255, 0.12)'},
    {tone: 'gold', accent: '#F0BB78', tint: 'rgba(240, 187, 120, 0.12)'},
    {tone: 'success', accent: '#22C55E', tint: 'rgba(34, 197, 94, 0.12)'},
    {tone: 'warning', accent: '#F59E0B', tint: 'rgba(245, 158, 11, 0.12)'},
];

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

/**
 * happy-dom's getComputedStyle does not resolve responsive sx values, so
 * assert against the emotion-generated stylesheet rules for the element's
 * class instead (same pattern as EventFloorPreview.test.tsx). This variant
 * descends into @media rules to read breakpoint-specific values. Emotion
 * emits the xs base value as a `(min-width:0px)` media rule, so the base
 * value is read with minWidthPx = 0. Static (non-responsive) properties are
 * emitted in the element's base rule, so the @media pass falls back to the
 * base rule when no breakpoint value matches (locks static invariants such
 * as align-items and min-width too).
 */
function getMediaRuleStyle(element: HTMLElement, property: string, minWidthPx: number): string | null {
    const className = element.className.split(' ').pop();

    for (const sheet of Array.from(document.styleSheets)) {
        let cssRules: CSSRule[] = [];

        try {
            cssRules = Array.from(sheet.cssRules);
        } catch {
            continue;
        }

        for (const rule of cssRules) {
            if (!(rule instanceof CSSMediaRule)) {
                continue;
            }

            if (!rule.conditionText.includes(`min-width:${minWidthPx}px`)) {
                continue;
            }

            for (const innerRule of Array.from(rule.cssRules)) {
                if (innerRule instanceof CSSStyleRule && innerRule.selectorText.includes(String(className))) {
                    const value = innerRule.style.getPropertyValue(property);

                    if (value) {
                        return value;
                    }
                }
            }
        }
    }

    // Fallback: static (non-responsive) properties live in the element's base rule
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
            if (!(rule instanceof CSSStyleRule)) {
                continue;
            }

            // stylis strips whitespace around `>`, `~`, `+` combinators when
            // piping emotion sx through the style pipeline (e.g. the Stack
            // spacing rule emits `.css-<hash>>:not(style)~:not(style)`), so
            // normalize combinator whitespace before matching the fragment —
            // this keeps the in-code comments (written with spaces) aligned
            // with the fragments used here.
            const normalizedSelector = rule.selectorText.replace(/\s*(>|~|\+)\s*/g, '$1');

            if (normalizedSelector.includes(rootClass) && normalizedSelector.includes(selectorFragment)) {
                const value = rule.style.getPropertyValue(property);

                if (value) {
                    return value;
                }
            }
        }
    }

    return null;
}

function renderCard(metric: DashboardMetricCard = mockMetric) {
    const {container} = render(
        <ThemeProvider>
            <DashboardStatCard metric={metric}/>
        </ThemeProvider>
    );

    return container.firstChild as HTMLElement;
}

describe('DashboardStatCard', () => {
    test('renders label, value, and description', () => {
        renderCard();

        expect(screen.getByText('Reservations')).toBeInTheDocument();
        expect(screen.getByText('86')).toBeInTheDocument();
        expect(screen.getByText('Active reservations')).toBeInTheDocument();

        // Native title tooltips — readability fallback for the truncated
        // single-line label/description (desktop hover / mobile long-press)
        expect(screen.getByTitle('Reservations')).toBeInTheDocument();
        expect(screen.getByTitle('Active reservations')).toBeInTheDocument();
    });

    test('allows the Paper to shrink inside the 2×2 metrics grid', () => {
        const paper = renderCard();

        expect(paper.className).toContain('MuiPaper-root');
        // Direct grid child of dashboard-metrics-grid (repeat(2, minmax(0, 1fr)))
        // — min-width 0 keeps long content from pushing the track wider on mobile
        expect(getBaseRuleStyle(paper, 'min-width')).toBe('0');
    });

    test('applies surface styling to the Paper', () => {
        const paper = renderCard();

        expect(paper.className).toContain('MuiPaper-root');

        // Content inset — padding:1.5 → 12px on all sides (1 spacing unit = 8px)
        expect(getBaseRuleStyle(paper, 'padding')).toBe('12px');
        // Full-height fill so the 2×2 mobile grid tracks stay equal height
        expect(getBaseRuleStyle(paper, 'height')).toBe('100%');
        // backgroundSurface token — #1B1F2A (dark surface, matches theme.ts)
        expect(getBaseRuleStyle(paper, 'background-color')).toBe('#1B1F2A');
        // Positioned ancestor for the absolutely-floated accent strip and chip
        expect(getBaseRuleStyle(paper, 'position')).toBe('relative');
        // Clips the 999px-radius accent strip and chip overflow to the card
        expect(getBaseRuleStyle(paper, 'overflow')).toBe('hidden');
    });

    test('keeps the label on a single line with ellipsis truncation at all breakpoints inside a full-height column', () => {
        const paper = renderCard();

        const label = screen.getByText('Reservations');

        // Label truncation lives on the Typography itself — static single-line
        // ellipsis at ALL breakpoints (mobile 2×2 cards are ~104px wide, so
        // labels truncate rather than wrap everywhere)
        expect(getBaseRuleStyle(label, 'min-width')).toBe('0');
        expect(getBaseRuleStyle(label, 'white-space')).toBe('nowrap');
        expect(getBaseRuleStyle(label, 'text-overflow')).toBe('ellipsis');
        expect(getBaseRuleStyle(label, 'overflow')).toBe('hidden');

        // Horizontal growth constraint + vertical fill moved to the column —
        // the label's old flex:1 was replaced by column-level flex/min-width,
        // and justify-content space-between bottom-outs the description.
        const chip = paper.querySelector('svg')?.parentElement as HTMLElement;
        const column = chip?.previousElementSibling as HTMLElement;

        expect(column).not.toBeNull();
        expect(getBaseRuleStyle(column, 'flex')).toBe('1 1 0%');
        expect(getBaseRuleStyle(column, 'min-width')).toBe('0');
        expect(getBaseRuleStyle(column, 'height')).toBe('100%');
        expect(getBaseRuleStyle(column, 'justify-content')).toBe('space-between');

        // spacing:1 between label/value/description — MUI Stack spacing (no
        // flexGap) emits sibling margins via `'& > :not(style) ~ :not(style)'`
        // (`.MuiStack-root > :not(style) ~ :not(style) { margin-top: 8px }`).
        // stylis minifies combinator whitespace, so getNestedRuleStyle
        // normalizes `>`/`~` spacing before matching the fragment below.
        expect(getNestedRuleStyle(column.className.split(' ').pop() as string, ':not(style)~:not(style)', 'margin-top')).toBe('8px');
    });

    test('keeps the value and description on single lines with ellipsis truncation at all breakpoints', () => {
        renderCard();

        const value = screen.getByText('86');
        const description = screen.getByText('Active reservations');

        // Value: static truncation + responsive font size (1.5rem mobile,
        // MUI h4 2.125rem default from sm up)
        expect(getBaseRuleStyle(value, 'white-space')).toBe('nowrap');
        expect(getBaseRuleStyle(value, 'text-overflow')).toBe('ellipsis');
        expect(getBaseRuleStyle(value, 'overflow')).toBe('hidden');
        expect(getMediaRuleStyle(value, 'font-size', 0)).toBe('1.5rem');
        expect(getMediaRuleStyle(value, 'font-size', 600)).toBe('2.125rem');

        // Description: single-line ellipsis truncation at ALL breakpoints
        // (static, same treatment as the label)
        expect(getBaseRuleStyle(description, 'min-width')).toBe('0');
        expect(getBaseRuleStyle(description, 'white-space')).toBe('nowrap');
        expect(getBaseRuleStyle(description, 'text-overflow')).toBe('ellipsis');
        expect(getBaseRuleStyle(description, 'overflow')).toBe('hidden');
    });

    test('applies per-tone accent strip, uniform border, tinted chip, and no gradient bar', () => {
        render(
            <ThemeProvider>
                <Stack>
                    {toneCases.map(({tone}) => (
                        <DashboardStatCard
                            key={tone}
                            metric={{...mockMetric, id: `metric-${tone}`, tone}}
                        />
                    ))}
                </Stack>
            </ThemeProvider>
        );

        const papers = Array.from(document.querySelectorAll('.MuiPaper-root'));

        expect(papers).toHaveLength(4);

        papers.forEach((paper, index) => {
            const {accent, tint} = toneCases[index];
            const paperElement = paper as HTMLElement;

            // Uniform border restored — the per-tone left-border longhands are
            // gone; the tone accent now lives on the inner strip instead
            expect(getBaseRuleStyle(paperElement, 'border-left-width')).toBe('1px');
            expect(getBaseRuleStyle(paperElement, 'border-left-color')).toBe('#313949');
            expect(getBaseRuleStyle(paperElement, 'border-top-width')).toBe('1px');
            expect(getBaseRuleStyle(paperElement, 'border-right-width')).toBe('1px');
            expect(getBaseRuleStyle(paperElement, 'border-bottom-width')).toBe('1px');
            expect(getBaseRuleStyle(paperElement, 'border-top-color')).toBe('#313949');
            expect(getBaseRuleStyle(paperElement, 'border-right-color')).toBe('#313949');
            expect(getBaseRuleStyle(paperElement, 'border-bottom-color')).toBe('#313949');
            expect(getBaseRuleStyle(paperElement, 'min-width')).toBe('0');
            expect(getBaseRuleStyle(paperElement, 'border-radius')).toBe('20px');

            // Accent strip — first child of the Paper (before the row Stack)
            const strip = paperElement.firstElementChild as HTMLElement;

            expect(strip).not.toBeNull();
            expect(strip.getAttribute('aria-hidden')).toBe('true');
            expect(getBaseRuleStyle(strip, 'position')).toBe('absolute');
            expect(getBaseRuleStyle(strip, 'left')).toBe('0px');
            expect(getBaseRuleStyle(strip, 'top')).toBe('10px');
            expect(getBaseRuleStyle(strip, 'bottom')).toBe('10px');
            expect(getBaseRuleStyle(strip, 'width')).toBe('3px');
            expect(getBaseRuleStyle(strip, 'border-radius')).toBe('999px');
            expect(getBaseRuleStyle(strip, 'background-color')).toBe(accent);

            // Responsive tinted icon chip (28×28 mobile / 40×40 desktop,
            // aria-hidden parent of the icon svg). On mobile it floats
            // absolutely over the value row's right side; on desktop it sits
            // in-flow beside the content column.
            const chip = paperElement.querySelector('svg')?.parentElement as HTMLElement;

            expect(chip).not.toBeNull();
            expect(chip.getAttribute('aria-hidden')).toBe('true');
            expect(getMediaRuleStyle(chip, 'width', 0)).toBe('28px');
            expect(getMediaRuleStyle(chip, 'width', 600)).toBe('40px');
            expect(getMediaRuleStyle(chip, 'height', 0)).toBe('28px');
            expect(getMediaRuleStyle(chip, 'height', 600)).toBe('40px');
            expect(getBaseRuleStyle(chip, 'border-radius')).toBe('12px');
            expect(getBaseRuleStyle(chip, 'display')).toBe('flex');
            expect(getBaseRuleStyle(chip, 'align-items')).toBe('center');
            expect(getBaseRuleStyle(chip, 'justify-content')).toBe('center');
            expect(getBaseRuleStyle(chip, 'flex-shrink')).toBe('0');
            expect(getBaseRuleStyle(chip, 'background-color')).toBe(tint);

            // Responsive placement: absolute float (right side, vertically
            // centered against the Paper as the positioned ancestor) at xs,
            // static in-flow beside the column from sm up
            expect(getMediaRuleStyle(chip, 'position', 0)).toBe('absolute');
            expect(getMediaRuleStyle(chip, 'position', 600)).toBe('static');
            expect(getMediaRuleStyle(chip, 'top', 0)).toBe('50%');
            expect(getMediaRuleStyle(chip, 'top', 600)).toBe('auto');
            expect(getMediaRuleStyle(chip, 'right', 0)).toBe('12px');
            expect(getMediaRuleStyle(chip, 'right', 600)).toBe('auto');
            expect(getMediaRuleStyle(chip, 'transform', 0)).toBe('translateY(-50%)');
            expect(getMediaRuleStyle(chip, 'transform', 600)).toBe('none');

            const icon = chip.querySelector('svg') as HTMLElement;

            expect(icon).not.toBeNull();
            expect(icon.getAttribute('aria-hidden')).toBe('true');
            expect(getBaseRuleStyle(icon, 'color')).toBe(accent);
            expect(getMediaRuleStyle(icon, 'font-size', 0)).toBe('18px');
            expect(getMediaRuleStyle(icon, 'font-size', 600)).toBe('24px');

            // Outer row Stack (wraps column + chip) — chip must stay
            // vertically centered and the 8px spacing:1 gap must survive.
            // MUI Stack spacing (no flexGap) emits sibling margins via
            // `'& > :not(style) ~ :not(style)'`
            // (`.MuiStack-root > :not(style) ~ :not(style) { margin-left: 8px }`),
            // not CSS gap — the first-child rule (margin: 0) matches first in
            // getBaseRuleStyle, so target the sibling rule via
            // getNestedRuleStyle (which normalizes stylis-minified combinator
            // whitespace before matching)
            const row = chip?.parentElement as HTMLElement;

            expect(row).not.toBeNull();
            expect(getBaseRuleStyle(row, 'flex-direction')).toBe('row');
            expect(getBaseRuleStyle(row, 'align-items')).toBe('center');
            expect(getBaseRuleStyle(row, 'height')).toBe('100%');
            expect(getNestedRuleStyle(row.className.split(' ').pop() as string, ':not(style)~:not(style)', 'margin-left')).toBe('8px');

            // Gradient bar removed — last child is now the outer row Stack,
            // and no child carries a linear-gradient background
            const rowStack = paperElement.lastElementChild as HTMLElement;

            expect(rowStack).toBe(row);

            for (const child of Array.from(paperElement.children)) {
                expect(getBaseRuleStyle(child as HTMLElement, 'background-image')).toBeNull();
            }
        });
    });
});
