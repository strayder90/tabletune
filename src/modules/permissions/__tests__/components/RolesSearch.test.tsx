import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import RolesSearch from '@/modules/permissions/components/RolesSearch';

function renderSearch(value: string, onChange = vi.fn()) {
    render(
        <ThemeProvider>
            <RolesSearch value={value} onChange={onChange} />
        </ThemeProvider>,
    );

    return onChange;
}

describe('RolesSearch', () => {
    test('renders a single search input', () => {
        renderSearch('');

        expect(screen.getByTestId('search-input')).toBeInTheDocument();
    });

    test('shows the current value', () => {
        renderSearch('host');

        expect(screen.getByPlaceholderText('Search roles...')).toHaveValue('host');
    });

    test('fires onChange when the user types', () => {
        const onChange = renderSearch('');

        fireEvent.change(screen.getByPlaceholderText('Search roles...'), {target: {value: 'do'}});

        expect(onChange).toHaveBeenCalledWith('do');
    });

    test('given an empty value, when rendered, then no clear button exists', () => {
        renderSearch('');

        expect(within(screen.getByTestId('search-input')).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given a non-empty value, when rendered, then one native labelled clear button exists', () => {
        renderSearch('host');

        const field = screen.getByTestId('search-input');
        const clearButton = within(field).getByRole('button', {name: 'Clear search', hidden: true});

        expect(clearButton.tagName).toBe('BUTTON');
        expect(within(field).getAllByRole('button', {name: 'Clear search', hidden: true})).toHaveLength(1);
    });

    test('given a non-empty value, when the clear button is clicked, then onChange receives an empty string once', () => {
        const onChange = renderSearch('host');

        fireEvent.click(within(screen.getByTestId('search-input')).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');
    });

    test('given whitespace-only text, when cleared, then onChange receives an empty string', () => {
        const onChange = renderSearch('   ');

        fireEvent.click(within(screen.getByTestId('search-input')).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');
    });
});
