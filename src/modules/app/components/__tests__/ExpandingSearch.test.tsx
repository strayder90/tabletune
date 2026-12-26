import {useState} from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, test} from 'vitest';

import ExpandingSearch from '@modules/app/components/ExpandingSearch';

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

    test('Escape clears the search and goes back to the icon', () => {
        fireEvent.keyDown(field(), {key: 'Escape'});

        expect(field()).toHaveValue('');
        expect(field().closest('[inert]')).not.toBeNull();
        expect(icon().closest('[inert]')).toBeNull();
        expect(icon()).toHaveFocus();
    });

    test('clearing the text keeps the field open for the next name', () => {
        const clear = screen.getByRole('button', {name: 'Clear search'});

        clear.focus();
        fireEvent.click(clear);

        expect(field()).toHaveValue('');
        expect(field()).toHaveFocus();
        expect(field().closest('[inert]')).toBeNull();
    });
});
