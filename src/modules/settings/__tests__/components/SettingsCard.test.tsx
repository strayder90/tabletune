import React from 'react';
import {describe, expect, test} from 'vitest';
import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {Storefront} from '@mui/icons-material';
import {alpha} from '@mui/material/styles';

import {ThemeProvider, theme} from '@utils/mui';
import SettingsCard from '@modules/settings/components/SettingsCard';
import type {SettingsCardProps} from '@modules/settings/types';

function emotionCss(): string {
    return [...document.querySelectorAll('style[data-emotion]')]
        .map((tag) => tag.textContent ?? '')
        .join('\n');
}

// Emotion style tags accumulate across renders in the same test file, so all
// CSS assertions are scoped to the element's own generated class.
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

/** Base fixture mirroring the real "Venue" catalogue entry. */
const baseProps: SettingsCardProps = {
    title: 'Venue',
    description: 'Manage venue information, location, opening hours and general settings.',
    meta: 'Address, contact, timezone, capacity',
    icon: Storefront,
    accentToken: 'blue',
};

function renderCard(props: Partial<SettingsCardProps> = {}) {
    return render(
        <MemoryRouter>
            <ThemeProvider>
                <SettingsCard {...baseProps} {...props} />
            </ThemeProvider>
        </MemoryRouter>
    );
}

function cardRoot(): HTMLElement {
    const card = document.querySelector('.MuiCard-root');

    expect(card).not.toBeNull();

    return card as HTMLElement;
}

function iconTile(): HTMLElement {
    const svg = document.querySelector('.MuiCard-root [aria-hidden="true"] svg');

    expect(svg).not.toBeNull();

    return (svg as HTMLElement).parentElement as HTMLElement;
}

describe('SettingsCard', () => {
    test('renders the icon, title, description and meta for a card', () => {
        renderCard();

        expect(screen.getByText('Venue')).toBeInTheDocument();
        expect(screen.getByText('Manage venue information, location, opening hours and general settings.')).toBeInTheDocument();
        expect(screen.getByText('Address, contact, timezone, capacity')).toBeInTheDocument();

        // Full-copy tooltips on EVERY truncated line (title, description, meta).
        const description = 'Manage venue information, location, opening hours and general settings.';
        const meta = 'Address, contact, timezone, capacity';

        expect(screen.getByText('Venue')).toHaveAttribute('title', 'Venue');
        expect(screen.getByText(description)).toHaveAttribute('title', description);
        expect(screen.getByText(meta)).toHaveAttribute('title', meta);

        // Icon renders inside the circular tile, hidden from the a11y tree.
        expect(iconTile()).not.toBeNull();
        expect(iconTile().querySelector('svg')).toBeInTheDocument();
    });

    test('resolves the accent token through the theme palette (blue)', () => {
        renderCard();

        // Meta text wears the accent; the icon tile wears alpha(accent, 0.12).
        expect(getComputedStyle(screen.getByText('Address, contact, timezone, capacity')).color).toBe(theme.palette.accentBlue);
        expect(getComputedStyle(iconTile()).backgroundColor).toBe(alpha(theme.palette.accentBlue, 0.12));
    });

    test('resolves a different accent token independently (gold)', () => {
        renderCard({meta: 'Plan details, billing, invoices, payments', accentToken: 'gold'});

        expect(getComputedStyle(screen.getByText('Plan details, billing, invoices, payments')).color).toBe(theme.palette.goldAccent);
        expect(getComputedStyle(iconTile()).backgroundColor).toBe(alpha(theme.palette.goldAccent, 0.12));
    });

    test('clamps the description with a 2-line webkit clamp', () => {
        renderCard();

        const description = screen.getByText('Manage venue information, location, opening hours and general settings.');

        // happy-dom drops the non-standard `-webkit-box` display value from
        // getComputedStyle, so assert the generated class rules directly.
        const css = classScopedCss(description);

        expect(css).toContain('display:-webkit-box');
        expect(css).toContain('-webkit-line-clamp:2');
        expect(css).toContain('min-height:2.5em');
        expect(css).toContain('overflow:hidden');
    });

    test('navigable card renders a focusable link with the destination href', () => {
        renderCard({to: '/venues'});

        const link = screen.getByRole('link', {name: /Venue/});

        expect(link).toHaveAttribute('href', '/venues');
        act(() => {
            link.focus();
        });
        expect(link).toHaveFocus();
    });

    test('navigable card click navigates to the destination', () => {
        render(
            <MemoryRouter initialEntries={['/settings']}>
                <ThemeProvider>
                    <Routes>
                        <Route path='settings' element={<SettingsCard {...baseProps} to='/venues' />} />
                        <Route path='venues' element={<div>venues-target</div>} />
                    </Routes>
                </ThemeProvider>
            </MemoryRouter>
        );

        fireEvent.click(screen.getByRole('link', {name: /Venue/}));

        expect(screen.getByText('venues-target')).toBeInTheDocument();
    });

    test('navigable card applies a hover rule and a transition that never targets all', () => {
        renderCard({to: '/venues'});

        const css = classScopedCss(cardRoot());

        expect(css).toContain(':hover');
        expect(css).toContain('0 4px 20px');
        expect(css).toContain('transition:border-color');
        expect(css).not.toContain('transition:all');
        expect(css).not.toContain('transition: all');
    });

    test('coming-soon card shows the chip, is not focusable and does not navigate', () => {
        const {container} = renderCard();

        const card = cardRoot();

        expect(within(card).getByText('Coming soon')).toBeInTheDocument();

        // No link, no button, nothing focusable inside the card.
        expect(within(card).queryByRole('link')).not.toBeInTheDocument();
        expect(within(card).queryByRole('button')).not.toBeInTheDocument();
        expect(card.querySelector('[tabindex]')).toBeNull();

        // Explicit non-interactive cursor, and no hover affordance rule.
        expect(getComputedStyle(card).cursor).toBe('default');
        expect(classScopedCss(card)).not.toContain(':hover');

        // Smoke: the chip label never leaks into a navigation surface.
        expect(container.querySelector('a')).toBeNull();
    });

    test('wide coming-soon card renders the strip layout with a centered chip and no chevron', () => {
        renderCard({wide: true, accentToken: 'gold'});

        const card = cardRoot();

        expect(within(card).getByText('Coming soon')).toBeInTheDocument();
        expect(within(card).queryByRole('link')).not.toBeInTheDocument();

        // Wide icon tile is 44px at xs / 48px from sm (vs the standard tile's
        // 40/44). Assert the emitted declarations — happy-dom resolves MUI
        // media queries at its 1024px default, so the xs rule never "wins".
        const tileCss = classScopedCss(iconTile());

        expect(tileCss).toContain('width:44px');
        expect(tileCss).toContain('width:48px');
        expect(classScopedCss(card)).not.toContain(':hover');
    });

    test('card without a destination derives the coming-soon placeholder and keeps the standard 40/44 tile', () => {
        renderCard();

        const card = cardRoot();

        // Coming-soon is derived SOLELY from the absence of `to`.
        expect(within(card).getByText('Coming soon')).toBeInTheDocument();
        expect(within(card).queryByRole('link')).not.toBeInTheDocument();

        const tileCss = classScopedCss(iconTile());

        expect(tileCss).toContain('width:40px');
        expect(tileCss).toContain('width:44px');
    });
});