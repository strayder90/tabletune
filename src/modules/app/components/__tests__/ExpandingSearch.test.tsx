import {useState} from 'react';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import ExpandingSearch from '@modules/app/components/ExpandingSearch';
import {settled} from '@/testing/settled';

function List() {
    const [value, setValue] = useState('');

    return <ExpandingSearch value={value} onChange={setValue} label='Search guests' placeholder='Guest name...' />;
}

describe('ExpandingSearch', () => {
    const icon = () => screen.getByLabelText('Search guests');
    const field = () => screen.getByPlaceholderText('Guest name...');

    beforeEach(() => {
        render(<List />);
        fireEvent.click(icon());
        fireEvent.change(field(), {target: {value: 'ana'}});
    });

    test('the icon makes way for the open field', () => {
        expect(field()).toHaveFocus();
        expect(field().closest('[inert]')).toBeNull();
        expect(icon().closest('[inert]')).not.toBeNull();
    });

    test('Escape clears the search and goes back to the icon', async () => {
        fireEvent.keyDown(field(), {key: 'Escape'});

        expect(field()).toHaveValue('');
        expect(field().closest('[inert]')).not.toBeNull();
        expect(icon().closest('[inert]')).toBeNull();
        expect(icon()).toHaveFocus();
        await settled();
    });

    test('clearing the text keeps the field open for the next name', async () => {
        const clear = screen.getByRole('button', {name: 'Clear search'});

        act(() => clear.focus());
        fireEvent.click(clear);

        expect(field()).toHaveValue('');
        expect(field()).toHaveFocus();
        expect(field().closest('[inert]')).toBeNull();
        await settled();
    });

    test('other keys reach the dialog around it, and only Escape is kept', async () => {
        const reached = vi.fn();
        const listen = (event: KeyboardEvent) => reached(event.key);

        document.addEventListener('keydown', listen);
        fireEvent.keyDown(field(), {key: 'Enter'});
        fireEvent.keyDown(field(), {key: 'Escape'});
        document.removeEventListener('keydown', listen);
        expect(reached.mock.calls).toEqual([['Enter']]);
        await settled();
    });

    test('a click elsewhere ends the search, and the next one changes nothing', async () => {
        // The click that opened the field must not count as one elsewhere, so clicks count from the next moment on.
        await act(() => new Promise((resolve) => { setTimeout(resolve); }));
        fireEvent.click(document.body);
        expect(field()).toHaveValue('');
        expect(field().closest('[inert]')).not.toBeNull();
        fireEvent.click(document.body);
        expect(field().closest('[inert]')).not.toBeNull();
    });
});
