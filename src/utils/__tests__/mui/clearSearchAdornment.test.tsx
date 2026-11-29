import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';

import {ThemeProvider, theme as appTheme} from '@utils/mui';
import {renderClearSearchAdornment} from '@utils/mui/clearSearchAdornment';

/** Only the Emotion rules generated for this element (plus their media-query prefix). */
function classCss(element: Element | null): string {
    if (!element) {
        return '';
    }

    const css = [...document.querySelectorAll('style[data-emotion]')]
        .map((tag) => tag.textContent ?? '')
        .join('\n');
    const chunks: string[] = [];

    for (const cls of Array.from(element.classList).filter((name) => name.startsWith('css-'))) {
        const escaped = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        let idx = css.indexOf(`.${escaped}{`);

        while (idx !== -1) {
            const body = css.slice(idx, css.indexOf('}', idx) + 1);
            const prefix = css.slice(Math.max(0, idx - 200), idx);
            const mediaIdx = prefix.lastIndexOf('@media');
            const media = mediaIdx !== -1 && !prefix.slice(mediaIdx).includes('}') ? prefix.slice(mediaIdx) : '';

            chunks.push(`${media}${body}`);
            idx = css.indexOf(`.${escaped}{`, idx + 1);
        }
    }

    return chunks.join('\n');
}

function renderAdornment(value: string, onChange: (nextValue: string) => void) {
    return render(
        <ThemeProvider>
            <span data-testid='adornment-host'>
                {renderClearSearchAdornment(value, onChange, appTheme)}
            </span>
        </ThemeProvider>,
    );
}

describe('renderClearSearchAdornment', () => {
    test('given an empty value, when rendered, then no button exists', () => {
        renderAdornment('', vi.fn());

        expect(screen.queryByRole('button', {name: 'Clear search'})).not.toBeInTheDocument();
    });

    test('given a non-empty value, when rendered, then one native labelled button exists in an end adornment', () => {
        renderAdornment('Maria', vi.fn());

        const button = screen.getByRole('button', {name: 'Clear search', hidden: true});

        expect(button.tagName).toBe('BUTTON');
        expect(button).toHaveAttribute('aria-label', 'Clear search');
        expect(button.closest('.MuiInputAdornment-positionEnd')).not.toBeNull();
        expect(button.querySelector('svg')).not.toBeNull();
        expect(classCss(button.querySelector('svg'))).toContain('font-size:16px');
    });

    test('given a non-empty value, when the button is clicked, then onChange receives an empty string once', () => {
        const onChange = vi.fn();
        renderAdornment('Maria', onChange);

        fireEvent.click(screen.getByRole('button', {name: 'Clear search', hidden: true}));

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');
    });

    test('given whitespace-only text, when rendered and clicked, then the button is present and clears to an empty string', () => {
        const onChange = vi.fn();
        renderAdornment('   ', onChange);

        fireEvent.click(screen.getByRole('button', {name: 'Clear search', hidden: true}));

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');
    });

    test('given a non-empty value, then the button uses muted colour and responsive 44/24px targets', () => {
        renderAdornment('Maria', vi.fn());

        const button = screen.getByRole('button', {name: 'Clear search', hidden: true});
        const css = classCss(button);

        expect(css).toContain(`color:${appTheme.palette.textMuted}`);
        expect(css).toContain('padding:4px');
        expect(css).toContain('min-width:44px');
        expect(css).toContain('min-height:44px');
        expect(css).toContain('@media (min-width:600px)');
        expect(css).toContain('min-width:24px');
        expect(css).toContain('min-height:24px');
    });
});
