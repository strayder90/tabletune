import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import RolesSearch from '@/modules/permissions/components/RolesSearch';

describe('RolesSearch', () => {
    test('renders a single search input', () => {
        render(
            <ThemeProvider>
                <RolesSearch value='' onChange={vi.fn()} />
            </ThemeProvider>
        );

        expect(screen.getByTestId('search-input')).toBeInTheDocument();
    });

    test('shows the current value', () => {
        render(
            <ThemeProvider>
                <RolesSearch value='host' onChange={vi.fn()} />
            </ThemeProvider>
        );

        expect(screen.getByPlaceholderText('Search roles...')).toHaveValue('host');
    });

    test('fires onChange when the user types', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <RolesSearch value='' onChange={onChange} />
            </ThemeProvider>
        );

        fireEvent.change(screen.getByPlaceholderText('Search roles...'), {target: {value: 'do'}});

        expect(onChange).toHaveBeenCalledWith('do');
    });
});
