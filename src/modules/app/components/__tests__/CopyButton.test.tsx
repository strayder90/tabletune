import {fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, test, vi} from 'vitest';

import CopyButton from '@modules/app/components/CopyButton';

function renderInRow(writeText: () => Promise<void>) {
    const clipboard = {writeText: vi.fn(writeText)};
    const onRowClick = vi.fn();
    vi.stubGlobal('navigator', {...window.navigator, clipboard});
    render(<div onClick={onRowClick}><CopyButton value='ada@example.com' label='Copy email' /></div>);
    fireEvent.click(screen.getByRole('button', {name: 'Copy email'}));

    return {clipboard, onRowClick};
}

describe('CopyButton', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    test('copies the value, confirms it and leaves the row around it alone', async () => {
        const {clipboard, onRowClick} = renderInRow(() => Promise.resolve());

        expect(await screen.findByRole('button', {name: 'Copied'})).toBeInTheDocument();
        expect(clipboard.writeText).toHaveBeenCalledWith('ada@example.com');
        expect(onRowClick).not.toHaveBeenCalled();
    });

    test('says so when the browser refuses to copy', async () => {
        renderInRow(() => Promise.reject(new Error('denied')));

        expect(await screen.findByRole('button', {name: 'Could not copy'})).toBeInTheDocument();
    });
});
