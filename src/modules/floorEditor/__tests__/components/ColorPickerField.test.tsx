import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {ColorPickerField} from '@modules/floorEditor/components/ColorPickerField';

describe('color picker field', () => {
    const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

    afterEach(() => {
        if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard);
        else Reflect.deleteProperty(navigator, 'clipboard');
    });

    it('commits valid HEX on blur and leaves invalid values uncommitted', () => {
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

    it('copies and pastes HEX and only applies popup changes on confirmation', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        const readText = vi.fn().mockResolvedValue('#123456');
        const change = vi.fn();

        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText, readText}});
        render(<ColorPickerField label='Zone color' value='#6366f1' onChange={change}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Copy Zone color HEX'}));
        await waitFor(() => expect(writeText).toHaveBeenCalledWith('#6366f1'));
        expect(screen.getByRole('status')).toHaveTextContent('Color copied.');
        fireEvent.click(screen.getByRole('button', {name: 'Choose zone color'}));
        fireEvent.click(screen.getByRole('button', {name: 'Paste Zone color HEX'}));
        await waitFor(() => expect(readText).toHaveBeenCalled());
        expect(change).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', {name: 'Apply'}));
        expect(change).toHaveBeenCalledWith('#123456');
    });

    it('selects presets and copies the corresponding RGB values', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        const change = vi.fn();

        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText}});
        render(<ColorPickerField label='Zone color' value='#6366f1' onChange={change}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Choose zone color'}));
        fireEvent.click(screen.getByRole('button', {name: 'Preset colors #50ce75'}));
        expect(screen.getByLabelText('R')).toHaveValue('80');
        fireEvent.click(screen.getByRole('button', {name: 'Copy RGB'}));
        await waitFor(() => expect(writeText).toHaveBeenCalledWith('80, 206, 117'));
        expect(screen.getByRole('status')).toHaveTextContent('RGB copied.');
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
        expect(change).not.toHaveBeenCalled();
    });

    it('hides the picker while sampling the screen and restores it after selection or cancellation', async () => {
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
});
