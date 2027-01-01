import {useState} from 'react';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';
import {afterEach, describe, expect, test, vi} from 'vitest';

import FormTimePicker from '@modules/app/components/FormTimePicker';

describe('FormTimePicker', () => {
    afterEach(() => vi.restoreAllMocks());

    test('still accepts exact minutes entered through the field', () => {
        const change = vi.fn();
        function PickerHarness() {
            const [value, setValue] = useState('12:00');

            return <FormTimePicker label='Starts' value={value} onChange={(next) => { setValue(next); change(next); }} closeOnAccept options={{disabled: false, error: false}} />;
        }
        render(<LocalizationProvider dateAdapter={AdapterDayjs}><PickerHarness /></LocalizationProvider>);
        const minutes = screen.getByRole('spinbutton', {name: /minutes/i});

        fireEvent.focus(minutes);
        fireEvent.paste(minutes, {clipboardData: {getData: () => '12:47'}});
        expect(change).toHaveBeenCalledWith('12:47');
    });

    test('closes after either desktop selection and preserves exact minutes when changing hours', async () => {
        const matchMedia = window.matchMedia.bind(window);
        vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({...matchMedia(query), matches: query.includes('pointer: fine') || matchMedia(query).matches}));
        const change = vi.fn();
        function PickerHarness() {
            const [value, setValue] = useState('12:47');

            return <FormTimePicker label='Starts' value={value} onChange={(next) => { setValue(next); change(next); }} closeOnAccept options={{disabled: false, error: false}} />;
        }
        render(<LocalizationProvider dateAdapter={AdapterDayjs}><PickerHarness /></LocalizationProvider>);
        fireEvent.click(screen.getByRole('button', {name: /choose time/i}));
        const hour = await screen.findByRole('option', {name: /^13 hours$/i});
        // Next to the times nothing is chosen, so it stays open.
        fireEvent.click(hour.closest('[role="listbox"]')!);
        expect(screen.getByRole('option', {name: /^13 hours$/i})).toBeInTheDocument();
        fireEvent.pointerDown(hour);
        fireEvent.pointerUp(hour);
        fireEvent.click(hour);
        expect(change).toHaveBeenCalledWith('13:47');
        await waitFor(() => expect(screen.queryByRole('option', {name: /^13 hours$/i})).not.toBeInTheDocument());
        fireEvent.click(screen.getByRole('button', {name: /choose time/i}));
        const minute = await screen.findByRole('option', {name: /^30 minutes$/i});
        fireEvent.pointerDown(minute);
        fireEvent.pointerUp(minute);
        fireEvent.click(minute);
        expect(change).toHaveBeenCalledWith('13:30');
        await waitFor(() => expect(screen.queryByRole('option', {name: /^30 minutes$/i})).not.toBeInTheDocument());
        fireEvent.click(screen.getByRole('button', {name: /choose time/i}));
        const sameTime = await screen.findByRole('option', {name: /^30 minutes$/i});

        fireEvent.click(sameTime);
        await waitFor(() => expect(screen.queryByRole('option', {name: /^30 minutes$/i})).not.toBeInTheDocument());
    });

    test('offers an hour as long as one of its minutes can be picked', async () => {
        const matchMedia = window.matchMedia.bind(window);
        vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({...matchMedia(query), matches: query.includes('pointer: fine') || matchMedia(query).matches}));
        render(<LocalizationProvider dateAdapter={AdapterDayjs}>
            <FormTimePicker label='Ends' value='22:44' onChange={vi.fn()} isUnavailable={(time) => time > '22:50'} options={{disabled: false, error: false}} />
        </LocalizationProvider>);
        fireEvent.click(screen.getByRole('button', {name: /choose time/i}));
        expect(await screen.findByRole('option', {name: '22 hours'})).not.toHaveAttribute('aria-disabled', 'true');
        expect(screen.getByRole('option', {name: '23 hours'})).toHaveAttribute('aria-disabled', 'true');
        expect(screen.getByRole('option', {name: '50 minutes'})).not.toHaveAttribute('aria-disabled', 'true');
        expect(screen.getByRole('option', {name: '55 minutes'})).toHaveAttribute('aria-disabled', 'true');
    });

    test('keeps the mobile clock open after hours and closes after minutes are selected', async () => {
        const change = vi.fn();
        function PickerHarness() {
            const [value, setValue] = useState('12:00');

            return <FormTimePicker label='Ends' value={value} onChange={(next) => { setValue(next); change(next); }} closeOnAccept options={{disabled: false, error: false}} />;
        }
        render(<LocalizationProvider dateAdapter={AdapterDayjs}><PickerHarness /></LocalizationProvider>);
        fireEvent.click(screen.getByRole('button', {name: /choose time/i}));
        const clock = await screen.findByRole('listbox');
        const mask = clock.parentElement?.querySelector('.MuiClock-squareMask');

        expect(mask).toBeTruthy();
        if (!mask) return;
        vi.spyOn(mask, 'getBoundingClientRect').mockReturnValue({left: 0, top: 0, right: 220, bottom: 220, width: 220, height: 220, x: 0, y: 0, toJSON: () => ({})});
        const select = (clientX: number, clientY: number) => {
            // happy-dom does not provide PointerEvent coordinates consistently.
            const pointerEvent = (type: string) => Object.assign(new MouseEvent(type, {bubbles: true, clientX, clientY, button: 0}), {pointerId: 1, isPrimary: true});

            fireEvent(mask, pointerEvent('pointerdown'));
            fireEvent(document, pointerEvent('pointerup'));
        };

        select(147, 46); // 13 on the inner hour ring
        expect(change).toHaveBeenCalledWith('13:00');
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        select(110, 220); // 30 minutes
        expect(change).toHaveBeenCalledWith('13:30');
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    test('closes after accepting a restaurant time selection', async () => {
        const change = vi.fn();
        function PickerHarness() {
            const [value, setValue] = useState('12:00');

            return <FormTimePicker label='Starts' value={value} onChange={(next) => { setValue(next); change(next); }} closeOnAccept options={{disabled: false, error: false}} />;
        }
        render(<LocalizationProvider dateAdapter={AdapterDayjs}>
            <PickerHarness />
        </LocalizationProvider>);
        fireEvent.click(screen.getByRole('button', {name: /choose time/i}));
        const clock = await screen.findByRole('listbox');
        fireEvent.keyDown(clock, {key: 'ArrowUp'});
        fireEvent.keyDown(clock, {key: 'Enter'});
        const minutes = await screen.findByRole('listbox');
        fireEvent.keyDown(minutes, {key: 'Enter'});
        expect(change).toHaveBeenCalledWith('13:00');
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });
});
