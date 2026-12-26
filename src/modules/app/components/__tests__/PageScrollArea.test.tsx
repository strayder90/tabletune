import React from 'react';
import {render, screen} from '@testing-library/react';
import {describe, expect, test} from 'vitest';
import PageScrollArea from '@modules/app/components/PageScrollArea';

function emotionCss(): string {
    return [...document.querySelectorAll('style[data-emotion]')]
        .map((tag) => tag.textContent ?? '')
        .join('\n');
}

// Emotion style tags accumulate across renders in the same test file, so all
// CSS assertions are scoped to the scroll box's own generated class. Each
// occurrence of the class is captured with its surrounding rule text (media
// query prefixes included).
function scrollBoxCss(scrollBox: HTMLElement): string {
    const cls = scrollBox.className.split(' ').find((name) => name.startsWith('css-')) ?? '';
    const css = emotionCss();
    const chunks: string[] = [];
    let idx = css.indexOf(`.${cls}`);

    while (idx !== -1) {
        chunks.push(css.slice(Math.max(0, idx - 60), Math.min(css.length, idx + 240)));
        idx = css.indexOf(`.${cls}`, idx + 1);
    }

    return chunks.join('\n');
}

describe('PageScrollArea', () => {
    test('renders children inside the scroll area', () => {
        render(
            <PageScrollArea>
                <p>scrollable content</p>
            </PageScrollArea>
        );
        expect(screen.getByText('scrollable content')).toBeInTheDocument();
    });

    test('applies bottom nav reserve padding by default (withNavReserve defaults true)', () => {
        const {container} = render(
            <PageScrollArea>
                <p>content</p>
            </PageScrollArea>
        );
        const scrollBox = container.firstChild as HTMLElement;
        expect(scrollBox).toHaveStyle('flex: 1');
        expect(scrollBox).toHaveStyle('overflow-y: auto');
        // The sx-array form emits the safe-area-aware fallback pair for the
        // scroll box: plain 92px first (legacy Safari), then the max() lift —
        // both valid declarations, last valid wins. No NaNpx (the array-in-
        // spacing-prop serialization bug).
        const css = emotionCss();
        expect(css).toContain('padding-bottom:92px');
        expect(css).toContain('padding-bottom:max(92px, calc(76px + env(safe-area-inset-bottom)))');
        // Order is load-bearing: plain 92px fallback first, then the max() lift —
        // last-valid-wins cascade. The pair is emitted as separate per-property
        // rules, so assert relative order within the scroll box's own CSS.
        const scrollCss = scrollBoxCss(scrollBox);
        expect(scrollCss.indexOf('padding-bottom:92px')).toBeLessThan(
            scrollCss.indexOf('padding-bottom:max(92px')
        );
        expect(css).not.toContain('NaNpx');
    });

    test('renders no bottom nav reserve padding when withNavReserve is false', () => {
        const {container} = render(
            <PageScrollArea withNavReserve={false}>
                <p>content</p>
            </PageScrollArea>
        );
        const scrollBox = container.firstChild as HTMLElement;
        expect(scrollBox).toHaveStyle('flex: 1');
        expect(scrollBox).toHaveStyle('overflow-y: auto');
        expect(getComputedStyle(scrollBox).paddingBottom).toBe('0px');
        // Scoped to this box's own class: zeroed reserve, no nav-lift pair, no NaN.
        const css = scrollBoxCss(scrollBox);
        expect(css).not.toContain('padding-bottom:92px');
        expect(css).not.toContain('padding-bottom:max(92px');
        expect(css).not.toContain('NaNpx');
    });

    test('renders inner Container with default padding when no containerSx provided', () => {
        const {container} = render(
            <PageScrollArea>
                <p>content</p>
            </PageScrollArea>
        );
        const inner = container.querySelector('.MuiContainer-root') as HTMLElement;
        expect(inner).not.toBeNull();
        // Default container pb: {xs: 2, md: 3} — jsdom resolves the cascade to
        // the last matching breakpoint (md → theme.spacing(3) = 24px).
        expect(getComputedStyle(inner).paddingBottom).toBe('24px');
    });

    test('applies containerSx overrides on top of default container padding', () => {
        const {container} = render(
            <PageScrollArea containerSx={{pt: 12, pb: {xs: 6, md: 8}}}>
                <p>content</p>
            </PageScrollArea>
        );
        const inner = container.querySelector('.MuiContainer-root') as HTMLElement;
        expect(inner).not.toBeNull();
        // Bare pt override (non-responsive): theme.spacing(12) = 96px.
        expect(getComputedStyle(inner).paddingTop).toBe('96px');
        // Responsive pb override replaces the default md: 3 entry → spacing(8) = 64px.
        expect(getComputedStyle(inner).paddingBottom).toBe('64px');
    });

    test('renders empty container when no children given', () => {
        const {container} = render(<PageScrollArea>{null}</PageScrollArea>);
        const inner = container.querySelector('.MuiContainer-root') as HTMLElement;
        expect(inner).not.toBeNull();
        expect(inner.textContent).toBe('');
    });
});