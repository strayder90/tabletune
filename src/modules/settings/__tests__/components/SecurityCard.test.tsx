import React from 'react';
import {describe, expect, test} from 'vitest';
import {act, render, screen, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import SecurityCard from '@modules/settings/components/SecurityCard';

function emotionCss(): string {
    return [...document.querySelectorAll('style[data-emotion]')]
        .map((tag) => tag.textContent ?? '')
        .join('\n');
}

// Emotion style tags accumulate across renders in the same test file, so CSS
// assertions are scoped to the element's own generated class.
function classScopedCss(element: HTMLElement): string {
    const cls = element.className.split(' ').find((name) => name.startsWith('css-')) ?? '';
    const css = emotionCss();
    const chunks: string[] = [];
    let idx = css.indexOf(`.${cls}`);

    while (idx !== -1) {
        chunks.push(css.slice(Math.max(0, idx - 60), Math.min(css.length, idx + 240)));
        idx = css.indexOf(`.${cls}`, idx + 1);
    }

    return chunks.join('\n');
}

function renderCard() {
    return render(
        <ThemeProvider>
            <SecurityCard />
        </ThemeProvider>
    );
}

describe('SecurityCard', () => {
    test('renders the exact security copy', () => {
        renderCard();

        expect(screen.getByText('Your data is secure and encrypted')).toBeInTheDocument();
        expect(screen.getByText('We take your security and privacy seriously.')).toBeInTheDocument();
    });

    test('renders a shield icon inside a muted circular tile', () => {
        renderCard();

        const svg = document.querySelector('.MuiCard-root [aria-hidden="true"] svg');

        expect(svg).toBeInTheDocument();

        const tile = (svg as HTMLElement).parentElement as HTMLElement;

        expect(tile).toHaveStyle({borderRadius: '50%'});
        // happy-dom resolves MUI media queries at its 1024px default, so the
        // mobile-first width declaration is asserted from the generated rules.
        expect(classScopedCss(tile)).toContain('width:40px');
    });

    test('renders the coming-soon chip and a disabled Learn more button', () => {
        renderCard();

        expect(screen.getByText('Coming soon')).toBeInTheDocument();

        const learnMore = screen.getByRole('button', {name: 'Learn more'});

        expect(learnMore).toBeDisabled();
        expect(learnMore).toHaveClass('MuiButton-outlined');
    });

    test('removes the disabled Learn more button from the tab order', () => {
        renderCard();

        const learnMore = screen.getByRole('button', {name: 'Learn more'});

        // Disabled + unsets focus: the informational button is never a tab stop.
        expect(learnMore).toBeDisabled();
        act(() => {
            learnMore.focus();
        });
        expect(learnMore).not.toHaveFocus();
    });

    test('is purely informational — nothing inside navigates or is focusable', () => {
        renderCard();

        const card = document.querySelector('.MuiCard-root') as HTMLElement;

        expect(within(card).queryByRole('link')).not.toBeInTheDocument();
        expect(card.querySelector('a')).toBeNull();
        // The only interactive element is the disabled button, which MUI
        // renders with tabindex="-1" (not in the tab order).
        expect(within(card).getAllByRole('button')).toHaveLength(1);
        expect(within(card).getByRole('button')).toBeDisabled();
        expect(card.querySelector('[tabindex="0"]')).toBeNull();
    });
});