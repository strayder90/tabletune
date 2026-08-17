import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import RolesSearch from '@/modules/permissions/components/RolesSearch';

describe('RolesSearch', () => {
    test('renders both the mobile and desktop search inputs', () => {
        render(
            <ThemeProvider>
                <RolesSearch value='' onChange={vi.fn()} />
            </ThemeProvider>
        );

        expect(screen.getByTestId('search-mobile')).toBeInTheDocument();
        expect(screen.getByTestId('search-desktop')).toBeInTheDocument();
    });

    test('shows the current value in both inputs', () => {
        render(
            <ThemeProvider>
                <RolesSearch value='host' onChange={vi.fn()} />
            </ThemeProvider>
        );

        const inputs = screen.getAllByPlaceholderText('Search roles...');
        expect(inputs.length).toBe(2);
        for (const input of inputs) {
            expect(input).toHaveValue('host');
        }
    });

    test('fires onChange when the user types', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <RolesSearch value='' onChange={onChange} />
            </ThemeProvider>
        );

        fireEvent.change(screen.getAllByPlaceholderText('Search roles...')[0], {target: {value: 'do'}});

        expect(onChange).toHaveBeenCalledWith('do');
    });

    test('fires onChange from the desktop search input', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <RolesSearch value='' onChange={onChange} />
            </ThemeProvider>
        );

        // Desktop field renders after the mobile one.
        fireEvent.change(screen.getAllByPlaceholderText('Search roles...')[1], {target: {value: 'man'}});

        expect(onChange).toHaveBeenCalledWith('man');
    });
});