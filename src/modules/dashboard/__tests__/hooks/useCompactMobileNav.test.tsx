import {act, renderHook} from '@testing-library/react';
import {MemoryRouter, useNavigate} from 'react-router-dom';
import {afterEach, describe, expect, test} from 'vitest';

import {useCompactMobileNav} from '@modules/dashboard/hooks/useCompactMobileNav';

/** A part of the page that scrolls. This window has no layout, so its sizes are set by hand. */
function addPanel({height = 2000, className = '', parent = document.body}: {height?: number; className?: string; parent?: Element} = {}) {
    const panel = parent.appendChild(document.createElement('div'));

    panel.className = className;
    Object.defineProperties(panel, {scrollHeight: {value: height}, clientHeight: {value: 500}});

    return panel;
}

function scroll(panel: Element, top: number) {
    act(() => {
        panel.scrollTop = top;
        panel.dispatchEvent(new Event('scroll'));
    });
}

function setup(isMenuOpen = false) {
    return renderHook(({isOpen}) => ({isCompact: useCompactMobileNav(isOpen), navigate: useNavigate()}), {
        initialProps: {isOpen: isMenuOpen}, wrapper: ({children}) => <MemoryRouter>{children}</MemoryRouter>,
    });
}

afterEach(() => { document.body.innerHTML = ''; });

describe('the bottom bar on a phone', () => {
    test('makes room on the way down and comes back on the way up', () => {
        const {result} = setup();
        const panel = addPanel();

        scroll(panel, 0);
        scroll(panel, 200);
        expect(result.current.isCompact).toBe(true);
        scroll(panel, 400);
        expect(result.current.isCompact).toBe(true);
        scroll(panel, 300);
        expect(result.current.isCompact).toBe(false);
    });

    test('does not flicker under an unsteady finger', () => {
        const {result} = setup();
        const panel = addPanel();

        scroll(panel, 0);
        scroll(panel, 15);
        expect(result.current.isCompact).toBe(false);
        scroll(panel, 100);
        scroll(panel, 90);
        expect(result.current.isCompact).toBe(true);
    });

    test('is always there at the top, also when an iPhone bounces beyond it', () => {
        const {result} = setup();
        const panel = addPanel();

        scroll(panel, 0);
        scroll(panel, 200);
        scroll(panel, -40);
        expect(result.current.isCompact).toBe(false);
    });

    test.each([
        ['a list that only scrolls sideways', {height: 500}],
        ['a dialog', {className: 'MuiModal-root'}],
    ])('ignores %s', (_, options) => {
        const {result} = setup();
        const panel = addPanel(options);

        scroll(panel, 0);
        scroll(panel, 300);
        expect(result.current.isCompact).toBe(false);
    });

    test('comes back on the next page and while the menu is open', () => {
        const {result, rerender} = setup();
        const panel = addPanel();

        scroll(panel, 0);
        scroll(panel, 200);
        act(() => { void result.current.navigate('/operations/events'); });
        expect(result.current.isCompact).toBe(false);

        scroll(panel, 200);
        scroll(panel, 400);
        expect(result.current.isCompact).toBe(true);
        rerender({isOpen: true});
        expect(result.current.isCompact).toBe(false);
        scroll(panel, 600);
        expect(result.current.isCompact).toBe(false);
    });

    test('follows the document itself when the whole page scrolls', () => {
        const {result} = setup();
        const page = document.documentElement;

        Object.defineProperties(page, {scrollHeight: {value: 2000, configurable: true}, clientHeight: {value: 500, configurable: true}});
        Object.defineProperty(document, 'scrollingElement', {value: page, configurable: true});

        for (const top of [0, 200]) {
            act(() => {
                page.scrollTop = top;
                document.dispatchEvent(new Event('scroll'));
            });
        }
        expect(result.current.isCompact).toBe(true);
        page.scrollTop = 0;
    });
});
