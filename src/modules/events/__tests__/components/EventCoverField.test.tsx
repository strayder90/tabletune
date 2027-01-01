import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import EventCoverField from '@modules/events/components/EventCoverField';
import {ThemeProvider} from '@utils/mui';

const image = new File(['x'], 'poster.png', {type: 'image/png'});
const IMAGE_URL = 'data:image/png;base64,eA==';
const onChange = vi.fn();

function open(value = '') {
    const {container} = render(<ThemeProvider><EventCoverField value={value} disabled={false} onChange={onChange} /></ThemeProvider>);

    return container.querySelector<HTMLInputElement>('input[type="file"]')!;
}

describe('the cover of an event', () => {
    beforeEach(() => { vi.resetAllMocks(); });

    test('is taken from a chosen file, and the same file can be chosen again', async () => {
        const input = open();
        const reset = vi.spyOn(input, 'value', 'set');

        fireEvent.change(input, {target: {files: [image]}});
        await waitFor(() => expect(onChange).toHaveBeenCalledExactlyOnceWith(IMAGE_URL));
        expect(reset).toHaveBeenCalledWith('');
    });

    test('is taken from a file that is dropped on it, which the browser would otherwise open', async () => {
        open();
        const zone = screen.getByText(/drop it here/);

        expect(fireEvent.dragOver(zone)).toBe(false);
        expect(fireEvent.drop(zone, {dataTransfer: {files: [image]}})).toBe(false);
        await waitFor(() => expect(onChange).toHaveBeenCalledExactlyOnceWith(IMAGE_URL));
    });

    test('stays as it is when the choice is called off', () => {
        fireEvent.change(open(), {target: {files: []}});
        expect(onChange).not.toHaveBeenCalled();
    });

    test('opens the choice of a file from the whole zone, but not when the image is removed', () => {
        const input = open(IMAGE_URL);
        const choose = vi.spyOn(input, 'click').mockImplementation(() => undefined);

        fireEvent.click(screen.getByRole('button', {name: /Remove/}));
        expect(onChange).toHaveBeenCalledExactlyOnceWith('');
        expect(choose).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('img', {name: 'Event background'}));
        expect(choose).toHaveBeenCalledOnce();
    });
});
