import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import SettingsSectionCard from '@modules/settings/components/SettingsSectionCard';

function emotionCss(): string {
    return [...document.querySelectorAll('style[data-emotion]')]
        .map((tag) => tag.textContent ?? '')
        .join('\n');
}

// Emotion style tags accumulate across renders in the same test file, so all
// CSS assertions are scoped to the element's own generated classes.
function classScopedCss(element: HTMLElement): string {
    const css = emotionCss();
    const chunks: string[] = [];

    for (const cls of Array.from(element.classList).filter((name) => name.startsWith('css-'))) {
        let idx = css.indexOf(`.${cls}`);

        while (idx !== -1) {
            chunks.push(css.slice(Math.max(0, idx - 40), Math.min(css.length, idx + 800)));
            idx = css.indexOf(`.${cls}`, idx + 1);
        }
    }

    return chunks.join('\n');
}

function renderSection(): void {
    render(
        <ThemeProvider>
            <SettingsSectionCard title='Password'>
                <p>Change your password here.</p>
            </SettingsSectionCard>
        </ThemeProvider>
    );
}

describe('SettingsSectionCard', () => {
    test('given a title and children, when rendered, then both appear', () => {
        renderSection();

        expect(screen.getByRole('heading', {name: 'Password'})).toBeInTheDocument();
        expect(screen.getByText('Change your password here.')).toBeInTheDocument();
    });

    test('given a title, when rendered, then it is a real h2 section heading', () => {
        renderSection();

        expect(screen.getByRole('heading', {name: 'Password'}).tagName).toBe('H2');
    });

    test('given the section surface, when rendered, then the card is labelled by its heading', () => {
        renderSection();

        // `Card component='section'` + `aria-labelledby` turns the surface into
        // a named landmark: the section's accessible name is the heading text,
        // and the id it points at is the heading's own id.
        const region = screen.getByRole('region', {name: 'Password'});
        const heading = screen.getByRole('heading', {name: 'Password'});

        expect(region.tagName).toBe('SECTION');
        expect(region).toHaveAttribute('aria-labelledby', heading.id);
        expect(heading.id).not.toBe('');
    });

    test('given stacked sections, when rendered, then the card sizes to its content', () => {
        render(
            <ThemeProvider>
                <SettingsSectionCard title='Password'>
                    <span>body</span>
                </SettingsSectionCard>
            </ThemeProvider>
        );

        // The shared grid card surface is `height: 100%`; stacked section cards
        // must override it to `auto` so they do not stretch the column.
        const card = document.querySelector('.MuiCard-root') as HTMLElement;

        expect(classScopedCss(card)).toContain('height:auto');
    });

    test('given the shared section surface, when rendered, then its card tokens are unchanged by account styling', () => {
        renderSection();

        const css = classScopedCss(document.querySelector('.MuiCard-root') as HTMLElement);

        expect(css).toContain('background-color:#1B1F2A');
        expect(css).toContain('border:1px solid');
        expect(css).toContain('border-color:#313949');
        expect(css).toContain('border-radius:20px');
    });
});
