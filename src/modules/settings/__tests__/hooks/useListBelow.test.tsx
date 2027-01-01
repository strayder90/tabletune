import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {useListBelow} from '@modules/settings/hooks/useListBelow';
import {MOBILE_NAV_HEIGHT} from '@utils/layout/constants';
import {ThemeProvider} from '@utils/mui';

const WINDOW_HEIGHT = 800;
const FIELD_HEIGHT = 60;
let fieldTop = 0;
/** How far the page can still move up before its end is on the screen. */
let roomToScroll = 0;

function Field() {
    const {fieldRef, listHeight, open, onOpen, onClose} = useListBelow();

    return (
        <div ref={fieldRef} data-testid='field'>
            <button type='button' onMouseDown={onOpen} onKeyDown={onOpen}>Time zone</button>
            {open && <ul data-height={listHeight}><li><button type='button' onClick={onClose}>Berlin</button></li></ul>}
        </div>
    );
}

const field = () => screen.getByTestId('field');
const listHeight = () => Number(screen.getByRole('list').dataset.height);
const openWithKeyboard = () => fireEvent.keyDown(screen.getByRole('button', {name: 'Time zone'}), {key: 'Enter'});

beforeEach(() => {
    vi.stubGlobal('innerHeight', WINDOW_HEIGHT);
    vi.stubGlobal('visualViewport', null);
    fieldTop = 100;
    roomToScroll = 0;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({bottom: fieldTop + FIELD_HEIGHT} as DOMRect));
    HTMLElement.prototype.scrollIntoView = function scrollIntoView(this: HTMLElement) {
        // Extra space below the field lets the page scroll further.
        const distance = Math.min(fieldTop, roomToScroll + parseFloat(this.style.marginBottom || '0'));

        fieldTop -= distance;
    };
    render(<ThemeProvider><Field /></ThemeProvider>);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('a list that opens below its field', () => {
    test('opens where it is when there is enough room', () => {
        openWithKeyboard();

        expect(listHeight()).toBeGreaterThanOrEqual(240);
        expect(fieldTop).toBe(100);
        expect(field().style.marginBottom).toBe('');
    });

    test('moves a field near the end of the screen up first, so the list is not cut off', () => {
        fieldTop = 700;
        roomToScroll = 600;
        openWithKeyboard();

        expect(fieldTop).toBe(100);
        expect(listHeight()).toBeGreaterThanOrEqual(240);
    });

    test('makes a page longer that is too short to scroll, and takes the extra space away again', () => {
        fieldTop = 700;
        openWithKeyboard();

        expect(field().style.marginBottom).not.toBe('');
        expect(fieldTop).toBeLessThan(700);
        fireEvent.click(screen.getByRole('button', {name: 'Berlin'}));
        expect(field().style.marginBottom).toBe('');
        expect(screen.queryByRole('list')).not.toBeInTheDocument();
    });

    test('ends above the bottom bar on a phone, and at the end of the screen where there is none', () => {
        // Both lists are longer than the shortest comfortable one and shorter than the longest, so only the bar decides.
        fieldTop = 407;
        openWithKeyboard();
        const withoutBar = listHeight();

        fireEvent.click(screen.getByRole('button', {name: 'Berlin'}));
        cleanup();
        vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
            matches: query.includes('max-width'), media: query, onchange: null, addListener: vi.fn(), removeListener: vi.fn(),
            addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: () => false,
        }));
        fieldTop = 407;
        render(<ThemeProvider><Field /></ThemeProvider>);
        openWithKeyboard();
        expect(listHeight()).toBe(withoutBar - MOBILE_NAV_HEIGHT);
    });

    test('opens once the press has ended, so that releasing the mouse picks nothing', () => {
        vi.useFakeTimers();
        fireEvent.mouseDown(screen.getByRole('button', {name: 'Time zone'}));
        expect(screen.queryByRole('list')).not.toBeInTheDocument();

        fireEvent.mouseUp(window);
        act(() => vi.runAllTimers());
        expect(screen.getByRole('list')).toBeInTheDocument();
        vi.useRealTimers();
    });
});

test('an open list gets shorter when the keyboard of the phone comes up, and stops following it once closed', () => {
    const viewport = Object.assign(new EventTarget(), {offsetTop: 0, height: WINDOW_HEIGHT, scale: 1});

    vi.stubGlobal('visualViewport', viewport);
    openWithKeyboard();
    const before = listHeight();

    viewport.height = 420;
    act(() => { viewport.dispatchEvent(new Event('resize')); });
    expect(listHeight()).toBeLessThan(before);

    fireEvent.click(screen.getByRole('button', {name: 'Berlin'}));
    fieldTop = 700;
    act(() => { viewport.dispatchEvent(new Event('resize')); });
    expect(fieldTop).toBe(700);
});

test('a page that is left during the press opens nothing', () => {
    vi.useFakeTimers();
    fireEvent.mouseDown(screen.getByRole('button', {name: 'Time zone'}));
    cleanup();
    fireEvent.mouseUp(window);
    expect(() => vi.runAllTimers()).not.toThrow();
    expect(fieldTop).toBe(100);
    vi.useRealTimers();
});
