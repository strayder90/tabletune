import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, test, vi} from 'vitest';

import {ColorPickerField} from '@/components/ColorPickerField';

describe('color picker field', () => {
    const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

    afterEach(() => {
        if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard);
        else Reflect.deleteProperty(navigator, 'clipboard');
    });

    test('moves above or below the swatch as the visible phone viewport changes', () => {
        const viewport = Object.assign(new EventTarget(), {offsetTop: 0, height: 800});

        vi.stubGlobal('visualViewport', viewport);
        vi.stubGlobal('innerWidth', 390);
        vi.stubGlobal('innerHeight', 800);
        try {
            render(<ColorPickerField label='Font color' value='#ffcc22' onChange={vi.fn()}/>);
            const button = screen.getByRole('button', {name: 'Choose font color'});

            vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 250, 36, 36));
            fireEvent.click(button);
            const panel = screen.getByRole('dialog', {name: 'Font color'});

            expect(getComputedStyle(panel).maxHeight).toBe('414px');
            viewport.height = 430;
            act(() => {viewport.dispatchEvent(new Event('resize'));});
            expect(getComputedStyle(panel).maxHeight).toBe('226px');
            viewport.offsetTop = 90;
            act(() => {viewport.dispatchEvent(new Event('scroll'));});
            expect(getComputedStyle(panel).maxHeight).toBe('210px');
            vi.stubGlobal('innerWidth', 844);
            act(() => {window.dispatchEvent(new Event('resize'));});
            expect(getComputedStyle(panel).maxHeight).toBe('398px');
            expect(panel.style.left).toBe('144px');
            expect(panel.style.top).toBe('305px');
            fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
            expect(screen.getByLabelText('Font color HEX')).toHaveValue('#ffcc22');
        } finally {
            vi.unstubAllGlobals();
        }
    });

    test('commits valid HEX on blur and leaves invalid values uncommitted', () => {
        const change = vi.fn();

        render(<ColorPickerField label='Zone color' value='#6366f1' onChange={change}/>);
        const input = screen.getByLabelText('Zone color HEX');

        fireEvent.change(input, {target: {value: '#abc'}});
        fireEvent.blur(input);
        expect(change).toHaveBeenCalledWith('#aabbcc');
        change.mockClear();
        fireEvent.change(input, {target: {value: '#xyz'}});
        fireEvent.blur(input);
        expect(change).not.toHaveBeenCalled();
        expect(screen.getByText('Enter a valid HEX color.')).toBeInTheDocument();
    });

    test('copies and pastes HEX and only applies popup changes on confirmation', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        const readText = vi.fn().mockResolvedValue('#123456');
        const change = vi.fn();

        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText, readText}});
        render(<ColorPickerField label='Zone color' value='#6366f1' onChange={change}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Copy Zone color HEX'}));
        await waitFor(() => expect(writeText).toHaveBeenCalledWith('#6366f1'));
        expect(await screen.findByRole('status')).toHaveTextContent('Color copied.');
        fireEvent.click(screen.getByRole('button', {name: 'Choose zone color'}));
        fireEvent.click(screen.getByRole('button', {name: 'Paste Zone color HEX'}));
        await waitFor(() => expect(readText).toHaveBeenCalled());
        expect(change).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', {name: 'Apply'}));
        expect(change).toHaveBeenCalledWith('#123456');
    });

    test('selects presets and copies the corresponding RGB values', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        const change = vi.fn();

        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText}});
        render(<ColorPickerField label='Zone color' value='#6366f1' onChange={change}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Choose zone color'}));
        fireEvent.click(screen.getByRole('button', {name: 'Preset colors #50ce75'}));
        expect(screen.getByLabelText('R')).toHaveValue('80');
        fireEvent.click(screen.getByRole('button', {name: 'Copy RGB'}));
        await waitFor(() => expect(writeText).toHaveBeenCalledWith('80, 206, 117'));
        expect(await screen.findByRole('status')).toHaveTextContent('RGB copied.');
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
        expect(change).not.toHaveBeenCalled();
    });

    test('hides the picker while sampling the screen and restores it after selection or cancellation', async () => {
        const original = Object.getOwnPropertyDescriptor(window, 'EyeDropper');
        let resolve!: (value: {sRGBHex: string}) => void;
        let reject!: () => void;
        const open = vi.fn(() => new Promise<{sRGBHex: string}>((res, rej) => {resolve = res; reject = rej;}));

        Object.defineProperty(window, 'EyeDropper', {configurable: true, value: class {open = open;}});
        try {
            const change = vi.fn();

            render(<ColorPickerField label='Zone color' value='#6366f1' onChange={change}/>);
            fireEvent.click(screen.getByRole('button', {name: 'Choose zone color'}));
            const paper = screen.getByRole('button', {name: 'Apply'}).closest('.MuiPopover-paper') as HTMLElement;

            fireEvent.click(screen.getByRole('button', {name: 'Pick color from screen'}));
            expect(open).toHaveBeenCalledOnce();
            expect(getComputedStyle(paper).visibility).toBe('hidden');
            await act(async () => {resolve({sRGBHex: '#123456'});});
            expect(getComputedStyle(paper).visibility).toBe('visible');
            fireEvent.click(screen.getByRole('button', {name: 'Pick color from screen'}));
            await act(async () => {reject();});
            expect(getComputedStyle(paper).visibility).toBe('visible');
            fireEvent.click(screen.getByRole('button', {name: 'Apply'}));
            expect(change).toHaveBeenCalledWith('#123456');
        } finally {
            if (original) Object.defineProperty(window, 'EyeDropper', original);
            else Reflect.deleteProperty(window, 'EyeDropper');
        }
    });

    describe('inside the picker', () => {
        const recentKey = 'tabletune.floor-editor.recent-colors';
        const hex = () => screen.getByLabelText('HEX');
        const plane = () => screen.getByRole('slider', {name: 'Saturation and brightness'});

        function open() {
            const change = vi.fn();

            render(<ColorPickerField label='Zone color' value='#ff0000' onChange={change}/>);
            fireEvent.click(screen.getByRole('button', {name: 'Choose zone color'}));

            return change;
        }

        afterEach(() => localStorage.clear());

        test('mixes a color from red, green and blue, and refuses a channel above 255', () => {
            const change = open();
            const green = screen.getByLabelText('G');

            fireEvent.change(green, {target: {value: '128'}});
            expect(hex()).toHaveValue('#ff8000');
            fireEvent.change(green, {target: {value: '300'}});
            fireEvent.change(green, {target: {value: 'x'}});
            expect(green).toHaveValue('128');
            fireEvent.change(green, {target: {value: ''}});
            expect(hex()).toHaveValue('#ff8000');
            fireEvent.blur(green);
            expect(green).toHaveValue('128');
            fireEvent.click(screen.getByRole('button', {name: 'Apply'}));
            expect(change).toHaveBeenCalledExactlyOnceWith('#ff8000');
        });

        test('adjusts saturation and brightness with the arrow keys, in larger steps with Shift', () => {
            open();
            fireEvent.keyDown(plane(), {key: 'ArrowLeft', shiftKey: true});
            expect(plane()).toHaveAttribute('aria-valuetext', 'Saturation 90%, brightness 100%');
            fireEvent.keyDown(plane(), {key: 'ArrowDown'});
            fireEvent.keyDown(plane(), {key: 'ArrowRight'});
            expect(plane()).toHaveAttribute('aria-valuetext', 'Saturation 91%, brightness 99%');
            fireEvent.keyDown(plane(), {key: 'ArrowUp', shiftKey: true});
            fireEvent.keyDown(plane(), {key: 'Enter'});
            expect(plane()).toHaveAttribute('aria-valuetext', 'Saturation 91%, brightness 100%');
        });

        test('picks the color under the pointer while it is held down, also past the edge', () => {
            open();
            const held = new Set<number>();

            Object.assign(plane(), {setPointerCapture: (id: number) => held.add(id), hasPointerCapture: (id: number) => held.has(id)});
            vi.spyOn(plane(), 'getBoundingClientRect').mockReturnValue({left: 0, top: 0, width: 200, height: 100} as DOMRect);
            fireEvent.pointerMove(plane(), {pointerId: 1, clientX: 100, clientY: 50});
            expect(hex()).toHaveValue('#ff0000');
            fireEvent.pointerDown(plane(), {pointerId: 1, clientX: 100, clientY: 50});
            expect(plane()).toHaveAttribute('aria-valuetext', 'Saturation 50%, brightness 50%');
            fireEvent.pointerMove(plane(), {pointerId: 1, clientX: 900, clientY: -20});
            expect(hex()).toHaveValue('#ff0000');
        });

        test('cannot apply or copy an unfinished HEX value', () => {
            const change = open();

            fireEvent.change(hex(), {target: {value: '#00f'}});
            expect(screen.getByLabelText('B')).toHaveValue('255');
            fireEvent.change(hex(), {target: {value: '#00'}});
            expect(screen.getByRole('button', {name: 'Apply'})).toBeDisabled();
            fireEvent.click(screen.getByRole('button', {name: 'Copy Zone color HEX'}));
            expect(screen.getByRole('status')).toHaveTextContent('Enter a valid HEX color first.');
            expect(change).not.toHaveBeenCalled();
        });

        test('keeps the color when it is closed without Apply, and refuses an unfinished one', () => {
            const change = open();

            fireEvent.change(hex(), {target: {value: '#12'}});
            expect(screen.getByRole('button', {name: 'Apply'})).toBeDisabled();
            fireEvent.change(hex(), {target: {value: '#123456'}});
            fireEvent.keyDown(screen.getByRole('button', {name: 'Apply'}), {key: 'Escape'});
            expect(change).not.toHaveBeenCalled();
        });

        test('applying the color it already has changes nothing and is not remembered', () => {
            const change = open();

            fireEvent.click(screen.getByRole('button', {name: 'Apply'}));
            expect(change).not.toHaveBeenCalled();
            expect(localStorage.getItem(recentKey)).toBeNull();
        });

        test('another hue keeps how strong and bright the color is', () => {
            const change = open();

            fireEvent.change(screen.getByRole('slider', {name: 'Hue'}), {target: {value: 120}});
            fireEvent.click(screen.getByRole('button', {name: 'Apply'}));
            expect(change).toHaveBeenCalledWith('#00ff00');
        });

        test('offers the colors used before and leaves out damaged ones', () => {
            localStorage.setItem(recentKey, JSON.stringify(['#123456', 'nonsense', 7]));
            const change = open();

            expect(screen.getAllByRole('button', {name: /Recent colors/})).toHaveLength(1);
            fireEvent.click(screen.getByRole('button', {name: 'Recent colors #123456'}));
            fireEvent.click(screen.getByRole('button', {name: 'Apply'}));
            expect(change).toHaveBeenCalledExactlyOnceWith('#123456');
        });

        test('still opens when the list of recent colors cannot be read', () => {
            localStorage.setItem(recentKey, 'broken');
            open();
            expect(hex()).toHaveValue('#ff0000');
            expect(screen.queryByText('Recent colors')).not.toBeInTheDocument();
        });
    });

    test('says what to do instead when the clipboard is blocked or holds no color', async () => {
        const writeText = vi.fn().mockRejectedValue(new Error('denied'));
        const readText = vi.fn().mockResolvedValueOnce('hello').mockRejectedValueOnce(new Error('denied')).mockResolvedValueOnce('#0f0');
        const change = vi.fn();

        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText, readText}});
        render(<ColorPickerField label='Zone color' value='#6366f1' onChange={change}/>);
        const paste = screen.getByRole('button', {name: 'Paste Zone color HEX'});

        fireEvent.click(screen.getByRole('button', {name: 'Copy Zone color HEX'}));
        expect(await screen.findByText('Clipboard unavailable. Select the HEX value to copy it.')).toBeInTheDocument();
        fireEvent.click(paste);
        expect(await screen.findByText('Clipboard must contain a HEX color.')).toBeInTheDocument();
        fireEvent.click(paste);
        expect(await screen.findByText('Clipboard unavailable. Paste into the HEX field instead.')).toBeInTheDocument();
        expect(change).not.toHaveBeenCalled();
        fireEvent.click(paste);
        await waitFor(() => expect(change).toHaveBeenCalledExactlyOnceWith('#00ff00'));
    });

    test('Enter in the field applies what was typed', () => {
        const change = vi.fn();

        render(<ColorPickerField label='Zone color' value='#6366f1' onChange={change}/>);
        const input = screen.getByLabelText('Zone color HEX');

        act(() => input.focus());
        fireEvent.change(input, {target: {value: '#abcdef'}});
        fireEvent.keyDown(input, {key: 'a'});
        expect(change).not.toHaveBeenCalled();
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(change).toHaveBeenCalledWith('#abcdef');
    });

    test.each([
        ['right of the swatch when there is room', 100, 1200, 'right'],
        ['left of it at the edge of the screen', 900, 1000, 'left'],
    ])('opens %s on a computer', (_name, left, innerWidth, side) => {
        vi.stubGlobal('innerWidth', innerWidth);
        vi.stubGlobal('innerHeight', 900);
        vi.stubGlobal('visualViewport', undefined);

        try {
            render(<ColorPickerField label='Font color' value='#ffcc22' onChange={vi.fn()}/>);
            const button = screen.getByRole('button', {name: 'Choose font color'});

            vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(left, 250, 36, 36));
            fireEvent.click(button);
            const panel = screen.getByRole('dialog', {name: 'Font color'});

            expect(getComputedStyle(panel).maxHeight).toBe('868px');
            expect(parseFloat(panel.style.left) > left ? 'right' : 'left').toBe(side);
        } finally {
            vi.unstubAllGlobals();
        }
    });

    test.each([
        ['in the middle of a computer screen', 1200, 900, {left: '430px', top: '450px'}, '868px'],
        ['above the keyboard of a phone', 390, 500, {left: '25px', top: '250px'}, '468px'],
    ])('a form opens it %s, wherever the swatch is', (_name, innerWidth, visible, place, maxHeight) => {
        vi.stubGlobal('innerWidth', innerWidth);
        vi.stubGlobal('innerHeight', 900);
        vi.stubGlobal('visualViewport', Object.assign(new EventTarget(), {offsetTop: 0, height: visible}));
        const size = [vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(340), vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(0)];

        try {
            render(<ColorPickerField label='Floor color' value='#ffcc22' onChange={vi.fn()} centered/>);
            const button = screen.getByRole('button', {name: 'Choose floor color'});

            vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(innerWidth - 50, 20, 36, 36));
            fireEvent.click(button);
            const panel = screen.getByRole('dialog', {name: 'Floor color'});

            expect(panel).toHaveStyle(place);
            expect(getComputedStyle(panel).maxHeight).toBe(maxHeight);
        } finally {
            size.forEach((spy) => spy.mockRestore());
            vi.unstubAllGlobals();
        }
    });

    test('opens beside the dialog that holds the swatch, not on top of it', () => {
        vi.stubGlobal('innerWidth', 1400);
        vi.stubGlobal('innerHeight', 900);
        vi.stubGlobal('visualViewport', undefined);

        try {
            render(<div role='dialog' aria-label='Zone'><ColorPickerField label='Font color' value='#ffcc22' onChange={vi.fn()}/></div>);
            const button = screen.getByRole('button', {name: 'Choose font color'});

            vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 250, 36, 36));
            vi.spyOn(screen.getByRole('dialog', {name: 'Zone'}), 'getBoundingClientRect').mockReturnValue(new DOMRect(50, 100, 600, 500));
            fireEvent.click(button);
            expect(screen.getByRole('dialog', {name: 'Font color'})).toHaveStyle({left: '658px'});
        } finally {
            vi.unstubAllGlobals();
        }
    });

    test('opens with black while the stored color is not one, and says so when RGB cannot be copied', async () => {
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: vi.fn().mockRejectedValue(new Error('denied'))}});
        localStorage.setItem('tabletune.floor-editor.recent-colors', '{}');
        render(<ColorPickerField label='Zone color' value='' onChange={vi.fn()}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Choose zone color'}));
        expect(screen.getByLabelText('HEX')).toHaveValue('#000000');
        expect(screen.queryByText('Recent colors')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Copy RGB'}));
        expect(await screen.findByText('Clipboard unavailable.')).toBeInTheDocument();
    });
});
